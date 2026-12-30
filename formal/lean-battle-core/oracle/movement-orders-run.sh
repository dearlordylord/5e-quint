#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/../../.." && pwd)
output=${1:?Usage: movement-orders-run.sh absolute-evidence-directory}
mkdir -p "$output"
output=$(cd "$output" && pwd)
cd "$repo"
. scripts/resource-lock-owner.sh
if [[ ${MOVEMENT_ORDERS_LOCKED:-0} != 1 ]]; then
  export MOVEMENT_ORDERS_LOCKED=1
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash "$0" "$output"
  exit $?
fi
scripts/assert-resource-lock.sh broad
[[ ! -e "$output/steps.tsv" ]] || { echo "Evidence directory already has a run"; exit 2; }
printf 'mode\texit\n' > "$output/steps.tsv"
git rev-parse HEAD > "$output/revision"
sha256sum formal/lean-battle-core/oracle/movement-orders{.test.ts,.config.mjs,.tsconfig.json,-run.sh} > "$output/probe-inputs.sha256"
git ls-files -z packages/battle-runtime packages/shared packages/shared-algebras packages/surface | xargs -0 sha256sum > "$output/production-inputs.sha256"
pnpm exec tsc --project formal/lean-battle-core/oracle/movement-orders.tsconfig.json --noEmit > "$output/typecheck.log" 2>&1
for mode in clean free-plants retained-orders missing-dodge; do
  fault=$mode
  [[ $mode != clean ]] || fault=""
  code=0
  MOVEMENT_ORDERS_FAULT="$fault" \
  MOVEMENT_ORDERS_PATCH_RECEIPT="$output/$mode.patch.json" \
  MOVEMENT_ORDERS_EVIDENCE="$output/$mode.json" \
  pnpm exec vitest run formal/lean-battle-core/oracle/movement-orders.test.ts \
    --config formal/lean-battle-core/oracle/movement-orders.config.mjs \
    --reporter=default --reporter=json --outputFile.json="$output/$mode.vitest.json" > "$output/$mode.log" 2>&1 || code=$?
  printf '%s\t%s\n' "$mode" "$code" >> "$output/steps.tsv"
  if [[ $mode == clean ]]; then
    [[ $code == 0 ]] || { cat "$output/$mode.log"; exit 1; }
  else
    [[ $code == 1 ]] || { cat "$output/$mode.log"; exit 1; }
    node --input-type=module - "$output/$mode.json" "$output/$mode.patch.json" "$output/$mode.vitest.json" "$mode" <<'JS'
import fs from 'node:fs';
const evidence = JSON.parse(fs.readFileSync(process.argv[2]));
const patch = JSON.parse(fs.readFileSync(process.argv[3]));
if (!(evidence.faultHits > 0) || patch.matches !== 1) throw Error('Unreached fault');
const results = JSON.parse(fs.readFileSync(process.argv[4]));
const failed = results.testResults.flatMap(file => file.assertionResults)
  .filter(test => test.status === 'failed').map(test => test.title);
const expected = {
  'free-plants': ['overgrown ten-foot route exceeds thirty, refuses unchanged, five-foot retry costs twenty'],
  'retained-orders': ['nextTurn order after a real start effect has the specified next-turn consequence'],
  'missing-dodge': ['nextTurn order after a real start effect has the specified next-turn consequence',
    'without orders a real Heroism start grant precedes automatic Dodge'],
}[process.argv[5]];
if (results.numTotalTests !== 5 || JSON.stringify(failed.sort()) !== JSON.stringify(expected.sort()))
  throw Error(`Unexpected failure set ${JSON.stringify(failed)}`);
JS
  fi
done
sha256sum -c "$output/production-inputs.sha256" > "$output/production-unchanged.log"
printf 'PASS clean five histories; three reached fault bundles rejected; production bytes unchanged\n'
