import assert from "node:assert/strict";
import {
  applyDamage, ask, heal, read, roll, run, update, yesNo,
  type Procedure, type World,
} from "../ordered-hit/core";

const cureDice = "Cure Wounds healing (2d8)";
const lifeTarget = "Who receives the Life Cleric's Cure Wounds?";
const slowFall = "Spend the Monk's Reaction on Slow Fall?";
const fallDice = "Damage from the supplied 60-foot fall (6d6)";
const abilityModifier = 2;
const levelOneSlotBonus = 3;

function play<A>(
  body: Procedure<A>,
  initial: World,
  script: readonly (readonly [string, unknown])[],
  observe: (world: World, index: number) => void,
) {
  const result = run(body, initial, script.map(([, answer]) => answer), {
    observeQuestion(prompt, world, index) {
      assert.equal(prompt, script[index]?.[0], `question ${index + 1}`);
      observe(world, index);
    },
  });
  assert.deepEqual(result.questions, script.map(([prompt]) => prompt));
  return result;
}

function* cureWounds(caster: string, target: string, additionalHealing = 0) {
  assert.equal(yield* read(({ creatures }) => creatures[caster].slot), true);
  yield* update(caster, (effects) => ({ ...effects, slot: false }));
  const [first, second] = yield* roll(cureDice, 2, 8);
  return yield* heal(target, first + second + abilityModifier + additionalHealing);
}

function* lifeClericCure() {
  const target = yield* ask(
    lifeTarget,
    (answer): answer is "cleric" | "ally" =>
      answer === "cleric" || answer === "ally",
  );
  const restored = yield* cureWounds("cleric", target, levelOneSlotBonus);
  const blessedHealing = target === "ally" && restored > 0
    ? yield* heal("cleric", levelOneSlotBonus)
    : 0;
  return { restored, blessedHealing };
}

const lifeWorld: World = {
  creatures: {
    cleric: { hp: 5, maxHp: 24, ac: 15, slot: true },
    ally: { hp: 6, maxHp: 24, ac: 15 },
  },
  turn: 1,
  losses: {},
};

function playLifeCure(allyTarget: boolean) {
  const result = play(
    lifeClericCure(),
    lifeWorld,
    [[lifeTarget, allyTarget ? "ally" : "cleric"], [cureDice, [3, 2]]],
    ({ creatures }, index) => {
      assert.equal(creatures.cleric.slot, index === 0);
      assert.equal(creatures.cleric.hp, 5);
      assert.equal(creatures.ally.hp, 6);
    },
  );
  assert.equal(result.result.restored, 10, "Disciple of Life healing");
  assert.equal(result.result.blessedHealing, allyTarget ? 3 : 0, "Blessed Healer");
  assert.equal(result.world.creatures.cleric.hp, allyTarget ? 8 : 15);
  assert.equal(result.world.creatures.ally.hp, allyTarget ? 16 : 6);
  assert.equal(result.world.creatures.cleric.slot, false);
  assert.deepEqual(result.world.losses, {});
  console.log(JSON.stringify({
    set: "Cure Wounds + Disciple of Life + Blessed Healer",
    target: allyTarget ? "ally" : "cleric",
    questions: result.questions,
    healing: result.result,
    creatures: result.world.creatures,
  }));
}

const fallWorld: World = {
  creatures: {
    monk: { hp: 12, maxHp: 12, ac: 15, reaction: true },
    cleric: { hp: 12, maxHp: 12, ac: 15, slot: true },
  },
  turn: 1,
  losses: {},
};
const fall = { id: "fall", source: "fall", target: "monk" };

function* slowFallReduction() {
  const hasReaction = yield* read(({ creatures }) => creatures.monk.reaction);
  if (!hasReaction || !(yield* yesNo(slowFall))) return 0;
  yield* update("monk", (effects) => ({ ...effects, reaction: false }));
  const monkLevel = 4;
  return 5 * monkLevel;
}

function* fallThenCure(expectedFallDamage: number) {
  const reduction = yield* slowFallReduction();
  const dice = yield* roll(fallDice, 6, 6);
  const amount = Math.max(0, dice.reduce((sum, die) => sum + die, 0) - reduction);
  const damage = yield* applyDamage({ ...fall, amount });
  assert.equal(damage.amount, expectedFallDamage, "fall damage before Cure Wounds");
  if (yield* read(({ creatures }) => creatures.monk.dead)) {
    return { damage, restored: 0 };
  }
  if (damage.amount > 0) {
    yield* update("monk", (effects) => ({ ...effects, prone: true }));
  }
  const restored = yield* cureWounds("cleric", "monk");
  return { damage, restored };
}

function playFall(accept: boolean) {
  const questions: (readonly [string, unknown])[] = [
    [slowFall, accept],
    [fallDice, [5, 5, 5, 5, 5, 5]],
  ];
  if (accept) questions.push([cureDice, [3, 2]]);
  const result = play(fallThenCure(accept ? 10 : 30), fallWorld, questions, ({ creatures }, index) => {
    const { monk, cleric } = creatures;
    assert.equal(monk.reaction, index === 0 || !accept);
    assert.equal(monk.hp, index < 2 ? 12 : 2);
    assert.equal(cleric.slot, index < 2);
    if (index === 2) assert.equal(monk.prone, true);
  });
  assert.deepEqual(result.result, {
    damage: { ...fall, amount: accept ? 10 : 30, hpLoss: accept ? 10 : 12 },
    restored: accept ? 7 : 0,
  }, "Slow Fall damage and later healing");
  assert.deepEqual(result.world.losses, { fall: accept ? 10 : 12 });
  const { monk, cleric } = result.world.creatures;
  assert.equal(monk.hp, accept ? 9 : 0);
  assert.equal(monk.dead, !accept);
  if (accept) assert.equal(monk.prone, true);
  assert.equal(monk.reaction, !accept);
  assert.equal(cleric.slot, !accept);
  console.log(JSON.stringify({
    set: "Falling + Slow Fall + Cure Wounds",
    accepted: accept,
    questions: result.questions,
    result: result.result,
    creatures: result.world.creatures,
  }));
}

const enabledSet = process.argv[2];
if (enabledSet !== "slow-fall") {
  for (const decision of [true, false]) playLifeCure(decision);
}
if (enabledSet !== "life") {
  for (const decision of [true, false]) playFall(decision);
}

const sets = [
  { mechanics: [["Cure Wounds", 1], ["Disciple of Life", 3], ["Blessed Healer", 6]], depth: 0 },
  { mechanics: [["Falling", 1], ["Slow Fall", 4], ["Cure Wounds", 1]], depth: 1 },
] as const;
if (enabledSet === undefined) {
  console.log(JSON.stringify(sets.map(({ mechanics, depth }) => ({
    layer: "fixture primitives",
    mechanics,
    variants: 2,
    sharedNestedDepth: 0,
    fixtureNestedQuestionDepth: depth,
    weight: Number((mechanics.reduce((sum, [, level]) => sum + 100 - 70 * (level - 1) / 19, 0) / mechanics.length).toFixed(2)),
  }))));
}
