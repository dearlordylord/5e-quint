set -uo pipefail
QUINT_SEED=731 MBT_TRACES=6 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-next-question.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
pnpm --filter @dnd/battle-runtime typecheck > "$out/types.log" 2>&1; types=$?
node scripts/run-oxlint.mjs packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-next-question.test.ts > "$out/lint.json" 2>&1; lint=$?
file=packages/battle-runtime/src/battle-runtime-transaction.ts
cp "$file" "$out/transaction.original.ts"
trap 'cp "$out/transaction.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();a='if (authority !== undefined && authority.currentToken !== input.transaction)';b='waiting?.authority.currentToken !== transaction';assert s.count(a)==1 and s.count(b)==1;s=s.replace(a,'if (false)').replace(b,'waiting === undefined');p.write_text(s)
CONTROL
QUINT_SEED=731 MBT_TRACES=3 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-next-question.test.ts -t 'returns once' --reporter=default --reporter=json --outputFile.json="$out/owner-control.json" > "$out/owner-control.log" 2>&1; owner=$?
cp "$out/transaction.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/transaction.original.ts"; restored=$?
printf '{"tests":%s,"types":%s,"lint":%s,"owner":%s,"restored":%s}\n' "$tests" "$types" "$lint" "$owner" "$restored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log" "$out/types.log" "$out/owner-control.log"
[ "$tests" = 0 ] && [ "$types" = 0 ] && [ "$lint" = 0 ] && [ "$owner" = 1 ] && [ "$restored" = 0 ]
