#!/usr/bin/env bash
set -euo pipefail
experiment=docs/design/battle-execution/experiments/ordered-hit
base=bdee3e689291066566392b1fa4cec27e7daa5295
scratch=$(mktemp -d /tmp/1349-zero-damage.XXXXXX)
trap 'rm -rf "$scratch"' EXIT
log_dir=/tmp/1349-core-damage-logs
mkdir -p "$scratch/$experiment" "$scratch/packages/battle-runtime/src" "$log_dir"
cp "$experiment"/*.ts "$scratch/$experiment/"
cp packages/battle-runtime/src/ordered-hit.ts "$scratch/packages/battle-runtime/src/"
git show "$base:$experiment/core.ts" > "$scratch/$experiment/core.ts"
git show "$base:$experiment/rules.ts" > "$scratch/$experiment/rules.ts"
if pnpm exec tsx "$scratch/$experiment/trial.ts" > "$log_dir/zero-base.log" 2>&1; then
  cat "$log_dir/zero-base.log"
  exit 1
fi
rg -n '^Error: Missing answer: hazard Concentration DC 10 at Advantage fails\?$' "$log_dir/zero-base.log"
pnpm exec tsx "$experiment/trial.ts" > "$log_dir/zero-candidate.log" 2>&1
tail -5 "$log_dir/zero-candidate.log"
