set -uo pipefail
pnpm exec quint typecheck packages/battle-runtime/battle-runtime-readied-weapon-rebuke.mbt.qnt > "$out/model-types.log" 2>&1; modeltypes=$?
QUINT_SEED=731 MBT_TRACES=6 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-limit.test.ts src/lab1349-paid-owner/readied-weapon.test.ts src/readied-weapon-core-admission.test.ts src/lab1349-paid-owner/readied-weapon.mbt.test.ts --reporter=default --reporter=json --outputFile.json="$out/tests.json" > "$out/tests.log" 2>&1; tests=$?
pnpm --filter @dnd/battle-runtime typecheck > "$out/types.log" 2>&1; types=$?
node scripts/run-oxlint.mjs packages/battle-runtime/src/battle-core-wait.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-attack-execution.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts packages/battle-runtime/src/lab1349-paid-owner/candidate-readied-weapon.ts packages/battle-runtime/src/lab1349-paid-owner/readied-weapon-limit.test.ts packages/battle-runtime/src/readied-weapon-core-admission.test.ts > "$out/lint.json" 2>&1; lint=$?
file=packages/battle-runtime/src/battle-core-wait.ts
cp "$file" "$out/battle-core-wait.original.ts"
trap 'cp "$out/battle-core-wait.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old='  if (returns === undefined) return "resolved";';assert s.count(old)==1;s=s.replace(old,'  if (returns === undefined) return checkpoint.continuation.kind === "resolved" ? "resolved" : undefined;');p.write_text(s)
CONTROL
QUINT_SEED=731 MBT_TRACES=3 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-limit.test.ts src/lab1349-paid-owner/readied-weapon.mbt.test.ts -t Quint --reporter=default --reporter=json --outputFile.json="$out/control.json" > "$out/control.log" 2>&1; control=$?
cp "$out/battle-core-wait.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/battle-core-wait.original.ts"; restored=$?
printf '{"modeltypes":%s,"tests":%s,"types":%s,"lint":%s,"control":%s,"restored":%s}\n' "$modeltypes" "$tests" "$types" "$lint" "$control" "$restored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/tests.log" "$out/types.log" "$out/control.log"
[ "$modeltypes" = 0 ] && [ "$tests" = 0 ] && [ "$types" = 0 ] && [ "$lint" = 0 ] && [ "$control" = 1 ] && [ "$restored" = 0 ]
