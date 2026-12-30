set -uo pipefail
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-later-child.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
pnpm --filter @dnd/battle-runtime typecheck > "$out/types.log" 2>&1; types=$?
node scripts/run-oxlint.mjs packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-later-child.test.ts > "$out/lint.json" 2>&1; lint=$?
file=packages/battle-runtime/src/battle-runtime-transaction.ts
cp "$file" "$out/transaction.original.ts"
trap 'cp "$out/transaction.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();a='selected.checkpoint === waiting.top.control.binding.nativeCheckpoint';assert s.count(a)==1;s=s.replace(a,'true');p.write_text(s)
CONTROL
pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-later-child.test.ts -t 'selected later Ready child exposes admission limit' --reporter=default --reporter=json --outputFile.json="$out/control.json" > "$out/control.log" 2>&1; control=$?
cp "$out/transaction.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/transaction.original.ts"; restored=$?
printf '{"tests":%s,"types":%s,"lint":%s,"control":%s,"restored":%s}\n' "$tests" "$types" "$lint" "$control" "$restored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log" "$out/types.log" "$out/lint.json" "$out/control.log"
[ "$tests" = 0 ] && [ "$types" = 0 ] && [ "$lint" = 0 ] && [ "$control" = 1 ] && [ "$restored" = 0 ]
