import assert from "node:assert/strict";
import * as core from "./core";
import type { Procedure, World } from "./core";

const initial: World = {
  creatures: {
    striker: { hp: 2, maxHp: 8, ac: 15 },
    caster: { hp: 22, maxHp: 22, ac: 15 },
  },
  turn: 1,
  losses: {},
};

assert.equal(Object.hasOwn(core, "apply"), false);

const directHpChange = core.update(
  "striker",
  // @ts-expect-error An effect callback cannot return a Hit Point change.
  (effects) => ({ ...effects, hp: -8 }),
);
assert.throws(
  () => core.run(directHpChange, initial, []),
  /Creature effects cannot change Hit Points or death/,
);

const widenedHpChange = core.update("striker", (effects) => {
  Object.assign(effects, { hp: -8, dead: false });
  return effects;
});
assert.throws(
  () => core.run(widenedHpChange, initial, []),
  /Creature effects cannot change Hit Points or death/,
);

function* forgedWorldChange(): Procedure<void> {
  const operation = {
    kind: "apply" as const,
    change: (world: World) => [
      core.changeCreature(world, "striker", {
        ...world.creatures.striker,
        hp: -8,
      }),
      undefined,
    ],
  };
  // @ts-expect-error A plain object cannot stand in for a Core world change.
  yield operation;
}
assert.throws(() => core.run(forgedWorldChange(), initial, []), TypeError);

const queryMutation = core.read(({ creatures }) => {
  const writable: { hp: number } = creatures.striker;
  writable.hp = -8;
});
assert.equal(
  core.run(queryMutation, initial, []).world.creatures.striker.hp,
  2,
);

const observed = core.run(core.yesNo("Observe striker?"), initial, [true], {
  observeQuestion(_prompt, { creatures }) {
    const writable: { hp: number } = creatures.striker;
    writable.hp = -8;
  },
});
assert.equal(observed.world.creatures.striker.hp, 2);

const suppliedWorld = structuredClone(initial);
function* mutateSuppliedWorld(): Procedure<void> {
  const writable: { hp: number } = suppliedWorld.creatures.striker;
  writable.hp = -8;
}
assert.equal(
  core.run(mutateSuppliedWorld(), suppliedWorld, []).world.creatures.striker.hp,
  2,
);

const flare = { id: "flare", source: "caster", target: "striker", amount: 10 };
const damage = core.run(core.applyDamage(flare), initial, []);
assert.equal(damage.world.creatures.striker.hp, 0);
assert.equal(damage.world.creatures.striker.dead, true);
assert.deepEqual(damage.world.losses, { flare: 2 });
assert.throws(
  () => core.run(core.applyDamage({ ...flare, amount: -1 }), initial, []),
  /Invalid Hit Point amount/,
);
assert.throws(
  () => core.run(core.heal("striker", -1), initial, []),
  /Invalid Hit Point amount/,
);
assert.equal(core.run(core.heal("striker", 8), damage.world, []).result, 0);

const spark = { id: "spark", source: "striker", target: "caster", amount: 4 };
const firstSpark = core.run(core.applyDamage(spark), initial, []);
const secondSpark = core.run(
  core.applyDamage({ ...spark, id: "duplicate with a fresh ID" }),
  firstSpark.world,
  [],
);
assert.equal(secondSpark.world.creatures.caster.hp, 14);
assert.deepEqual(secondSpark.world.losses, {
  spark: 4,
  "duplicate with a fresh ID": 4,
});

console.log(
  "Raw effect and world writes failed. Mutating snapshots and inputs left live HP alone.",
);
console.log(
  "The synthetic Flare dealt lethal damage once through applyDamage.",
);
console.log(
  "A fresh caller-supplied ID let the same Spark harm the caster twice.",
);
