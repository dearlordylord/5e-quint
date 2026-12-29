#!/usr/bin/env bash
set -euo pipefail
expected=0ebf0f487586d9428a5d1531867e7c6f15c5e60b
work=/srv/logs/1349-0eb-series-work
server_log=/srv/logs/1349-0eb-series.log
server_exit=/srv/logs/1349-0eb-series.exit
server_tar=/srv/logs/1349-0eb-series.tar.gz
cd /tmp/1349-0eb-series
mkdir -p "$work/rawlogs" /srv/logs
: > "$server_log"
: > "$work/exitcodes.txt"
. scripts/resource-lock-owner.sh
record_metadata() {
  printf '%s\n' "$1"
  git rev-parse HEAD 'HEAD^{tree}'
  printf 'status\n'
  git status --porcelain=v1 --untracked-files=all
  hostname
  uname -m
  node --version
  pnpm --version
  pnpm exec node -p process.version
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
run_series() {
  local name=$1
  shift
  local command_status=0
  with_resource_lock_owner scripts/with-resource-lock.sh broad "$@" > "$work/rawlogs/$name.log" 2>&1 || command_status=$?
  cat "$work/rawlogs/$name.log" >> "$server_log"
  printf '%s %s\n' "$name" "$command_status" >> "$work/exitcodes.txt"
  if [ "$command_status" -ne 0 ] && [ "$overall" -eq 0 ]; then overall=$command_status; fi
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
  cat "$work/metadata.txt" "$work/exitcodes.txt" "$work/comparison.txt" "$work/result.txt" >> "$server_log"
  (cd "$work" && find . -type f ! -name SHA256SUMS -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS)
  tar -czf "$server_tar" -C /srv/logs 1349-0eb-series-work || archive_status=$?
  if [ "$archive_status" -ne 0 ] && [ "$finish_status" -eq 0 ]; then finish_status=$archive_status; fi
  printf '%s\n' "$finish_status" > "$server_exit"
  cat "$server_log"
  exit "$finish_status"
}
trap finish EXIT
record_metadata before > "$work/metadata.txt"
cat "$work/metadata.txt" >> "$server_log"
git rev-parse HEAD > "$work/revision.txt"
git status --short > "$work/status-before.txt"
snapshot_sources "$work/source-before.json"
cat > "$work/commands.txt" <<'CMDS'
composition-series: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
ordered-hit-pressure: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts
diverse-pending-work: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts --seed 1349 --runs 32
ordered-hit-authority: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
roll-mode-probe: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/roll-mode-probe.ts
brutal-strike-roll-sources: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/brutal-strike-roll-sources.ts
aura-shield-after-spikes: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-shield-after-spikes.ts
aura-replacement-ray-shield: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-replacement-ray-shield.ts
topple-prone-brutal-strike: with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm exec tsx docs/design/battle-execution/experiments/composition-series/topple-prone-brutal-strike.ts
CMDS
if [ "$(git rev-parse HEAD)" != "$expected" ] || [ -n "$(git status --porcelain=v1 --untracked-files=all)" ]; then
  overall=1
else
  overall=0
  run_series composition-series pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
  run_series ordered-hit-pressure pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts
  run_series diverse-pending-work pnpm exec tsx docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts --seed 1349 --runs 32
  run_series ordered-hit-authority pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
  run_series roll-mode-probe pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/roll-mode-probe.ts
  run_series brutal-strike-roll-sources pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/brutal-strike-roll-sources.ts
  run_series aura-shield-after-spikes pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-shield-after-spikes.ts
  run_series aura-replacement-ray-shield pnpm exec tsx docs/design/battle-execution/experiments/composition-series/aura-replacement-ray-shield.ts
  run_series topple-prone-brutal-strike pnpm exec tsx docs/design/battle-execution/experiments/composition-series/topple-prone-brutal-strike.ts
fi
baseline=docs/design/battle-execution/experiments/unified-series-final/3be48e9702/rawlogs
: > "$work/comparison.txt"
for name in composition-series ordered-hit-pressure diverse-pending-work ordered-hit-authority; do
  if [ -f "$work/rawlogs/$name.log" ] && [ -f "$baseline/$name.log" ]; then
    if cmp -s "$work/rawlogs/$name.log" "$baseline/$name.log"; then compare_status=0; else compare_status=$?; fi
  else
    compare_status=2
  fi
  printf '%s cmp=%s\n' "$name" "$compare_status" >> "$work/comparison.txt"
done
if [ "$(git rev-parse HEAD)" != "$expected" ] || [ -n "$(git status --porcelain=v1 --untracked-files=all)" ]; then
  if [ "$overall" -eq 0 ]; then overall=1; fi
fi
exit "$overall"
