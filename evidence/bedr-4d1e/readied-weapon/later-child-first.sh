set -uo pipefail
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-later-child.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
pnpm --filter @dnd/battle-runtime typecheck > "$out/types.log" 2>&1; types=$?
node scripts/run-oxlint.mjs packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-later-child.test.ts > "$out/lint.json" 2>&1; lint=$?
printf '{"tests":%s,"types":%s,"lint":%s}\n' "$tests" "$types" "$lint" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log" "$out/types.log" "$out/lint.json"
[ "$tests" = 0 ] && [ "$types" = 0 ] && [ "$lint" = 0 ]
