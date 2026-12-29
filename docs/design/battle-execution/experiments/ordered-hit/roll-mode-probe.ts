import assert from "node:assert/strict";

import {
  resolveAttack,
  run,
  type Attack,
  type Rules,
  type World,
} from "./core";

const attack = {
  id: "shot",
  attacker: "a",
  target: "b",
  bonus: 0,
  flatDamage: 0,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
} satisfies Attack;
const creature = { hp: 20, maxHp: 20, ac: 20 };
const world: World = {
  creatures: { a: creature, b: creature },
  turn: 1,
  losses: {},
};

// Facts supplied by the fixture: the target is affected and visible, and the
// attacker is Poisoned. Each circumstance supplies its own grant.
const faerieFire: Rules = {
  rollSources: () => () => [{ source: "Faerie Fire", mode: "advantage" }],
};
const poisoned: Rules = {
  rollSources: () => () => [{ source: "Poisoned", mode: "disadvantage" }],
};

function attempt(rules: readonly Rules[], dice: readonly number[]) {
  let firstQuestion: string | undefined;
  try {
    run(
      resolveAttack(attack, rules, () => assert.fail("Expected a miss")),
      world,
      [dice],
      {
        observeQuestion(question) {
          firstQuestion ??= question;
        },
      },
    );
    return { firstQuestion, answerAccepted: true };
  } catch (error) {
    if (
      !(error instanceof Error) ||
      !error.message.startsWith("Invalid fixture answer: shot attack")
    ) {
      throw error;
    }
    return { firstQuestion, answerAccepted: false, refusal: error.message };
  }
}

const rows = [
  ["Neither", [], [8], "shot attack"],
  ["Faerie Fire", [faerieFire], [8, 9], "shot attack (advantage)"],
  ["Poisoned", [poisoned], [8, 9], "shot attack (disadvantage)"],
  ["Faerie Fire then Poisoned", [faerieFire, poisoned], [8], "shot attack"],
  ["Poisoned then Faerie Fire", [poisoned, faerieFire], [8], "shot attack"],
] as const;

let divergences = 0;
for (const [scene, rules, dice, expectedQuestion] of rows) {
  const observed = attempt(rules, dice);
  const matches =
    observed.firstQuestion === expectedQuestion && observed.answerAccepted;
  console.log(
    JSON.stringify({ scene, dice, expectedQuestion, ...observed, matches }),
  );
  if (!matches) divergences++;
}
assert.equal(
  divergences,
  0,
  "First-question projection must preserve SRD roll mode in both orders",
);
