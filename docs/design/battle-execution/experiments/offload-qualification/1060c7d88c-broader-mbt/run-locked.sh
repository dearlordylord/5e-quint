#!/usr/bin/env bash
set -euo pipefail
scripts/assert-resource-lock.sh mbt
printf "Movement first\n"
pnpm --filter @dnd/battle-runtime exec vitest run src/rule-core-movement.mbt.test.ts --maxWorkers=1 --bail=1 --reporter=verbose
printf "Five remaining historical suites\n"
pnpm --filter @dnd/battle-runtime exec vitest run \
  src/cunning-strike-source-pools.mbt.test.ts \
  src/suspended-grease-shield.mbt.test.ts \
  src/touch-ray-touch.mbt.test.ts \
  src/trip-ray-rebuke.mbt.test.ts \
  src/rule-core-reactions.mbt.test.ts \
  --maxWorkers=1 --bail=1 --reporter=verbose
