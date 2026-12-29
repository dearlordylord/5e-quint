#!/usr/bin/env bash
set -uo pipefail
set -x
role="${1:?Supply positive or control}"
evidence="$(cd "$(dirname "$0")" && pwd)"
git rev-parse HEAD 'HEAD^{tree}'
git status --porcelain=v1
uname -srm
node --version
pnpm --version
pnpm exec quint --version
pnpm --dir packages/battle-runtime exec vitest --version
. scripts/resource-lock-owner.sh
export CI=1 NO_COLOR=1 QUINT_SEED=1349 MBT_BACKEND=rust MBT_TRACES=1 MBT_MAX_SAMPLES=1
export MBT_REACH_FILE="$evidence/$role-reach.jsonl"
: > "$MBT_REACH_FILE"
result=0
with_resource_lock_owner scripts/with-mbt-lock.sh pnpm --dir packages/battle-runtime exec vitest run \
  src/ready-movement-unopposed.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose || result=$?
printf '%s exit %s\n' "$role" "$result"
cat "$MBT_REACH_FILE"
git rev-parse HEAD 'HEAD^{tree}'
git status --porcelain=v1
exit "$result"
