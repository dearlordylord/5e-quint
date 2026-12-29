#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

if [[ "${1:-}" != --locked ]]; then
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-resource-lock.sh broad bash "$0" --locked
  exit
fi
scripts/assert-resource-lock.sh broad

series_revision=$(git rev-parse HEAD)
series_output="docs/design/battle-execution/experiments/unified-series-final/${series_revision:0:10}"
mkdir -p "$series_output/rawlogs"
git rev-parse HEAD > "$series_output/revision.txt"
git status --short > "$series_output/status-before.txt"
{
  hostname
  uname -m
  node --version
  pnpm --version
  pnpm exec node -p process.version
} > "$series_output/versions.txt"
[[ "$(node --version)" == v24.* ]]
[[ "$(pnpm exec node -p process.version)" == v24.* ]]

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

snapshot_sources "$series_output/source-before.json"
: > "$series_output/exitcodes.txt"
finish_series() {
  series_exit=$?
  trap - EXIT
  set +e
  snapshot_sources "$series_output/source-after.json"
  if ! cmp "$series_output/source-before.json" "$series_output/source-after.json"; then
    series_exit=1
  fi
  git status --short > "$series_output/status-after.txt"
  printf 'exit %s\n' "$series_exit" > "$series_output/result.txt"
  cat "$series_output/exitcodes.txt"
  cat "$series_output/result.txt"
  exit "$series_exit"
}
trap finish_series EXIT

run_series() {
  local runner_name=$1
  shift
  local runner_exit
  if "$@" > "$series_output/rawlogs/$runner_name.log" 2>&1; then
    runner_exit=0
  else
    runner_exit=$?
  fi
  printf '%s %s\n' "$runner_name" "$runner_exit" >> "$series_output/exitcodes.txt"
  return "$runner_exit"
}

run_series composition-series pnpm exec tsx docs/design/battle-execution/experiments/composition-series/run.ts --seed 1349 --runs 512 --list-interactions
run_series ordered-hit-pressure pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/pressure.ts
run_series diverse-pending-work pnpm exec tsx docs/design/battle-execution/experiments/composition-series/diverse-pending-work.ts --seed 1349 --runs 32
run_series ordered-hit-authority pnpm exec tsx docs/design/battle-execution/experiments/ordered-hit/authority-trial.ts
