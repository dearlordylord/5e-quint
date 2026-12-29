#!/usr/bin/env bash
set -euo pipefail
scripts/assert-resource-lock.sh broad
fixture=docs/design/battle-execution/experiments/composition-series/aura-replacement-ray-shield.ts
fixture_core=docs/design/battle-execution/experiments/ordered-hit/core.ts
shared_core=packages/battle-runtime/src/ordered-hit.ts
evidence=/tmp/1349-aura-replacement-evidence
cp "$fixture_core" "$evidence/fixture-core.original"
cp "$shared_core" "$evidence/shared-core.original"
sha256sum "$fixture_core" "$shared_core" > "$evidence/original.sha256"
restore() {
  cp "$evidence/fixture-core.original" "$fixture_core"
  cp "$evidence/shared-core.original" "$shared_core"
}
trap restore EXIT

pnpm exec prettier --write "$fixture"
pnpm exec tsx "$fixture"
sed -i 's/current.aura?.id === effectId ? { ...current, aura: undefined } : current/({ ...current, aura: undefined })/' "$fixture_core"
if pnpm exec tsx "$fixture" > "$evidence/unguarded-cleanup.log" 2>&1; then
  echo "Expected unguarded cleanup to fail" >&2
  exit 1
fi
rg -F "'Ray attack (disadvantage)'" "$evidence/unguarded-cleanup.log"
restore

sed -i '0,/if (!(yield\* operations.wouldHit(roll))) return yield\* operations.miss(roll);/s//return yield* operations.miss(roll);/' "$shared_core"
if pnpm exec tsx "$fixture" > "$evidence/forced-core-miss.log" 2>&1; then
  echo "Expected shared Core forced miss to fail" >&2
  exit 1
fi
rg -F "Error: Unused fixture answers" "$evidence/forced-core-miss.log"
restore
sha256sum -c "$evidence/original.sha256"
pnpm exec tsx "$fixture"
git diff --check
