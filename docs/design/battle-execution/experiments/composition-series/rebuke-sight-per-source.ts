import assert from "node:assert/strict";
import { movementFeet } from "@dnd/shared/types";
import { applyDamage, run, type World } from "../ordered-hit/core";
import {
  suppliedAdjacentSight,
  type FixtureSightPremises,
} from "../ordered-hit/fixture-observer-sight";
import { hellishRebuke } from "../ordered-hit/rules";

// Expected before execution. Both sources are in plain sight. Only "near" is
// within the 60 feet of spells.md:3129, so only its damage earns the offer.
// "far" damages first, while the Reaction and slot are still unspent. No facts
// are supplied about "unplaced", so it is never treated as seen.
const farSight: FixtureSightPremises = {
  ...suppliedAdjacentSight,
  spatial: {
    ...suppliedAdjacentSight.spatial!,
    distanceFeet: movementFeet(90),
  },
};
const creature = { hp: 30, maxHp: 30, ac: 15 };
const initial: World = {
  creatures: {
    holder: { ...creature, reaction: true, slot: true },
    near: creature,
    far: creature,
    unplaced: creature,
  },
  turn: 1,
  losses: {},
};
const dialogue = [
  ["near damage Hellish Rebuke?", true],
  ["near damage Hellish Rebuke save succeeds", true],
  ["near damage Hellish Rebuke damage", [5, 5]],
] as const;

function* damage() {
  for (const source of ["far", "unplaced", "near"]) {
    yield* applyDamage({
      id: `${source} damage`,
      source,
      target: "holder",
      amount: 4,
    });
  }
}

const { world, questions } = run(
  damage(),
  initial,
  dialogue.map(([, answer]) => answer),
  {
    rules: [
      hellishRebuke("holder", { near: suppliedAdjacentSight, far: farSight }),
    ],
    observeQuestion(actual, _state, index) {
      assert.equal(actual, dialogue[index]?.[0], "First differing question");
    },
  },
);
assert.deepEqual(
  questions,
  dialogue.map(([question]) => question),
);
assert.deepEqual(world.losses, {
  "far damage": 4,
  "unplaced damage": 4,
  "near damage": 4,
  "near damage Hellish Rebuke": 5,
});
assert.equal(world.creatures.holder.hp, 18);
assert.equal(world.creatures.near.hp, 25);
assert.equal(world.creatures.far.hp, 30);
assert.equal(world.creatures.unplaced.hp, 30);
assert.equal(world.creatures.holder.reaction, false);
assert.equal(world.creatures.holder.slot, false);
console.log(JSON.stringify({ questions, world }));
