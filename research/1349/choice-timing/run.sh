#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
kit=research/1349
trial=$kit/choice-timing
[[ $# == 1 && ( $1 == before || $1 == after ) ]] || { echo 'Choose before or after.' >&2; exit 2; }
git diff --quiet 7fc1b91ee804172f2656438545a92fa7f23b648e -- . ':(exclude)research/1349' || { echo 'Use the pinned research checkout.' >&2; exit 2; }
(cd "$kit" && sha256sum --check --quiet SHA256SUMS)
source scripts/resource-lock-owner.sh
lab=$(mktemp -d packages/battle-runtime/src/labChoice.XXXXXXXX)
trap 'rm -f -- "$lab"/*.ts "$lab"/tsconfig.json; rmdir "$lab"' EXIT
for file in "$kit"/common/*.fixture "$trial"/choice-shield.test.ts.fixture; do
  name=$(basename "$file" .fixture)
  if [[ $1 == after && -f $trial/$name.fixture ]]; then file=$trial/$name.fixture; fi
  cp "$file" "$lab/$name"
done
suite=src/${lab##*/}
if [[ $1 == before ]]; then
  suite=$suite/choice-shield.test.ts
else
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime exec tsc --strict -p "$suite/tsconfig.json"
fi
mkdir -p /tmp/1349-1682
{
  flock 9
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism "$suite"
} 9>>/tmp/1349-1682/vitest.lock
