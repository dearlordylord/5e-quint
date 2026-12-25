#!/usr/bin/env bash
set -euo pipefail

# DND_RESOURCE_GUARD_PROTOCOL: shared-heavy-v3

usage() {
  echo "usage: scripts/with-resource-lock.sh <broad|mbt> <command> [args...]" >&2
  exit 64
}

(( $# >= 2 )) || usage
lock_kind="$1"
shift
script_directory=$(cd -- "$(dirname -- "$0")" && pwd)
source "$script_directory/process-supervision.sh"
deadline_policy="$(node "$script_directory/verification-deadline-policy.mjs" --shell)" || exit $?
mapfile -t deadline_budgets <<<"$deadline_policy"
acquisition_budget_ms="${deadline_budgets[0]}"
execution_budget_ms="${deadline_budgets[1]}"

case "$lock_kind" in
  broad)
    event_name="broad-workspace-check"
    ;;
  mbt)
    event_name="mbt-proof-check"
    ;;
  *) usage ;;
esac

if [[ -n "${DND_RESOURCE_LOCK_KIND:-}" ]]; then
  echo "[$event_name] refusing nested resource lock inside $DND_RESOURCE_LOCK_KIND" >&2
  exit 70
fi

pending_signal_status=0
owner_pid="${DND_RESOURCE_LOCK_OWNER_PID:-}"
owner_start_time="${DND_RESOURCE_LOCK_OWNER_START_TIME:-}"

supervision_require_owner "$event_name" || exit $?

handle_signal() {
  local status="$1"
  if (( pending_signal_status == 0 )); then
    pending_signal_status="$status"
  fi
  status="$pending_signal_status"
  supervision_defer_signal_if_publishing "$status" && return 0
  [[ "$supervision_cleanup_in_progress" == false ]] || return 0
  if [[ -n "$supervision_helper_pid" || -n "$supervision_helper_directory" ]]; then
    set +e
    supervision_cleanup_helper
    local cleanup_status=$?
    set -e
    (( cleanup_status == 137 )) && exit 137
    exit "$status"
  fi
  exit "$status"
}

trap 'handle_signal 129' HUP
trap 'handle_signal 130' INT
trap 'handle_signal 143' TERM

git_common_dir="$(git rev-parse --path-format=absolute --git-common-dir)"
(( pending_signal_status == 0 )) || exit "$pending_signal_status"

# Current checkouts coordinate through one neutral shared lock. The three
# retired filenames remain in the fixed acquisition order because linked
# worktrees can execute a wrapper from an older revision in the same Git common
# directory. They are cross-revision lock aliases, not supported Ralph state.
exec {shared_lock_fd}>"$git_common_dir/dnd-heavy-verification.lock"
exec {retired_heavy_lock_fd}>"$git_common_dir/ralph-heavy-verification.lock"
exec {retired_broad_lock_fd}>"$git_common_dir/ralph-broad-workspace-check.lock"
exec {retired_mbt_lock_fd}>"$git_common_dir/ralph-mbt.lock"

check_acquisition_deadline() {
  local now_milliseconds
  now_milliseconds="$(date +%s%3N)"
  if (( now_milliseconds >= acquisition_deadline_ms )); then
    echo "[$event_name] operation exceeded its acquisition deadline after ${acquisition_budget_ms}ms" >&2
    exit 124
  fi
}

acquire_lock() {
  local lock_fd="$1"
  while true; do
    supervision_owner_is_alive || {
      echo "[$event_name] canceled: original parent $owner_pid exited" >&2
      exit 125
    }
    (( pending_signal_status == 0 )) || handle_signal "$pending_signal_status"
    check_acquisition_deadline
    if flock --exclusive --nonblock "$lock_fd"; then
      break
    fi
    sleep 0.1
  done
  supervision_owner_is_alive || {
    echo "[$event_name] canceled: original parent $owner_pid exited" >&2
    exit 125
  }
  check_acquisition_deadline
}

# The holder record is diagnostic only: exclusion remains the flock descriptors
# above. A waiting command reads it to name what it waits for, and a reader that
# finds it absent or stale reports an unknown holder rather than blocking.
holder_record="$git_common_dir/dnd-heavy-verification.holder"

current_holder() {
  local record
  record="$(cat "$holder_record" 2>/dev/null || true)"
  if [[ -z "$record" ]]; then
    echo "unknown"
  else
    echo "$record"
  fi
}

record_holder() {
  printf '%s pid=%s event=%s command=%s\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$$" "$event_name" "${1##*/}" >"$holder_record" 2>/dev/null || true
}

release_holder() {
  local record
  record="$(cat "$holder_record" 2>/dev/null || true)"
  case "$record" in
    *"pid=$$ "*) : >"$holder_record" 2>/dev/null || true ;;
  esac
}

wait_started_at=$(date +%s%N)
acquisition_deadline_ms=$(( wait_started_at / 1000000 + acquisition_budget_ms ))
echo "[$event_name] waiting: ${1##*/} at $(date -u +%Y-%m-%dT%H:%M:%SZ) holder: $(current_holder)" >&2
(( pending_signal_status == 0 )) || exit "$pending_signal_status"
acquire_lock "$shared_lock_fd"
acquire_lock "$retired_heavy_lock_fd"
acquire_lock "$retired_broad_lock_fd"
acquire_lock "$retired_mbt_lock_fd"

waited_milliseconds=$(( ( $(date +%s%N) - wait_started_at ) / 1000000 ))
record_holder "$1"
trap release_holder EXIT
echo "[$event_name] acquired: ${1##*/} at $(date -u +%Y-%m-%dT%H:%M:%SZ) after ${waited_milliseconds}ms" >&2
export DND_RESOURCE_LOCK_KIND="$lock_kind"

# Native TypeScript uses Go; Node heap flags alone do not bound its memory.
# GOMEMLIMIT is a GC target, not a hard RSS limit. Explicit operator settings
# remain available for checks that need a larger host. A check that needs more
# than the default can tell it from an explicit value by the second variable.
if [[ -z "${GOMEMLIMIT:-}" ]]; then
  export GOMEMLIMIT=3GiB DND_LOCK_DEFAULT_GOMEMLIMIT=3GiB
fi
export GOMAXPROCS="${GOMAXPROCS:-2}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=3072}"

(( pending_signal_status == 0 )) || exit "$pending_signal_status"
set +e
execution_deadline_ms=$(( $(date +%s%3N) + execution_budget_ms ))
supervision_run_command "$event_name" "$execution_deadline_ms" nice -n 10 "$@"
status=$?
set -e
trap - HUP INT TERM
exit "$status"
