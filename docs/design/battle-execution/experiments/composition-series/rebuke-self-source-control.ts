import assert from "node:assert/strict";
import { movementFeet } from "@dnd/shared/types";
import { applyDamage, run, type World } from "../ordered-hit/core";
import type { FixtureSightPremises } from "../ordered-hit/fixture-observer-sight";
import { hellishRebuke } from "../ordered-hit/rules";

const selfSight: FixtureSightPremises = {
  observerUnconscious: false,
  targetHidden: false,
  targetInvisible: false,
  targetEthereal: false,
  observerSeesInvisibleAndEthereal: false,
  senses: [],
  spatial: {
    distanceFeet: movementFeet(0),
    cover: "none",
    hasSightLine: true,
    illumination: "brightLight",
  },
};
const initial: World = {
  creatures: {
    holder: { hp: 30, maxHp: 30, ac: 15, reaction: true, slot: true },
  },
  turn: 1,
  losses: {},
};
const dialogue = [
  ["self damage Hellish Rebuke?", true],
  ["self damage Hellish Rebuke save succeeds", true],
  ["self damage Hellish Rebuke damage", [5, 5]],
] as const;

const { world, result, questions } = run(
  applyDamage({
    id: "self damage",
    source: "holder",
    target: "holder",
    amount: 4,
  }),
  initial,
  dialogue.map(([, answer]) => answer),
  {
    rules: [hellishRebuke("holder", { holder: selfSight })],
    observeQuestion(actual, _state, index) {
      assert.equal(actual, dialogue[index]?.[0]);
    },
  },
);
assert.equal(result.hpLoss, 4);
assert.deepEqual(
  questions,
  dialogue.map(([question]) => question),
);
assert.deepEqual(world.losses, {
  "self damage": 4,
  "self damage Hellish Rebuke": 5,
});
assert.equal(world.creatures.holder.hp, 21);
assert.equal(world.creatures.holder.reaction, false);
assert.equal(world.creatures.holder.slot, false);
console.log(JSON.stringify({ questions, world }));
