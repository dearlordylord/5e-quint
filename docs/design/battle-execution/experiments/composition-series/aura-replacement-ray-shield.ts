import assert from "node:assert/strict";
import {
  applyDamage,
  endAura,
  read,
  resolveAttack,
  roll,
  run,
  update,
  yesNo,
} from "../ordered-hit/core";
import type { Rules } from "../ordered-hit/core";
import { holyAura, shield } from "../ordered-hit/rules";
import { mechanics, world } from "./scenarios";

// SRD 5.2.1 spells.md:5145: "When a creature moves into or within the area,
// it takes 2d4 Piercing damage for every 5 feet it travels."
// rules-glossary.md:457: "If you take damage, you must succeed on a
// Constitution saving throw to maintain Concentration."
// spells.md:3229: "While in the aura, creatures of your choice have Advantage
// on all saving throws, and other creatures have Disadvantage on attack
// rolls against them."
// rules-glossary.md:746: "If you have Disadvantage on a D20 Test, roll two
// d20s and use the lower roll."
// spells.md:4909: "Reaction, which you take when you are hit by an attack
// roll or targeted by the _Magic Missile_ spell". Shield grants a "+5 bonus
// to AC, including against the triggering attack" (spells.md:4914–4915).
// Installing Aura II is a synthetic premise with no SRD level. It supplies
// a different duration identity with the same properties. The fixture
// assumes one observed movement segment and runs in a synchronous host.

const auraI = { id: "Aura I", dc: 17 };
const auraII = { ...auraI, id: "Aura II" };
const spikePrompt = "Spike Growth damage for one supplied 5-foot segment";
const savePrompt = "spikes Concentration DC 10 at Advantage fails?";
const replacementPrompt = "Install the synthetic replacement aura?";
const initial = world();
const start = {
  ...initial,
  creatures: {
    ...initial.creatures,
    target: { ...initial.creatures.target, aura: auraI, dead: false },
  },
};

const replacement: Rules = {
  *damageTaken({ target }) {
    if (target !== "target") return;
    const activeAura = yield* read(({ creatures }) => creatures[target].aura);
    if (!activeAura && (yield* yesNo(replacementPrompt))) {
      yield* update(target, (creature) => ({ ...creature, aura: auraII }));
    }
  },
};

function* spikesThenRay() {
  const [first, second] = yield* roll(spikePrompt, 2, 4);
  const damage = yield* applyDamage({
    id: "spikes",
    source: "ally",
    target: "target",
    amount: first + second,
  });
  yield* endAura("target", auraI.id);
  const aura = yield* read(({ creatures }) => creatures.target.aura);
  const ray = yield* resolveAttack(
    {
      id: "Ray",
      attacker: "striker",
      target: "target",
      bonus: 8,
      flatDamage: 0,
      baseDamage: { name: "Ray of Frost", dice: { count: 2, sides: 8 } },
      rollSources: aura
        ? [{ source: "Holy Aura", mode: "disadvantage" }]
        : [],
    },
    [shield],
    () => "hit",
  );
  return { damage, ray };
}

const variants = [
  {
    name: "replacement survives stale cleanup",
    questions: [
      spikePrompt,
      savePrompt,
      replacementPrompt,
      "Ray attack (disadvantage)",
    ],
    answers: [[2, 2], true, true, [8, 2]],
    aurasAtQuestions: [auraI, auraI, undefined, auraII],
    finalAura: auraII,
    finalDefense: { ac: 15, reaction: true, slot: true },
  },
  {
    name: "replacement declined, Shield blocks",
    questions: [
      spikePrompt,
      savePrompt,
      replacementPrompt,
      "Ray attack",
      "Ray Shield?",
    ],
    answers: [[2, 2], true, false, [8], true],
    aurasAtQuestions: [auraI, auraI, undefined, undefined, undefined],
    finalAura: undefined,
    finalDefense: { ac: 20, reaction: false, slot: false },
  },
] as const;

for (const variant of variants) {
  const completed = run(spikesThenRay(), start, variant.answers, {
    rules: [holyAura, replacement],
    observeQuestion(prompt, current, index) {
      assert.equal(
        prompt,
        variant.questions[index],
        `${variant.name}, question ${index + 1}`,
      );
      assert.deepEqual(current.losses, index === 0 ? {} : { spikes: 4 });
      assert.deepEqual(current.creatures.target, {
        ...start.creatures.target,
        hp: index === 0 ? 22 : 18,
        aura: variant.aurasAtQuestions[index],
      });
    },
  });
  assert.deepEqual(completed.questions, variant.questions);
  assert.deepEqual(completed.result, {
    damage: {
      id: "spikes",
      source: "ally",
      target: "target",
      amount: 4,
      hpLoss: 4,
    },
    ray: undefined,
  });
  assert.deepEqual(completed.world.losses, { spikes: 4 });
  assert.deepEqual(completed.world.creatures.target, {
    ...start.creatures.target,
    hp: 18,
    aura: variant.finalAura,
    ...variant.finalDefense,
  });
  console.log(
    `PASS ${variant.name}: ${completed.questions.join(" → ")}; HP 18; AC ${variant.finalDefense.ac}; Reaction and slot available: ${variant.finalDefense.reaction}`,
  );
}

const members = [
  "spikeDamage",
  "aura",
  "replacement",
  "attack",
  "shield",
] as const;
const levels = members.map((name) => [name, mechanics[name].level]);
console.log(
  JSON.stringify({
    layer: "shared ordered hit fixture",
    levels,
    distinctSets: 1,
    passingVariants: 2,
    allPassingSets: 1,
    setsWithAnyFailure: 0,
  }),
);
