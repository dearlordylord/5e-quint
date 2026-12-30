set -uo pipefail
file=packages/battle-runtime/src/battle-core-wait.ts
cp "$file" "$out/battle-core-wait.original.ts"
trap 'cp "$out/battle-core-wait.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old='  if (binding.window === "call") return outer >= 0;';assert s.count(old)==1;s=s.replace(old,'');p.write_text(s)
CONTROL
QUINT_SEED=731 MBT_TRACES=3 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-next-question.test.ts src/lab1349-paid-owner/readied-weapon.mbt.test.ts src/lab1349-paid-owner/readied-weapon-limit.test.ts -t Quint --reporter=default --reporter=json --outputFile.json="$out/scope-control.json" > "$out/scope-control.log" 2>&1; scope=$?
cp "$out/battle-core-wait.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/battle-core-wait.original.ts"; scoperestored=$?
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
cmp -s "$file" "$out/transaction.original.ts"; ownerrestored=$?
printf '{"scope":%s,"scoperestored":%s,"owner":%s,"ownerrestored":%s}\n' "$scope" "$scoperestored" "$owner" "$ownerrestored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/scope-control.log" "$out/owner-control.log"
[ "$scope" = 1 ] && [ "$scoperestored" = 0 ] && [ "$owner" = 1 ] && [ "$ownerrestored" = 0 ]
