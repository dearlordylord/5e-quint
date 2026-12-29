#!/usr/bin/env bash
set -euo pipefail
expected=0ebf0f487586d9428a5d1531867e7c6f15c5e60b
work=/srv/logs/1349-0eb-mbt-work
server_log=/srv/logs/1349-0eb-mbt.log
server_exit=/srv/logs/1349-0eb-mbt.exit
server_tar=/srv/logs/1349-0eb-mbt.tar.gz
cd /tmp/1349-0eb-mbt
mkdir -p "$work" /srv/logs
: > "$server_log"
: > "$work/exits.txt"
. scripts/resource-lock-owner.sh
export CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1
record_metadata() {
  printf '%s\n' "$1"
  git rev-parse HEAD 'HEAD^{tree}'
  printf 'status\n'
  git status --porcelain=v1 --untracked-files=all
  node --version
  pnpm --version
  pnpm exec quint --version
  pnpm --dir packages/battle-runtime exec vitest --version
}
snapshot_sources() {
  python3 - "$1" <<'PY'
import hashlib
import json
import subprocess
import sys
from pathlib import Path
paths = subprocess.check_output(["git", "ls-files", "-z"]).decode().split("\0")
sources = {}
for name in paths:
    path = Path(name)
    if name and path.suffix in {".ts", ".tsx", ".qnt", ".dhall", ".sh"}:
        sources[name] = hashlib.sha256(path.read_bytes()).hexdigest()
records = [{"sha256": digest, "path": name} for name, digest in sorted(sources.items())]
Path(sys.argv[1]).write_text(json.dumps(records, indent=2) + "\n")
PY
}
run_logged() {
  local label=$1
  shift
  local command_status=0
  export MBT_REACH_FILE="$work/$label-reach.jsonl"
  : > "$MBT_REACH_FILE"
  printf '=== %s ===\n' "$label" >> "$server_log"
  with_resource_lock_owner scripts/with-mbt-lock.sh "$@" > "$work/$label.log" 2>&1 || command_status=$?
  cat "$work/$label.log" >> "$server_log"
  printf 'exit %s\n' "$command_status" > "$work/$label-result.txt"
  printf '%s %s\n' "$label" "$command_status" >> "$work/exits.txt"
  return "$command_status"
}
finish() {
  local finish_status=$?
  local archive_status=0
  trap - EXIT
  set +e
  record_metadata after >> "$work/metadata.txt"
  snapshot_sources "$work/source-after.json"
  if ! cmp -s "$work/source-before.json" "$work/source-after.json" && [ "$finish_status" -eq 0 ]; then finish_status=1; fi
  git diff --binary > "$work/working.patch"
  git diff --cached --binary > "$work/staged.patch"
  git status --porcelain=v1 --untracked-files=all > "$work/status-after.txt"
  if [ -s "$work/status-after.txt" ] && [ "$finish_status" -eq 0 ]; then finish_status=1; fi
  printf 'exit %s\n' "$finish_status" > "$work/result.txt"
  cat "$work/metadata.txt" "$work/exits.txt" "$work/result.txt" >> "$server_log"
  (cd "$work" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
  tar -czf "$server_tar" -C /srv/logs 1349-0eb-mbt-work || archive_status=$?
  if [ "$archive_status" -ne 0 ] && [ "$finish_status" -eq 0 ]; then finish_status=$archive_status; fi
  printf '%s\n' "$finish_status" > "$server_exit"
  cat "$server_log"
  exit "$finish_status"
}
trap finish EXIT
record_metadata before > "$work/metadata.txt"
cat "$work/metadata.txt" >> "$server_log"
snapshot_sources "$work/source-before.json"
cp docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt/run-locked.sh "$work/historical-run-locked.sh"
cat > "$work/commands.txt" <<'CMDS'
QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1
historical: with_resource_lock_owner scripts/with-mbt-lock.sh bash docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt/run-locked.sh
current: with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.mbt.test.ts src/touch-ready-ray-shield.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose
movement: with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-ray.mbt.test.ts src/movement-return-order.mbt.test.ts src/ready-movement-unopposed.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose
CMDS
historical=0
current=0
movement=0
overall=0
if [ "$(git rev-parse HEAD)" != "$expected" ] || [ -n "$(git status --porcelain=v1 --untracked-files=all)" ]; then
  overall=1
else
  run_logged historical bash docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt/run-locked.sh || historical=$?
  run_logged current pnpm --dir packages/battle-runtime exec vitest run src/tactical-shift-core-return.mbt.test.ts src/touch-ready-ray-shield.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose || current=$?
  run_logged movement pnpm --dir packages/battle-runtime exec vitest run src/ordinary-move-spike-ray.mbt.test.ts src/movement-return-order.mbt.test.ts src/ready-movement-unopposed.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose || movement=$?
  if [ "$historical" -ne 0 ]; then overall=$historical; elif [ "$current" -ne 0 ]; then overall=$current; else overall=$movement; fi
fi
exit "$overall"
