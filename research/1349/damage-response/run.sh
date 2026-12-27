#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
kit=research/1349
trial=$kit/damage-response
[[ $# == 1 && ( $1 == before || $1 == after ) ]] || { echo 'Choose before or after.' >&2; exit 2; }
git diff --quiet 7fc1b91ee804172f2656438545a92fa7f23b648e -- . ':(exclude)research/1349' || { echo 'Use the pinned research checkout.' >&2; exit 2; }
(cd "$kit" && sha256sum --check --quiet SHA256SUMS)
source scripts/resource-lock-owner.sh
lab=$(mktemp -d packages/battle-runtime/src/labResponse.XXXXXXXX)
trap 'rm -f -- "$lab"/*.ts "$lab"/tsconfig.json; rmdir "$lab"' EXIT
for file in "$kit"/{common,choice-timing}/*.fixture "$trial"/{scene.ts,damage-response.test.ts}.fixture; do
  cp "$file" "$lab/$(basename "$file" .fixture)"
done
suite=src/${lab##*/}
filter=()
if [[ $1 == before ]]; then
  suite=$suite/damage-response.test.ts
  filter=(-t "settles each hit before its leap or completion")
else
  for file in "$trial"/*.fixture; do
    cp "$file" "$lab/$(basename "$file" .fixture)"
  done
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime exec tsc --strict -p "$suite/tsconfig.json"
fi
mkdir -p /tmp/1349-1682
{
  flock 9
  with_resource_lock_owner scripts/with-resource-lock.sh broad pnpm --filter @dnd/battle-runtime test --maxWorkers=1 --no-file-parallelism "$suite" "${filter[@]}"
} 9>>/tmp/1349-1682/vitest.lock
