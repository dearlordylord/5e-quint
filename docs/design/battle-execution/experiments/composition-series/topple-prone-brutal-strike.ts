import assert from "node:assert/strict";
import {
  combineD20TestRollMode,
  proneAttackRollModeSources,
} from "../../../../../packages/battle-runtime/src/d20-test-circumstance";
import { movementFeet } from "../../../../../packages/shared/src/types";
import {
  resolveAttack,
  run,
  type Attack,
  type Rules,
  type World,
} from "../ordered-hit/core";
import { brutalStrike, recklessAttack, topple } from "../ordered-hit/rules";

const suppliedDistance = movementFeet(10);
const proneTarget: Rules = {
  rollSources:
    ({ target }) =>
    ({ creatures }) => {
      if (!creatures[target].prone) return [];
      const mode = combineD20TestRollMode(
        proneAttackRollModeSources(suppliedDistance),
      );
      return mode === "normal" ? [] : [{ source: "Prone target", mode }];
    },
};

const rules = [recklessAttack, brutalStrike, topple("ally"), proneTarget];
const first: Attack = {
  id: "first",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 4,
  baseDamage: { name: "Lance", dice: { count: 1, sides: 10 } },
  // The table supplies attack admission and the outstanding use.
  rollFacts: {
    strengthBased: true,
    ownTurn: true,
    recklessAttackUsed: true,
    brutalStrikeAvailable: true,
  },
};
const second = { ...first, id: "second" };
const creature = { hp: 30, maxHp: 30, ac: 15 };
const initial: World = {
  creatures: {
    striker: creature,
    target: { ...creature, prone: false },
    ally: { ...creature, reaction: false },
  },
  turn: 1,
  losses: {},
};
const forgo = (attack: Attack) =>
  `${attack.id} forgo Advantage for Brutal Strike (Hamstring Blow)?`;

function* attacks() {
  const firstHit = yield* resolveAttack(first, rules, () => true);
  const secondHit = yield* resolveAttack(second, rules, () => true);
  return { firstHit, secondHit };
}

const variants = [
  {
    name: "failed Topple save",
    failedSave: true,
    secondLoss: 8,
    hp: 14,
    hamstringSpeedReduction: undefined,
  },
  {
    name: "successful Topple save",
    failedSave: false,
    secondLoss: 14,
    hp: 8,
    hamstringSpeedReduction: 15,
  },
] as const;

for (const variant of variants) {
  const questions: [string, unknown][] = [
    [forgo(first), false],
    ["first attack (advantage)", [3, 8]],
    ["first damage first?", true],
    ["first damage Lance", [4]],
    ["first Topple?", true],
    ["first Topple Constitution DC 16 fails?", variant.failedSave],
  ];
  const secondStart = questions.length;
  if (!variant.failedSave) questions.push([forgo(second), true]);
  questions.push(
    ["second attack", [8]],
    ["second damage first?", true],
    ["second damage Lance", [4]],
  );
  if (!variant.failedSave) questions.push(["second damage Brutal Strike", [6]]);
  questions.push(["second Topple?", false]);

  const completed = run(
    attacks(),
    initial,
    questions.map(([, answer]) => answer),
    {
      rules,
      observeQuestion(question, { creatures, losses }, index) {
        if (index === secondStart) {
          assert.equal(creatures.target.prone, variant.failedSave);
          assert.equal(creatures.target.hp, 22);
          assert.deepEqual(losses, { first: 8 });
        }
        assert.equal(
          question,
          questions[index]?.[0],
          `${variant.name}, question ${index + 1}`,
        );
      },
    },
  );

  assert.deepEqual(
    completed.questions,
    questions.map(([question]) => question),
  );
  assert.deepEqual(completed.result, { firstHit: true, secondHit: true });
  assert.deepEqual(completed.world.losses, {
    first: 8,
    second: variant.secondLoss,
  });
  const target = completed.world.creatures.target;
  assert.equal(target.hp, variant.hp);
  assert.equal(target.prone, variant.failedSave);
  assert.equal(target.hamstringSpeedReduction, variant.hamstringSpeedReduction);
  console.log(
    JSON.stringify({
      variant: variant.name,
      questions: completed.questions,
      losses: completed.world.losses,
      hp: target.hp,
      prone: target.prone,
      hamstringSpeedReduction: target.hamstringSpeedReduction ?? null,
    }),
  );
}

const mechanics = [
  ["Attack", 1],
  ["Topple imposing Prone", 1],
  ["Reckless Attack", 2],
  ["Extra Attack", 5],
  ["Brutal Strike", 9],
] as const;
const weights = mechanics.map(([, level]) => 100 - (70 * (level - 1)) / 19);
console.log(
  JSON.stringify({
    layer: "shared ordered-hit fixture",
    interactionSets: 1,
    variants: variants.length,
    nestedDepth: 0,
    mechanics,
    weight: Number(
      (
        weights.reduce((sum, weight) => sum + weight, 0) / weights.length
      ).toFixed(2),
    ),
  }),
);
