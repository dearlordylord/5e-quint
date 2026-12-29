#!/usr/bin/env bash
set -euo pipefail

evidence=docs/design/battle-execution/experiments/offload-qualification/movement-final-mbt
archived=docs/design/battle-execution/experiments/offload-qualification/1060c7d88c-broader-mbt
. scripts/resource-lock-owner.sh
export CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1

record_metadata() {
  printf '%s\n' "$1"
  printf 'HEAD %s\n' "$(git rev-parse HEAD)"
  printf 'tree %s\n' "$(git rev-parse 'HEAD^{tree}')"
  uname -srm
  node --version
  pnpm --version
  pnpm exec quint --version
  pnpm --dir packages/battle-runtime exec vitest --version
  printf 'Git status\n'
  git status --porcelain=v1 --untracked-files=all
}

run_logged() {
  local label=$1
  local code=0
  shift

  export MBT_REACH_FILE="$PWD/$evidence/$label-reach.jsonl"
  : > "$MBT_REACH_FILE" || return
  with_resource_lock_owner scripts/with-mbt-lock.sh "$@" > "$evidence/$label.log" 2>&1 || code=$?
  printf 'exit %s\n' "$code" > "$evidence/$label-result.txt" || return
  printf '%s\n' "$label"
  cat "$evidence/$label.log" || return
  return "$code"
}

before=$(record_metadata 'Before the Rust series')
printf '%s\n' "$before" > "$evidence/metadata.txt"
printf '%s\n' "$before"

historical=0
run_logged historical bash "$archived/run-locked.sh" || historical=$?

current=0
run_logged current pnpm --dir packages/battle-runtime exec vitest run \
  src/tactical-shift-core-return.mbt.test.ts \
  src/touch-ready-ray-shield.mbt.test.ts \
  --maxWorkers=1 --bail=1 --reporter=verbose || current=$?

movement=0
run_logged movement pnpm --dir packages/battle-runtime exec vitest run \
  src/ordinary-move-spike-ray.mbt.test.ts \
  src/movement-return-order.mbt.test.ts \
  src/ready-movement-unopposed.mbt.test.ts \
  --maxWorkers=1 --bail=1 --reporter=verbose || movement=$?

after=$(record_metadata 'After the Rust series')
printf '%s\n' "$after" >> "$evidence/metadata.txt"
printf '%s\n' "$after"

if ((historical != 0)); then
  exit "$historical"
fi
if ((current != 0)); then
  exit "$current"
fi
exit "$movement"
