import assert from "node:assert/strict";
import {
  applyDamage,
  read,
  resolveAttack,
  roll,
  run,
} from "../ordered-hit/core";
import { holyAura, shield } from "../ordered-hit/rules";
import { world } from "./scenarios";

const aura = { id: "Aura I", dc: 17 };
const spikePrompt = "Spike Growth damage for one supplied 5-foot segment";
const savePrompt = "spikes Concentration DC 10 at Advantage fails?";
const initial = world();
const start = {
  ...initial,
  creatures: {
    ...initial.creatures,
    target: { ...initial.creatures.target, aura, dead: false },
  },
};

function* spikeThenRay() {
  const [first, second] = yield* roll(spikePrompt, 2, 4);
  const damage = yield* applyDamage({
    id: "spikes",
    source: "ally",
    target: "target",
    amount: first + second,
  });
  const liveAura = yield* read(({ creatures }) => creatures.target.aura);
  const ray = yield* resolveAttack(
    {
      id: "Ray",
      attacker: "striker",
      target: "target",
      bonus: 8,
      flatDamage: 0,
      baseDamage: { name: "Ray of Frost", dice: { count: 2, sides: 8 } },
      rollSources: liveAura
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
    name: "aura holds",
    questions: [spikePrompt, savePrompt, "Ray attack (disadvantage)"],
    answers: [[2, 2], false, [8, 2]],
    expectedAura: aura,
    expectedDefense: { ac: 15, reaction: true, slot: true },
  },
  {
    name: "aura ends and Shield blocks",
    questions: [spikePrompt, savePrompt, "Ray attack", "Ray Shield?"],
    answers: [[2, 2], true, [8], true],
    expectedAura: undefined,
    expectedDefense: { ac: 20, reaction: false, slot: false },
  },
] as const;

for (const variant of variants) {
  const completed = run(spikeThenRay(), start, variant.answers, {
    rules: [holyAura],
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
        aura: index < 2 ? aura : variant.expectedAura,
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
    aura: variant.expectedAura,
    ...variant.expectedDefense,
  });
  console.log(
    `PASS ${variant.name}: ${completed.questions.join(" → ")}; HP 18; AC ${variant.expectedDefense.ac}; Reaction and slot available: ${variant.expectedDefense.reaction}`,
  );
}

console.log(
  "Shared ordered hit fixture: 1 distinct set, 2 passing variants, 0 sets with failures",
);
