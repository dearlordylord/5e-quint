#!/usr/bin/env bash
set -euo pipefail

evidence=docs/design/battle-execution/experiments/offload-qualification/eb1351d274-runtime-quint
archived=docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt
mkdir -p "$evidence"
. scripts/resource-lock-owner.sh

run_logged() {
  local label=$1
  local code=0
  shift
  {
    uname -m
    node -v
    pnpm --version
    "$@"
  } > "$evidence/$label.log" 2>&1 || code=$?
  printf 'exit %s\n' "$code" > "$evidence/$label-result.txt"
  cat "$evidence/$label.log"
  return "$code"
}

run_logged runtime-types with_resource_lock_owner scripts/with-broad-workspace-lock.sh \
  pnpm --dir packages/battle-runtime typecheck

export CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1
historical=0
export MBT_REACH_FILE="$PWD/$evidence/historical-reach.jsonl"
: > "$MBT_REACH_FILE"
run_logged historical with_resource_lock_owner scripts/with-mbt-lock.sh \
  bash "$archived/run-locked.sh" || historical=$?

current=0
export MBT_REACH_FILE="$PWD/$evidence/current-reach.jsonl"
: > "$MBT_REACH_FILE"
run_logged current with_resource_lock_owner scripts/with-mbt-lock.sh \
  pnpm --dir packages/battle-runtime exec vitest run \
    src/tactical-shift-core-return.mbt.test.ts src/touch-ready-ray-shield.mbt.test.ts \
    --maxWorkers=1 --bail=1 || current=$?

if ((historical != 0)); then
  exit "$historical"
fi
exit "$current"
