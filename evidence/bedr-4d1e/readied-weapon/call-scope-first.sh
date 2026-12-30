set -uo pipefail
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-next-question.test.ts src/lab1349-paid-owner/readied-weapon.test.ts src/lab1349-paid-owner/readied-weapon-limit.test.ts src/readied-weapon-core-admission.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
printf '{"tests":%s}\n' "$tests" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log"
[ "$tests" = 0 ]
