#!/usr/bin/env bash
set -euo pipefail
cd /tmp/dnd-1349-trip-ray-mcp-independent
export PATH=/home/node/.local/share/mise/installs/node/22/bin:$PATH
out=/tmp/1349-trip-independent-causality
mutation_target=packages/battle-runtime/src/ordered-hit.ts
test_target=packages/mcp/src/trip-ray-rebuke-public.test.ts
git diff --exit-code -- "$mutation_target" "$test_target"
git rev-parse HEAD > "$out/base.txt"
mutation_backup=$(mktemp)
test_backup=$(mktemp)
cp "$mutation_target" "$mutation_backup"
cp "$test_target" "$test_backup"
restore_mutation_source() {
  cp "$mutation_backup" "$mutation_target"
  cp "$test_backup" "$test_target"
  rm "$mutation_backup" "$test_backup"
}
trap restore_mutation_source EXIT
python3 - "$mutation_target" "$test_target" <<'PY'
from pathlib import Path
from sys import argv
core = Path(argv[1])
s = core.read_text()
original = "if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);"
a = s.index(original, s.index("yield* operations.defend(roll);"))
core.write_text(s[:a] + s[a:].replace(original, "if (yield* operations.wouldHit(roll)) return yield* operations.miss(roll);", 1))
test = Path(argv[2])
s = test.read_text()
start = s.index("    const rayResponse =")
end = s.index("    expect(currentDamage(storedBattle())).toEqual(tripDamage);", start)
s = s[:start] + """    const originalResponse = rayDice;
    const afterMiss = envelope(originalResponse).frontier;
    assert(
      afterMiss.decisionHole?.trigger === "afterDamage",
      "Expected original Rebuke immediately after Ray miss, got " +
        afterMiss.kind +
        ":" +
        (afterMiss.holes?.map(({ kind }) => kind).join(",") ?? ""),
    );
    expect(hp(originalResponse, ROGUE)).toBe(rogueHp);
""" + s[end:]
s = s.replace("rogueHp - 9", "rogueHp - 5")
test.write_text(s)
PY
git apply /tmp/dnd-1349-trip-mcp-causality/miss-speed-after-end-turn.patch
git diff -- "$mutation_target" "$test_target" > "$out/core-miss.patch"
pnpm --filter @dnd/mcp exec vitest run src/trip-ray-rebuke-public.test.ts -t '^regular' --bail=1 --maxWorkers=1 > "$out/core-miss.log" 2>&1
rg 'Test Files|Tests ' "$out/core-miss.log"
python3 - "$test_target" <<'PY'
from pathlib import Path
from sys import argv
p = Path(argv[1])
s = p.read_text()
assert s.count("resolveCoreReadiedSpell") == 2
p.write_text(s.replace("resolveCoreReadiedSpell", "resolveCandidateReadiedSpell"))
PY
git diff -- "$mutation_target" "$test_target" > "$out/legacy-substitution.patch"
status=0
pnpm --filter @dnd/mcp exec vitest run src/trip-ray-rebuke-public.test.ts -t '^regular' --bail=1 --maxWorkers=1 > "$out/legacy-substitution.log" 2>&1 || status=$?
if [[ "$status" != 1 ]] || ! rg -q 'Expected original Rebuke immediately after Ray miss, got holes:rolledDice' "$out/legacy-substitution.log"; then
  tail -c 3500 "$out/legacy-substitution.log"
  exit 1
fi
rg 'Expected original Rebuke immediately after Ray miss|Test Files|Tests ' "$out/legacy-substitution.log"
