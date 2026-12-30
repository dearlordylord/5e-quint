set -uo pipefail
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-limit.test.ts src/lab1349-paid-owner/readied-weapon.test.ts src/readied-weapon-core-admission.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
pnpm --filter @dnd/battle-runtime typecheck > "$out/types.log" 2>&1; types=$?
node scripts/run-oxlint.mjs packages/battle-runtime/src/battle-core-wait.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-attack-execution.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-readied-weapon.ts packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-limit.test.ts packages/battle-runtime/src/readied-weapon-core-admission.test.ts > "$out/lint.json" 2>&1; lint=$?
printf '{"tests":%s,"types":%s,"lint":%s}\n' "$tests" "$types" "$lint" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log" "$out/types.log"
[ "$tests" = 0 ] && [ "$types" = 0 ] && [ "$lint" = 0 ]
