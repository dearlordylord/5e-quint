import assert from "node:assert/strict";
import {
  resolveAttack,
  run,
  yesNo,
  type Attack,
  type Rules,
  type World,
} from "./core";
import { brutalStrike, recklessAttack } from "./rules";

const rollFacts = {
  strengthBased: true,
  ownTurn: true,
  recklessAttackUsed: true,
  brutalStrikeAvailable: true,
};
const attack: Attack = {
  id: "swing",
  attacker: "a",
  target: "b",
  bonus: 0,
  flatDamage: 0,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
  rollFacts,
};
const creature = { hp: 30, maxHp: 30, ac: 15 };
const world: World = {
  creatures: { a: creature, b: creature, c: creature },
  turn: 1,
  losses: {},
};
const faerieFire: Rules = {
  rollSources:
    ({ target }) =>
    () =>
      target === "b" ? [{ source: "Faerie Fire", mode: "advantage" }] : [],
};
const poisoned: Rules = {
  rollSources: () => () => [{ source: "Poisoned", mode: "disadvantage" }],
};

const choice = "swing forgo Advantage for Brutal Strike (Hamstring Blow)?";
const normal = "swing attack";
const advantage = "swing attack (advantage)";
const weapon = "swing damage weapon";
const rider = "swing damage Brutal Strike";
const acceptedQuestions = [choice, normal, weapon, rider];

function strike(
  rules: readonly Rules[],
  answers: readonly unknown[],
  swing = attack,
  initial = world,
) {
  return run(
    resolveAttack(swing, rules, (_hit, sources) => sources),
    initial,
    answers,
  );
}

for (const [order, rules] of [
  [
    "Reckless Attack then Faerie Fire",
    [brutalStrike, recklessAttack, faerieFire],
  ],
  [
    "Faerie Fire then Reckless Attack",
    [faerieFire, brutalStrike, recklessAttack],
  ],
] as const) {
  const accepted = strike(rules, [true, [16], [4], [6]]);
  assert.deepEqual(accepted.questions, acceptedQuestions, order);
  assert.deepEqual(accepted.result, [
    { name: "weapon", dice: [4] },
    { name: "Brutal Strike", dice: [6] },
  ]);
  assert.deepEqual(accepted.world.losses, { swing: 10 });
  assert.equal(accepted.world.creatures.b.hp, 20);
  assert.equal(accepted.world.creatures.b.hamstringSpeedReduction, 15);

  const declined = strike(rules, [false, [2, 16], [4]]);
  assert.deepEqual(declined.questions, [choice, advantage, weapon], order);
  assert.deepEqual(declined.world.losses, { swing: 4 });
  assert.equal(declined.world.creatures.b.hamstringSpeedReduction, undefined);

  const missed = strike(rules, [true, [2]]);
  assert.deepEqual(missed.questions, [choice, normal], order);
  assert.deepEqual(missed.world.losses, {});
  assert.equal(missed.world.creatures.b.hamstringSpeedReduction, undefined);

  const followup = strike(
    rules,
    [[2, 16], [4]],
    {
      ...attack,
      id: "follow-up",
      target: "c",
      rollFacts: { ...rollFacts, brutalStrikeAvailable: false },
    },
    accepted.world,
  );
  assert.deepEqual(followup.questions, [
    "follow-up attack (advantage)",
    "follow-up damage weapon",
  ]);
  assert.deepEqual(followup.result, [{ name: "weapon", dice: [4] }]);
  assert.deepEqual(followup.world.losses, { swing: 10, "follow-up": 4 });
  assert.equal(followup.world.creatures.b.hp, 20);
  assert.equal(followup.world.creatures.c.hp, 26);
  assert.equal(followup.world.creatures.c.hamstringSpeedReduction, undefined);
  console.log(
    `PASS ${order}: accept, decline, miss, second attack with spent use`,
  );
}

const canceled = strike([recklessAttack, brutalStrike, poisoned], [[16], [4]]);
assert.deepEqual(canceled.questions, [normal, weapon]);
assert.deepEqual(canceled.world.losses, { swing: 4 });
assert.equal(canceled.world.creatures.b.hamstringSpeedReduction, undefined);

const faerieOnly = strike(
  [recklessAttack, brutalStrike, faerieFire],
  [[2, 16], [4]],
  { ...attack, rollFacts: { ...rollFacts, recklessAttackUsed: false } },
);
assert.deepEqual(faerieOnly.questions, [advantage, weapon]);
assert.deepEqual(faerieOnly.world.losses, { swing: 4 });
assert.equal(faerieOnly.world.creatures.b.hamstringSpeedReduction, undefined);

const mixedGrant: Rules = {
  rollSources: () => () => [
    { source: "Synthetic favorable circumstance", mode: "advantage" },
    { source: "Synthetic adverse circumstance", mode: "disadvantage" },
  ],
};
const combined = strike([mixedGrant], [[16], [4]]);
assert.deepEqual(combined.questions, [normal, weapon]);
assert.deepEqual(combined.world.losses, { swing: 4 });

const unavailable: Rules = {
  forgoAdvantage: {
    eligible: () => () => false,
    *choose() {
      return assert.fail("An ineligible choice must be skipped");
    },
  },
};
const offered = strike(
  [unavailable, brutalStrike, recklessAttack],
  [true, [16], [4], [6]],
);
assert.deepEqual(offered.questions, acceptedQuestions);
assert.deepEqual(offered.world.losses, { swing: 10 });

const optionalForfeit: Rules = {
  forgoAdvantage: {
    eligible: () => () => true,
    *choose() {
      assert.equal(yield* yesNo("Synthetic first forfeit?"), false);
      return { kind: "decline" };
    },
  },
};
const secondAccepted = strike(
  [optionalForfeit, brutalStrike, recklessAttack, optionalForfeit],
  [false, true, [16], [4], [6]],
);
assert.deepEqual(secondAccepted.questions, [
  "Synthetic first forfeit?",
  ...acceptedQuestions,
]);
assert.deepEqual(secondAccepted.world.losses, { swing: 10 });
console.log(
  "PASS canceled Reckless Attack, Faerie Fire without Reckless Attack, mixed grants from one rule, and multiple choice providers",
);
