import assert from "node:assert/strict";
import { resolveAttack, run, type Attack, type Rules, type World } from "./core";
import { brutalStrike } from "./rules";

const attack: Attack = {
  id: "swing",
  attacker: "a",
  target: "b",
  bonus: 0,
  flatDamage: 0,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
};
const creature = { hp: 30, maxHp: 30, ac: 15 };
const world: World = { creatures: { a: creature, b: creature }, turn: 1, losses: {} };
const faerieFire: Rules = {
  *beforeRoll() {
    return { mode: "advantage" };
  },
};

const accepted = run(
  resolveAttack(attack, [brutalStrike, faerieFire], (_hit, sources) => sources),
  world,
  [true, [16], [4], [6]],
);
assert.deepEqual(accepted.questions, [
  "swing forgo Advantage for Brutal Strike (Hamstring Blow)?",
  "swing attack",
  "swing damage weapon",
  "swing damage Brutal Strike",
]);
assert.deepEqual(accepted.world.losses, { swing: 10 });
assert.equal(accepted.world.creatures.b.hamstringSpeedReduction, 15);
