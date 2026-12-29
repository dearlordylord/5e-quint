#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "${1:-}" != --locked ]]; then
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash "$0" --locked
  exit
fi

scripts/assert-resource-lock.sh broad

printf 'server=%s source=%s\n' "$(hostname)" "$(git rev-parse HEAD)"
node --version
pnpm --version

core=packages/battle-runtime/src/ordered-hit.ts
test=packages/mcp/src/tactical-shift-return-public.test.ts
backup=$(mktemp -d)
cp "$core" "$backup/core"
cp "$test" "$backup/test"
cleanup() {
  cp "$backup/core" "$core"
  cp "$backup/test" "$test"
  rm -rf "$backup"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

run_regular() {
  pnpm --filter @dnd/mcp exec vitest run src/tactical-shift-return-public.test.ts --pool=threads --maxWorkers=1 -t '^regular '
}

python3 - "$core" "$test" <<'PY'
from pathlib import Path
import sys

core = Path(sys.argv[1])
source = core.read_text()
original = 'if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);'
assert source.count(original) == 2
core.write_text(source.replace(original, 'if (yield* operations.wouldHit(roll)) return yield* operations.miss(roll);', 1))

test = Path(sys.argv[2])
source = test.read_text()
original = '''      expect(creature(damage, FIGHTER).hp).toBe(maxHp - 4);
      const healed = await reply(table, damage, "rolledDice", (hole) => {
        expect(hole.label).toBe("Spell damage (1d8-cold)");
        return dice([3]);
      });'''
assert source.count(original) == 1
witness = '''      expect(
        envelope(damage).frontier,
        "A forced Core miss must return to the pending healing without a Ray damage question: " + JSON.stringify(envelope(damage).frontier.holes),
      ).toMatchObject({ kind: "acts" });
      const healed = damage;'''
source = source.replace(original, witness)
assert source.count('maxHp - 1') == 3
assert source.count('speedFeet: 20, spentFeet: 0') == 2
test.write_text(source.replace('maxHp - 1', 'maxHp').replace('speedFeet: 20, spentFeet: 0', 'speedFeet: 30, spentFeet: 0'))
PY

printf '\nForced miss in shared Core with the real adapter\n'
git diff --stat
run_regular

python3 - "$test" <<'PY'
from pathlib import Path
import sys

test = Path(sys.argv[1])
source = test.read_text()
original = "import { resolveCoreReadiedSpell }"
assert source.count(original) == 1
test.write_text(source.replace(original, "import { resolveCandidateReadiedSpell as resolveCoreReadiedSpell }"))
PY

printf '\nSame forced miss with the old resolver under the same deployment ID\n'
if run_regular > "$backup/legacy.log" 2>&1; then
  cat "$backup/legacy.log"
  echo 'Unexpected pass with the old resolver substituted for Core.'
  exit 1
fi
cat "$backup/legacy.log"
rg -q 'A forced Core miss must return to the pending healing without a Ray damage question' "$backup/legacy.log"
rg -q 'Spell damage \(1d8-cold\)' "$backup/legacy.log"

cp "$backup/core" "$core"
cp "$backup/test" "$test"
cmp "$backup/core" "$core"
cmp "$backup/test" "$test"
printf '\nControls complete. The forced Core miss passed and the restored old resolver asked for Cold damage.\n'
