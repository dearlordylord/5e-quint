#!/usr/bin/env bash
set -euo pipefail

# DND_RESOURCE_GUARD_PROTOCOL: queued-budget-v4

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
budget_policy="$(node "$script_directory/verification-budget.mjs" "$@")" || exit $?
mapfile -t budget_settings <<<"$budget_policy"
budget_gib="${budget_settings[0]}"
maximum_commands="${budget_settings[1]}"
need_gib="${budget_settings[2]}"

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
# Ctrl-Z must not stop a waiting command: it would hold up everyone behind it.
trap '' TSTP

git_common_dir="$(git rev-parse --path-format=absolute --git-common-dir)"
(( pending_signal_status == 0 )) || exit "$pending_signal_status"

worktree_queue="$(git rev-parse --path-format=absolute --git-dir)/dnd-verification-worktree"
(( pending_signal_status == 0 )) || exit "$pending_signal_status"

# A command holds a share of the machine's memory budget while it runs. Two
# queues admit commands in order of arrival: one per worktree, whose head keeps
# its turn until it ends, because two commands of a worktree can write the same
# generated files, and one for the machine, whose head leaves it with its share.
# A flock on its file keeps a ticket or a share alive, so the kernel frees what
# a dead command held, in containers with their own process IDs too.
queue_directory="$git_common_dir/dnd-verification-queue"
mkdir -p -- "$queue_directory" "$worktree_queue"
# Every command keeps this file open: it tells a command with a queue from one
# of an older revision.
queue_gate="$queue_directory/gate"
exec {queue_gate_fd}>"$queue_gate"

# Linked worktrees can run a wrapper from an older revision, which takes these
# locks exclusively in this order. Commands with a queue share them, so an older
# command runs alone.
shared_lock="$git_common_dir/dnd-heavy-verification.lock"
exec {shared_lock_fd}>"$shared_lock"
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

wait_until() {
  while true; do
    supervision_owner_is_alive || {
      echo "[$event_name] canceled: original parent $owner_pid exited" >&2
      exit 125
    }
    (( pending_signal_status == 0 )) || handle_signal "$pending_signal_status"
    check_acquisition_deadline
    if "$@"; then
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

announcement=""
announce() {
  [[ "$1" != "$announcement" ]] || return 0
  announcement="$1"
  echo "[$event_name] $announcement" >&2
}

# Counts the tickets below a number and finds the highest of them.
find_tickets_below() {
  local queue="$1" limit="$2" path number
  tickets_ahead=0
  ticket_ahead=0
  for path in "$queue"/ticket-*; do
    number="${path##*-}"
    if [[ "$number" =~ ^[0-9]+$ ]] && (( number < limit )); then
      tickets_ahead=$(( tickets_ahead + 1 ))
      ticket_ahead=$(( number > ticket_ahead ? number : ticket_ahead ))
    fi
  done
}

take_ticket() {
  local queue="$1"
  wait_until flock --exclusive --nonblock "$queue_gate_fd"
  find_tickets_below "$queue" $(( (1 << 63) - 1 ))
  ticket=$(( ticket_ahead + 1 ))
  exec {ticket_fd}>"$queue/ticket-$ticket"
  flock --exclusive "$ticket_fd"
  flock --unlock "$queue_gate_fd"
}

# Each command watches only the ticket before its own, and removes it once its
# owner has left the queue or died.
is_my_turn() {
  local queue="$1" queue_name="$2"
  while true; do
    find_tickets_below "$queue" "$ticket"
    (( tickets_ahead > 0 )) || return 0
    flock --exclusive --nonblock "$queue/ticket-$ticket_ahead" \
      rm -f -- "$queue/ticket-$ticket_ahead" || break
  done
  announce "position $(( tickets_ahead + 1 )) in the queue of this $queue_name"
  return 1
}

# A command of an older revision has no ticket, so its age stands in for one.
# Without this check, commands that overlap would keep it out for good. Later
# commands of older revisions win at random against the one that is waited for,
# so the wait has a limit. All of this can go once no linked worktree has a
# with-resource-lock.sh without the queue.
older_revision_patience_seconds=900
older_revisions_are_served() {
  local pid stat_fields state start_time file has_shared_lock path
  # Beside a command with a share no older one could run, so that time doesn't count.
  for path in "$queue_directory"/share-*; do
    [[ -e "$path" ]] || continue
    flock --exclusive --nonblock "$path" true || head_since=$SECONDS
  done
  if (( SECONDS - head_since >= older_revision_patience_seconds )); then
    announce "waits no longer for commands of older revisions to go first"
    return 0
  fi
  for pid in $(pgrep -f with-resource-lock.sh || true); do
    stat_fields="$(supervision_process_stat_fields "$pid" 2>/dev/null)" || continue
    read -r state _ start_time <<<"$stat_fields"
    # A stopped one can't take its turn, so every head would wait in vain.
    [[ "$state" != [Tt] ]] || continue
    (( start_time < ticket_time )) || continue
    has_shared_lock=false
    for file in "/proc/$pid/fd"/*; do
      [[ ! "$file" -ef "$queue_gate" ]] || continue 2
      [[ ! "$file" -ef "$shared_lock" ]] || has_shared_lock=true
    done
    if [[ "$has_shared_lock" == true ]]; then
      announce "position 1 in the queue of this machine, after an older revision's command (pid $pid)"
      return 1
    fi
  done
}

# Only the head of the machine's queue counts and takes shares. A command that
# does not fit stays the head, so smaller ones that came later cannot pass it.
has_room() {
  local path running=0 used_gib=0
  for path in "$queue_directory"/share-*; do
    [[ -e "$path" ]] || continue
    flock --exclusive --nonblock "$path" rm -f -- "$path" && continue
    running=$(( running + 1 ))
    used_gib=$(( used_gib + ${path##*-} ))
  done
  if (( running < maximum_commands && used_gib + need_gib <= budget_gib )); then
    return 0
  fi
  announce "position 1 in the queue of this machine, needs $need_gib GiB: $used_gib of $budget_gib GiB and $running of $maximum_commands commands are taken"
  return 1
}

take_share() {
  share="$queue_directory/share-$ticket-$need_gib"
  exec {share_fd}>"$share"
  flock --exclusive "$share_fd"
}

# Blocking in flock mostly beats the older commands, which only look every 0.1 s.
# Those that came first have been served or had their time to go first.
share_with_older_revisions() {
  local lock_fd
  for lock_fd in "$shared_lock_fd" "$retired_heavy_lock_fd" \
    "$retired_broad_lock_fd" "$retired_mbt_lock_fd"; do
    wait_until flock --shared --timeout 0.5 "$lock_fd"
  done
}

# The records are diagnostic only: exclusion remains the flock descriptors
# above. A waiting command reads them to name what it waits for, and a reader
# that finds them absent or stale reports an unknown holder rather than blocking.
# Older revisions read only the first file, which names the last command to start.
holder_record="$git_common_dir/dnd-heavy-verification.holder"
share=""

current_holders() {
  local records
  records="$(cat "$holder_record" "$queue_directory"/share-* 2>/dev/null | sort -u | paste -sd ';' || true)"
  echo "${records:-unknown}"
}

record_holder() {
  local record
  for record in "$holder_record" "$share"; do
    printf '%s pid=%s event=%s command=%s\n' \
      "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$$" "$event_name" "${1##*/}" >"$record" 2>/dev/null || true
  done
}

release_holder() {
  local record
  for record in "$holder_record" "$share"; do
    case "$(cat "$record" 2>/dev/null || true)" in
      *"pid=$$ "*) : >"$record" 2>/dev/null || true ;;
    esac
  done
}

wait_started_at=$(date +%s%N)
acquisition_deadline_ms=$(( wait_started_at / 1000000 + acquisition_budget_ms ))
echo "[$event_name] waiting: ${1##*/} at $(date -u +%Y-%m-%dT%H:%M:%SZ) holder: $(current_holders)" >&2
(( pending_signal_status == 0 )) || exit "$pending_signal_status"

take_ticket "$worktree_queue"
wait_until is_my_turn "$worktree_queue" worktree

take_ticket "$queue_directory"
# Hundredths of a second since boot, the unit of a process start time.
read -r ticket_time _ </proc/uptime
ticket_time="${ticket_time/./}"
wait_until is_my_turn "$queue_directory" machine
head_since=$SECONDS
wait_until older_revisions_are_served

wait_until has_room
take_share
share_with_older_revisions
exec {ticket_fd}>&-
trap - TSTP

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
