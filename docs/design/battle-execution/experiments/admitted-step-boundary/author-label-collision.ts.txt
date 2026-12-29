import assert from "node:assert/strict";
import {
  applyDamage,
  resolveAttack,
  run,
  type Attack,
  type DamageResult,
  type Rules,
  type World,
} from "../ordered-hit/core";

const initial: World = {
  creatures: {
    striker: { hp: 22, maxHp: 22, ac: 15 },
    target: { hp: 22, maxHp: 22, ac: 15 },
  },
  turn: 1,
  losses: {},
};
const damageSeen: DamageResult[] = [];
const observer: Rules = {
  *damageTaken(result) {
    damageSeen.push(result);
  },
};
const spark = { id: "Spark", source: "striker", target: "target", amount: 4 };
const first = run(applyDamage(spark), initial, [], { rules: [observer] });
assert.equal(first.world.creatures.target.hp, 18);
assert.deepEqual(damageSeen, [{ ...spark, hpLoss: 4 }]);
const restored: World = JSON.parse(JSON.stringify(first.world));

const renamedSpark = { ...spark, id: "Spark renamed" };
const renamed = run(applyDamage(renamedSpark), restored, [], {
  rules: [observer],
});
assert.equal(renamed.world.creatures.target.hp, 14);
assert.deepEqual(damageSeen.slice(1), [{ ...renamedSpark, hpLoss: 4 }]);
console.log("Repeated Spark, renamed after load: 14 HP (required 18)");

assert.throws(
  () => run(applyDamage({ ...spark }), restored, [], { rules: [observer] }),
  { message: "Repeated damage: Spark" },
);
assert.equal(damageSeen.length, 2);
console.log("Fresh run with identical damage proposal: Repeated damage: Spark");

const ray: Attack = {
  id: "Ray",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 0,
  baseDamage: { name: "Cold", dice: { count: 1, sides: 8 } },
};
const answers = [[8], [4]];
const offered: string[] = [];
assert.throws(
  () =>
    run(
      resolveAttack({ ...ray, id: spark.id }, [], (hit) => hit),
      restored,
      answers,
      {
        observeQuestion(question) {
          offered.push(question);
        },
      },
    ),
  { message: "Repeated damage: Spark" },
);
assert.deepEqual(offered, ["Spark attack", "Spark damage Cold"]);
console.log("New Ray, same label as Spark: Repeated damage: Spark (required 14 HP)");

const control = run(resolveAttack(ray, [], (hit) => hit), restored, answers);
assert.equal(control.result?.total, 16);
assert.equal(control.world.creatures.target.hp, 14);
console.log("New Ray, different label: hit 16 vs AC 15, 14 HP");
