import { suppliedAdjacentSight } from "../ordered-hit/fixture-observer-sight";
import assert from "node:assert/strict";
import { EMPTY_CONDITION_STATE } from "@dnd/shared-algebras/conditions-algebra";
import {
  combineD20TestRollMode,
  targetConditionAttackRollModeSources,
} from "../../../../../packages/battle-runtime/src/d20-test-circumstance";
import {
  resolveAttack,
  run,
  type Attack,
  type Rules,
  type World,
} from "../ordered-hit/core";
import { hellishRebuke, holyAura } from "../ordered-hit/rules";

const variant = process.argv[2];
assert(
  variant === "sighted" ||
    variant === "blinded" ||
    variant === "drop-live-source",
  "Choose sighted, blinded or drop-live-source",
);
const failedAuraSave = variant !== "sighted";

const targetConditions: Rules = {
  rollSources:
    ({ target }) =>
    ({ creatures }) => {
      const mode = combineD20TestRollMode(
        targetConditionAttackRollModeSources({
          ...EMPTY_CONDITION_STATE,
          blinded: creatures[target].blinded === true,
        }),
      );
      return mode === "normal" ? [] : [{ source: "Target conditions", mode }];
    },
};
const auraStrike: Attack = {
  id: "aura strike",
  attacker: "fiend",
  target: "caster",
  bonus: 6,
  flatDamage: 3,
  baseDamage: { name: "Shortsword", dice: { count: 1, sides: 6 } },
  rollSources: [{ source: "Holy Aura protection", mode: "disadvantage" }],
};
const swordReply: Attack = {
  id: "sword reply",
  attacker: "sword user",
  target: "fiend",
  bonus: 6,
  flatDamage: 3,
  baseDamage: { name: "Longsword", dice: { count: 1, sides: 8 } },
};
const creature = { hp: 30, maxHp: 30, ac: 15 };
const initial: World = {
  creatures: {
    fiend: { ...creature, reaction: true, slot: true },
    caster: { ...creature, aura: { id: "holy aura", dc: 17 } },
    "sword user": creature,
  },
  turn: 1,
  losses: {},
};

function* attacks() {
  const first = yield* resolveAttack(auraStrike, [holyAura], () => true);
  // The fixture supplies the already released sword response.
  const replyRules = variant === "drop-live-source" ? [] : [targetConditions];
  const second = yield* resolveAttack(swordReply, replyRules, () => true);
  return [first, second];
}

type DialogueStep = readonly [question: string, answer: unknown];
const dialogue: DialogueStep[] = [
  ["aura strike attack (disadvantage)", [9, 17]],
  ["aura strike damage first?", true],
  ["aura strike damage Shortsword", [4]],
  ["aura strike Concentration DC 10 at Advantage fails?", false],
  ["aura strike Holy Aura Constitution DC 17 fails?", failedAuraSave],
  failedAuraSave
    ? ["sword reply attack (advantage)", [9, 17]]
    : ["sword reply attack", [9]],
  ["sword reply damage Longsword", [4]],
];
if (!failedAuraSave) {
  dialogue.push(
    ["sword reply Hellish Rebuke?", true],
    ["sword reply Hellish Rebuke save succeeds", true],
    ["sword reply Hellish Rebuke damage", [5, 5]],
  );
}

const swordDamageSeen: number[] = [];
const observerWithoutSightRequirement: Rules = {
  *damageTaken({ id, hpLoss }) {
    if (id === "sword reply") swordDamageSeen.push(hpLoss);
  },
};

const { world, questions, result } = run(
  attacks(),
  initial,
  dialogue.map(([, answer]) => answer),
  {
    rules: [
      holyAura,
      hellishRebuke("fiend", { "sword user": suppliedAdjacentSight }),
      observerWithoutSightRequirement,
    ],
    observeQuestion(actual, state, index) {
      const expected = dialogue[index]?.[0];
      if (actual !== expected) {
        console.error(
          JSON.stringify({
            variant,
            index,
            expected: expected ?? "completion",
            actual,
            state,
          }),
        );
        assert.equal(actual, expected, "First differing question");
      }
      if (index === 5) {
        assert.equal(state.creatures.fiend.blinded === true, failedAuraSave);
        assert.equal(state.creatures.caster.hp, 23);
      }
    },
  },
);

assert.deepEqual(result, [true, true]);
assert.deepEqual(swordDamageSeen, [7]);
assert.equal(world.creatures.fiend.blinded === true, failedAuraSave);
assert.equal(world.creatures.fiend.hp, 23);
assert.equal(world.creatures.caster.hp, 23);
assert.equal(world.creatures.caster.aura?.id, "holy aura");
assert.equal(world.creatures["sword user"].hp, failedAuraSave ? 30 : 25);
assert.equal(world.creatures.fiend.reaction, failedAuraSave);
assert.equal(world.creatures.fiend.slot, failedAuraSave);
assert.deepEqual(
  world.losses,
  failedAuraSave
    ? { "aura strike": 7, "sword reply": 7 }
    : { "aura strike": 7, "sword reply": 7, "sword reply Hellish Rebuke": 5 },
);
console.log(JSON.stringify({ variant, questions, world, swordDamageSeen }));
