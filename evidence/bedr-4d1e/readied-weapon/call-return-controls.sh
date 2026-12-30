set -uo pipefail
file=packages/battle-runtime/src/battle-reducer/spell-effects.ts
cp "$file" "$out/spell-effects.original.ts"
trap 'cp "$out/spell-effects.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old="""spellSlots: expendSpellSlotInCapacities(
            actor.origin.spellcasting.spellSlots,
            slot,
          ),""";assert s.count(old)==1;s=s.replace(old,'spellSlots: actor.origin.spellcasting.spellSlots,');p.write_text(s)
CONTROL
QUINT_SEED=731 MBT_TRACES=3 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon-limit.test.ts -t Quint --reporter=default --reporter=json --outputFile.json="$out/payment-control.json" > "$out/payment-control.log" 2>&1; payment=$?
cp "$out/spell-effects.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/spell-effects.original.ts"; paymentrestored=$?
file=packages/battle-runtime/src/ordered-hit.ts
cp "$file" "$out/ordered-hit.original.ts"
trap 'cp "$out/ordered-hit.original.ts" "$file"' EXIT
python3 - "$file" <<'CONTROL'
from pathlib import Path
import sys
p=Path(sys.argv[1]);s=p.read_text();old='  if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);';assert s.count(old)==2;a,b=s.rsplit(old,1);p.write_text(a+'  // Causal control: skip the post-defense hit check.'+b)
CONTROL
QUINT_SEED=731 MBT_TRACES=3 pnpm --filter @dnd/battle-runtime exec vitest run src/lab1349-paid-owner/readied-weapon.mbt.test.ts --reporter=default --reporter=json --outputFile.json="$out/shield-control.json" > "$out/shield-control.log" 2>&1; shield=$?
cp "$out/ordered-hit.original.ts" "$file"
trap - EXIT
cmp -s "$file" "$out/ordered-hit.original.ts"; shieldrestored=$?
printf '{"payment":%s,"paymentrestored":%s,"shield":%s,"shieldrestored":%s}\n' "$payment" "$paymentrestored" "$shield" "$shieldrestored" > "$out/exit-codes.json"
cat "$out/exit-codes.json" "$out/payment-control.log" "$out/shield-control.log"
[ "$payment" = 1 ] && [ "$paymentrestored" = 0 ] && [ "$shield" = 1 ] && [ "$shieldrestored" = 0 ]
