#!/usr/bin/env bash
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
if [[ "${1:-}" != --locked ]]; then
  . scripts/resource-lock-owner.sh
  with_resource_lock_owner scripts/with-broad-workspace-lock.sh bash "$0" --locked
  exit
fi
core=packages/battle-runtime/src/ordered-hit.ts
legacy=packages/battle-runtime/src/lab1349-paid-owner/candidate-ray.ts
original=packages/mcp/src/selected-ray-public-admission.test.ts
substitute=packages/mcp/src/selected-ray-public-admission.substitute-$$.test.ts
backup=$(mktemp -d)
cp "$core" "$backup/core"
cp "$legacy" "$backup/legacy"
cleanup() {
  cp "$backup/core" "$core"
  cp "$backup/legacy" "$legacy"
  rm -f "$substitute"
  rm -rf "$backup"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

run_mcp() {
  pnpm --filter @dnd/mcp exec vitest run "$1" -t 'route core\)' --bail 1 --reporter=verbose
}

probe_fixture() {
  ORDERED_HIT_PROBE_EXPECT_MISS="$1" pnpm exec tsx -e '
import assert from "node:assert/strict";
import { resolveAttack, run } from "./docs/design/battle-execution/experiments/ordered-hit/core.ts";
import { brutalStrike, recklessAttack, shield, topple } from "./docs/design/battle-execution/experiments/ordered-hit/rules.ts";
const miss = process.env.ORDERED_HIT_PROBE_EXPECT_MISS === "1";
const wizard = { hp: 22, maxHp: 22, ac: 15, reaction: true, slot: true };
const initial = { creatures: { striker: { hp: 25, maxHp: 25, ac: 15 }, target: wizard, ally: { hp: 25, maxHp: 25, ac: 15, reaction: true } }, turn: 1, losses: {} };
const maul = { rollFacts: { strengthBased: true, ownTurn: true, recklessAttackUsed: true, brutalStrikeAvailable: true }, id: "maul", attacker: "striker", target: "target", bonus: 8, flatDamage: 4, baseDamage: { name: "weapon", dice: { count: 2, sides: 6 } } };
const observed = run(resolveAttack(maul, [brutalStrike, recklessAttack, shield, topple("ally")], () => "hit"), initial, miss ? [true, [8]] : [true, [8], true]);
const opening = ["maul forgo Advantage for Brutal Strike (Hamstring Blow)?", "maul attack"];
assert.deepEqual(observed.questions, miss ? opening : [...opening, "maul Shield?"]);
assert.equal(observed.result, undefined);
assert.deepEqual(observed.world.creatures.target, miss ? wizard : { ...wizard, ac: 20, reaction: false, slot: false });
assert.deepEqual(observed.world.losses, {});
console.log(JSON.stringify({ questions: observed.questions, target: observed.world.creatures.target }));
'
}

probe_fixture 0
python3 - "$core" <<'PY'
from pathlib import Path
import sys
path = Path(sys.argv[1])
source = path.read_text()
check = "if (!(yield* operations.wouldHit(roll))) return yield* operations.miss(roll);"
assert source.count(check) == 2
path.write_text(source.replace(check, "if (yield* operations.wouldHit(roll)) return yield* operations.miss(roll);", 1))
PY
probe_fixture 1
CORE_RAY_FORCE_MISS_WITNESS=1 run_mcp src/selected-ray-public-admission.test.ts
python3 - "$original" "$substitute" <<'PY'
from pathlib import Path
import sys
source = Path(sys.argv[1]).read_text()
binding = "import { resolveCoreReadiedSpell }"
assert source.count(binding) == 1
Path(sys.argv[2]).write_text(source.replace(binding, "import { resolveCandidateReadiedSpell as resolveCoreReadiedSpell }"))
PY
if CORE_RAY_FORCE_MISS_WITNESS=1 run_mcp "src/${substitute##*/}" > "$backup/substitution.log" 2>&1; then
  cat "$backup/substitution.log"
  echo 'Unexpected success with the old resolver substituted for Core.'
  exit 1
fi
cat "$backup/substitution.log"
rg -q 'Spell damage \(3d6-necrotic\)' "$backup/substitution.log"
rg -q 'Spell damage \(2d8-cold\)' "$backup/substitution.log"
cp "$backup/core" "$core"
python3 - "$legacy" <<'PY'
from pathlib import Path
import sys
path = Path(sys.argv[1])
source = path.read_text()
condition = "hit.value.wouldHit(release.input.state)"
assert source.count(condition) == 1
path.write_text(source.replace(condition, "false"))
PY
probe_fixture 0
run_mcp src/selected-ray-public-admission.test.ts
cp "$backup/legacy" "$legacy"
cmp "$backup/core" "$core"
cmp "$backup/legacy" "$legacy"
