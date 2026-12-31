#!/usr/bin/env bash
set -euo pipefail
sha=${1:?SHA}
tree=${2:?tree}
run=${3:?run ID}
[[ "$sha" =~ ^[0-9a-f]{40}$ && "$tree" =~ ^[0-9a-f]{40}$ && "$run" =~ ^[A-Za-z0-9_-]+$ ]]
out=/srv/logs/1349-runtime-series-$sha-$run
mkdir "$out"
export CI=1 NO_COLOR=1
record_source() {
  local when="$1"
  git rev-parse HEAD 'HEAD^{tree}' > "$out/source-$when.txt" &&
    git status --porcelain=v1 --untracked-files=all > "$out/status-$when.txt" &&
    python3 - > "$out/tracked-$when.jsonl" <<'PY'
import hashlib
import json
import os
from pathlib import Path
import subprocess

index_paths = subprocess.check_output(["git", "ls-files", "--cached", "-z"])
for raw_name in sorted(set(index_paths.split(b"\x00")) - {b""}):
    name = os.fsdecode(raw_name)
    path = Path(name)
    if path.is_symlink():
        record = {"path": name, "kind": "symlink", "sha256": hashlib.sha256(os.readlink(raw_name)).hexdigest()}
    elif path.is_dir():
        continue
    elif path.is_file():
        with path.open("rb") as handle:
            record = {"path": name, "kind": "file", "sha256": hashlib.file_digest(handle, "sha256").hexdigest()}
    elif not path.exists():
        record = {"path": name, "kind": "missing"}
    else:
        raise TypeError(f"Unsupported tracked path: {name}")
    print(json.dumps(record))
PY
}

export out sha tree
phases=(preflight composition-series ordered-hit-pressure diverse-pending-work ordered-hit-authority roll-mode-probe brutal-strike-roll-sources aura-shield-after-spikes aura-replacement-ray-shield topple-prone-brutal-strike)
current=preflight
source_guard() {
  local when=$1
  record_source "$when" || return
  printf '%s\n%s\n' "$sha" "$tree" | cmp - "$out/source-$when.txt" || return
  [[ ! -s "$out/status-$when.txt" ]] || return
  if [[ "$when" != before ]]; then
    cmp "$out/tracked-before.jsonl" "$out/tracked-$when.jsonl" || return
  fi
}
export -f record_source source_guard

finish() {
  local result=$? guard=0 phase
  trap - EXIT
  set +e
  if [[ -s "$out/tracked-before.jsonl" ]]; then
    source_guard after > "$out/after.log" 2>&1 || guard=$?
    printf '%s\n' "$guard" > "$out/after.exit" || guard=1
    if (( result == 0 && guard != 0 )); then result=$guard; current=final-source-guard; fi
  fi
  if (( result != 0 )); then printf '%s %s\n' "$current" "$result" > "$out/first-stop.txt"; fi
  for phase in "${phases[@]}"; do
    [[ ! -f "$out/$phase.exit" ]] || continue
    if [[ "$phase" == "$current" && "$result" != 0 ]]; then
      printf '%s\n' "$result" > "$out/$phase.exit"
    else
      printf 'UNRUN\n' > "$out/$phase.exit"
    fi
  done
  printf '%s\n' "$result" > "$out/result.exit" || result=1
  (cd "$out" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 -r sha256sum -- > SHA256SUMS) || result=1
  tar -czf "$out.tar.gz" -C /srv/logs "${out##*/}" || result=1
  sha256sum -- "$out.tar.gz" > "$out.tar.gz.sha256" || result=1
  printf '%s\n' "$result" > "$out.dispatch.exit" || result=1
  printf 'archive %s.tar.gz\ndispatch exit %s\n' "$out" "$result"
  if [[ -f "$out/first-stop.txt" ]]; then
    cat "$out/first-stop.txt"
    [[ ! -f "$out/$current.log" ]] || tail -30 "$out/$current.log"
  fi
  exit "$result"
}
trap finish EXIT

{
  root=$(git rev-parse --show-toplevel)
  git_dir=$(git rev-parse --path-format=absolute --git-dir)
  common_dir=$(git rev-parse --path-format=absolute --git-common-dir)
  [[ "$PWD" == "$root" && "$git_dir" != "$common_dir" ]]
  if git symbolic-ref --quiet HEAD; then exit 1; else [[ $? == 1 ]]; fi
  printf 'cwd=%s pid=%s ppid=%s\n' "$PWD" "$$" "$PPID"
  date -u
  uname -srm
  node --version
  pnpm --version
  if command -v dhall-to-json; then dhall-to-json --version; fi
  major=$(node -p 'process.versions.node.split(".")[0]')
  [[ "$major" == 24 ]]
  source_guard before
  . scripts/resource-lock-owner.sh
} > "$out/preflight.log" 2>&1
printf '0\n' > "$out/preflight.exit"

locked_phase() {
  current=$1
  shift
  local status=0
  printf '%q ' "$@" > "$out/$current.command"
  printf '\n' >> "$out/$current.command"
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash -euo pipefail -c '
    phase=$1
    shift
    end_guard() {
      local command_status=$? guard_status=0
      trap - EXIT
      source_guard "$phase-after" || guard_status=$?
      printf "%s\n" "$guard_status" > "$out/$phase.guard.exit" || exit 1
      if (( command_status != 0 )); then exit "$command_status"; fi
      exit "$guard_status"
    }
    trap end_guard EXIT
    source_guard "$phase-before"
    "$@"
  ' runtime-lock "$current" "$@" > "$out/$current.log" 2>&1 || status=$?
  printf '%s\n' "$status" > "$out/$current.exit"
  return "$status"
}

cmp /srv/logs/1349-qualified-runtime-$sha-qualification/tracked-before.jsonl "$out/tracked-before.jsonl"
locked_phase composition-series pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
locked_phase ordered-hit-pressure pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts
locked_phase diverse-pending-work pnpm exec tsx docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts --seed 1349 --runs 32
locked_phase ordered-hit-authority pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
locked_phase roll-mode-probe pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/roll-mode-probe.ts
locked_phase brutal-strike-roll-sources pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/brutal-strike-roll-sources.ts
locked_phase aura-shield-after-spikes pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-shield-after-spikes.ts
locked_phase aura-replacement-ray-shield pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-replacement-ray-shield.ts
locked_phase topple-prone-brutal-strike pnpm exec tsx docs/design/battle-execution/experiments/composition-series/topple-prone-brutal-strike.ts
