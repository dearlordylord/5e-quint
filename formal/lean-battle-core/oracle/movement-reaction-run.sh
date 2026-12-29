#!/usr/bin/env bash
set -euo pipefail
repo=$(cd "$(dirname "$0")/../../.." && pwd)
output=${1:?Usage: movement-reaction-run.sh new-evidence-directory}
mkdir -p "$output"
output=$(cd "$output" && pwd)
cd "$repo"
. scripts/resource-lock-owner.sh
if [[ ${MOVEMENT_REACTION_LOCKED:-0} != 1 ]]; then
  export MOVEMENT_REACTION_LOCKED=1
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash "$0" "$output"
  exit $?
fi
scripts/assert-resource-lock.sh broad
[[ ! -e "$output/steps.tsv" ]] || { echo "Evidence directory already has a run"; exit 2; }
printf 'mode\texit\n' > "$output/steps.tsv"
git rev-parse HEAD > "$output/revision"
sha256sum formal/lean-battle-core/oracle/movement-reaction{.test.ts,.config.mjs,.tsconfig.json,-run.sh} > "$output/probe-inputs.sha256"
git ls-files -z packages/battle-runtime packages/shared packages/shared-algebras packages/surface | xargs -0 sha256sum > "$output/production-inputs.sha256"
pnpm exec tsc --project formal/lean-battle-core/oracle/movement-reaction.tsconfig.json --noEmit --singleThreaded > "$output/typecheck.log" 2>&1
for mode in clean ignore-budget missing-debit move-unconscious; do
  fault=$mode
  [[ $mode != clean ]] || fault=""
  code=0
  MOVEMENT_REACTION_FAULT="$fault" \
  MOVEMENT_REACTION_PATCH_RECEIPT="$output/$mode.patch.json" \
  MOVEMENT_REACTION_EVIDENCE="$output/$mode.json" \
  pnpm exec vitest run formal/lean-battle-core/oracle/movement-reaction.test.ts \
    --config formal/lean-battle-core/oracle/movement-reaction.config.mjs \
    --reporter=default --reporter=json --outputFile.json="$output/$mode.vitest.json" > "$output/$mode.log" 2>&1 || code=$?
  printf '%s\t%s\n' "$mode" "$code" >> "$output/steps.tsv"
  [[ $mode != clean || $code == 0 ]] || { cat "$output/$mode.log"; exit 1; }
  [[ $mode == clean || $code == 1 ]] || { cat "$output/$mode.log"; exit 1; }
  node --input-type=module - "$output" "$mode" <<'JS'
import fs from 'node:fs';
import path from 'node:path';
const [directory, mode] = process.argv.slice(2);
const read = suffix => JSON.parse(fs.readFileSync(path.join(directory, mode + suffix)));
const results = read('.vitest.json');
const failed = results.testResults.flatMap(file => file.assertionResults)
  .filter(test => test.status === 'failed').map(test => test.title);
const titles = {
  accept: 'accepted OA charges one Reaction and only then the surviving overgrown departure',
  reject: 'cost-invalid threat refuses whole state then exact pending retry matches direct accepted departure',
  drop: 'OA dropping mover unconscious spends Reaction but cancels unpaid departure and permits turn recovery',
};
const expected = {
  clean: [], 'ignore-budget': [titles.reject],
  'missing-debit': [titles.accept, titles.reject, titles.drop],
  'move-unconscious': [titles.drop],
}[mode];
if (results.numTotalTests !== 4 || JSON.stringify(failed.sort()) !== JSON.stringify(expected.sort()))
  throw Error(`Unexpected failure set ${JSON.stringify(failed)}`);
if (mode !== 'clean' && (!(read('.json').faultHits > 0) || read('.patch.json').matches !== 1))
  throw Error('Unreached fault');
JS
done
sha256sum -c "$output/probe-inputs.sha256" > "$output/probe-unchanged.log"
sha256sum -c "$output/production-inputs.sha256" > "$output/production-unchanged.log"
printf 'PASS four clean groups, five history executions; three reached fault bundles rejected; production unchanged\n'
