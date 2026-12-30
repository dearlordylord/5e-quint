import { suppliedAdjacentSight } from "../ordered-hit/fixture-observer-sight";
import assert from "node:assert/strict";
import { parseArgs } from "node:util";
import {
  applyDamage,
  endAura,
  heal,
  read,
  resolveAttack,
  roll,
  run,
  update,
  yesNo,
} from "../ordered-hit/core";
import type {
  Attack,
  DamageResult,
  Procedure,
  Rules,
  World,
} from "../ordered-hit/core";
import { firesBurn } from "../ordered-hit/fires-burn";
import { hellishRebuke, holyAura, shield } from "../ordered-hit/rules";
import { world } from "./scenarios";

type Question = readonly [
  prompt: string,
  answer: unknown,
  check?: (world: World) => void,
];

function play<A>(
  procedure: Procedure<A>,
  initial: World,
  questions: readonly Question[],
  rules: readonly Rules[] = [],
) {
  return run(
    procedure,
    initial,
    questions.map(([, answer]) => answer),
    {
      rules,
      observeQuestion(prompt, current, index) {
        const expected = questions[index];
        assert.equal(prompt, expected?.[0], `question ${index + 1}`);
        expected[2]?.(current);
      },
    },
  );
}

function* cureWounds(prompt: string) {
  const [first, second] = yield* roll(prompt, 2, 8);
  return yield* heal("target", first + second + 2);
}

const shortbowAttack: Attack = {
  id: "swing",
  attacker: "striker",
  target: "target",
  bonus: 7,
  flatDamage: 3,
  baseDamage: { name: "shortbow", dice: { count: 1, sides: 6 } },
};

function falling(cureFirst: boolean) {
  const initial = world();
  const start = {
    ...initial,
    creatures: {
      ...initial.creatures,
      target: { ...initial.creatures.target, hp: 6, maxHp: 12 },
    },
  };
  const earlierCure = "Cure Wounds before the fall";
  const fallRoll = "Damage from a supplied 60-foot fall";
  const occurrence = { id: "fall", source: "fall", target: "target" };
  const questions: Question[] = [];
  if (cureFirst) questions.push([earlierCure, [3, 2]]);
  questions.push([
    fallRoll,
    [3, 3, 3, 3, 3, 3],
    ({ creatures }) => assert.equal(creatures.target.hp, cureFirst ? 12 : 6),
  ]);

  function* procedure() {
    const priorGain = cureFirst ? yield* cureWounds(earlierCure) : 0;
    const dice = yield* roll(fallRoll, 6, 6);
    const amount = dice.reduce((sum, die) => sum + die, 0);
    const damage = yield* applyDamage({ ...occurrence, amount });
    const afterFall = yield* read(({ creatures }) => ({
      hp: creatures.target.hp,
      dead: creatures.target.dead,
    }));
    // Check the HP primitive with a supplied healing amount, including death.
    const laterGain = yield* heal("target", 7);
    return { priorGain, damage, afterFall, laterGain };
  }

  const completed = play(procedure(), start, questions);
  assert.deepEqual(completed.result, {
    priorGain: cureFirst ? 6 : 0,
    damage: { ...occurrence, amount: 18, hpLoss: cureFirst ? 12 : 6 },
    afterFall: { hp: 0, dead: !cureFirst },
    laterGain: cureFirst ? 7 : 0,
  });
  assert.equal(completed.world.creatures.target.hp, cureFirst ? 7 : 0);
  assert.deepEqual(completed.world.losses, { fall: cureFirst ? 12 : 6 });
}

function healingAndRebuke(choice: "no prior cure" | "decline" | "accept") {
  const cureFirst = choice !== "no prior cure";
  const accepts = choice === "accept";
  const initial = world();
  const start = {
    ...initial,
    creatures: {
      ...initial.creatures,
      striker: { ...initial.creatures.striker, hp: 12, maxHp: 12 },
      target: { ...initial.creatures.target, hp: 4, maxHp: 12 },
    },
  };
  const earlierCure = "Cure Wounds before the hit";
  const laterCure = "Cure Wounds after the attack returns";
  const seen: unknown[] = [];
  const recordDamage: Rules = {
    *damageTaken({ source, target, amount, hpLoss, hit }) {
      seen.push({ source, target, amount, hpLoss, hit: hit?.attack.id });
    },
  };
  const parentDamage = {
    source: "striker",
    target: "target",
    amount: 4,
    hpLoss: 4,
    hit: "swing",
  };
  const rebukeDamage = {
    source: "target",
    target: "striker",
    amount: 5,
    hpLoss: 5,
    hit: undefined,
  };
  const expectedDamage = accepts
    ? [parentDamage, rebukeDamage]
    : [parentDamage];
  const questions: Question[] = [];
  if (cureFirst) questions.push([earlierCure, [3, 2]]);
  questions.push(["swing attack", [9]], ["swing damage shortbow", [1]]);
  if (cureFirst) {
    questions.push([
      "swing Hellish Rebuke?",
      accepts,
      ({ creatures }) => {
        assert.equal(creatures.target.hp, 7);
        assert.equal(creatures.target.reaction, true);
        assert.equal(creatures.target.slot, true);
        assert.deepEqual(seen, [parentDamage]);
      },
    ]);
  }
  if (accepts) {
    questions.push(
      [
        "swing Hellish Rebuke save succeeds",
        true,
        ({ creatures }) => {
          assert.equal(creatures.target.reaction, false);
          assert.equal(creatures.target.slot, false);
          assert.equal(creatures.striker.hp, 12);
        },
      ],
      ["swing Hellish Rebuke damage", [4, 7]],
    );
  }
  questions.push([
    laterCure,
    [3, 2],
    ({ creatures }) => {
      assert.deepEqual(seen, expectedDamage);
      assert.equal(creatures.target.hp, cureFirst ? 7 : 0);
      assert.equal(creatures.striker.hp, accepts ? 7 : 12);
      assert.equal(creatures.target.reaction, !accepts);
      assert.equal(creatures.target.slot, !accepts);
    },
  ]);

  function* procedure() {
    if (cureFirst) yield* cureWounds(earlierCure);
    yield* resolveAttack(shortbowAttack, [], () => undefined);
    return yield* cureWounds(laterCure);
  }

  const completed = play(procedure(), start, questions, [
    recordDamage,
    hellishRebuke("target", { striker: suppliedAdjacentSight }),
  ]);
  assert.equal(completed.result, cureFirst ? 5 : 7);
  assert.equal(completed.world.creatures.target.hp, cureFirst ? 12 : 7);
  assert.deepEqual(
    completed.world.losses,
    accepts ? { swing: 4, "swing Hellish Rebuke": 5 } : { swing: 4 },
  );
}

function shieldAndExtraAttack(secondHits: boolean) {
  const initial = world();
  const start = {
    ...initial,
    creatures: {
      ...initial.creatures,
      striker: { ...initial.creatures.striker, fireBurnUses: 1 },
    },
  };
  const rules = [shield, firesBurn(Symbol("Fire's Burn"))];
  const questions: Question[] = [
    ["first attack", [8]],
    ["first Shield?", true],
    [
      "second attack",
      [secondHits ? 13 : 11],
      ({ creatures, losses }) => {
        assert.equal(creatures.target.ac, 20);
        assert.equal(creatures.target.reaction, false);
        assert.equal(creatures.target.slot, false);
        assert.equal(creatures.striker.fireBurnUses, 1);
        assert.deepEqual(losses, {});
      },
    ],
  ];
  if (secondHits) {
    questions.push(
      ["second Fire's Burn?", true],
      ["second damage shortbow", [1]],
      ["second damage Fire's Burn", [7]],
    );
  }

  function* procedure() {
    // The admitted Attack action supplies the two weapon attacks on one turn.
    const first = yield* resolveAttack(
      { ...shortbowAttack, id: "first", bonus: 8 },
      rules,
      () => true,
    );
    const second = yield* resolveAttack(
      { ...shortbowAttack, id: "second", bonus: 8 },
      rules,
      () => true,
    );
    return [first, second];
  }

  const completed = play(procedure(), start, questions);
  assert.deepEqual(completed.result, [
    undefined,
    secondHits ? true : undefined,
  ]);
  assert.equal(completed.world.creatures.target.hp, secondHits ? 11 : 22);
  assert.equal(
    completed.world.creatures.striker.fireBurnUses,
    secondHits ? 0 : 1,
  );
  assert.deepEqual(completed.world.losses, secondHits ? { second: 11 } : {});
}

function auraAfterSpikes(replace: boolean) {
  const initial = world();
  const oldAura = { id: "Aura I", dc: 17 };
  const newAura = { id: "Aura II", dc: 17 };
  const start = {
    ...initial,
    creatures: {
      ...initial.creatures,
      target: { ...initial.creatures.target, aura: oldAura },
    },
  };
  const occurrence = { id: "spikes", source: "ally", target: "target" };
  const spikesRoll = "Spike Growth damage for one supplied 5-foot segment";
  const offerReplacement = "Install the synthetic replacement aura?";
  const replacement: Rules = {
    *damageTaken({ target }) {
      if (target !== "target") return;
      const present = yield* read(({ creatures }) => creatures[target].aura);
      if (!present && (yield* yesNo(offerReplacement))) {
        yield* update(target, (creature) => ({ ...creature, aura: newAura }));
      }
    },
  };
  const questions: Question[] = [
    [spikesRoll, [2, 2]],
    [
      "spikes Concentration DC 10 at Advantage fails?",
      true,
      ({ creatures, losses }) => {
        assert.equal(creatures.target.hp, 18);
        assert.deepEqual(creatures.target.aura, oldAura);
        assert.deepEqual(losses, { spikes: 4 });
      },
    ],
    [
      offerReplacement,
      replace,
      ({ creatures }) => assert.equal(creatures.target.aura, undefined),
    ],
  ];

  function* procedure() {
    const [first, second] = yield* roll(spikesRoll, 2, 4);
    const damage: DamageResult = yield* applyDamage({
      ...occurrence,
      amount: first + second,
    });
    const auraAtReturn = yield* read(({ creatures }) => creatures.target.aura);
    yield* endAura("target", oldAura.id);
    return { damage, auraAtReturn };
  }

  const expectedAura = replace ? newAura : undefined;
  const completed = play(procedure(), start, questions, [
    holyAura,
    replacement,
  ]);
  assert.deepEqual(completed.result, {
    damage: { ...occurrence, amount: 4, hpLoss: 4 },
    auraAtReturn: expectedAura,
  });
  assert.deepEqual(
    completed.world.creatures.target.aura,
    expectedAura,
    "stale cleanup of Aura I must preserve Aura II",
  );
  assert.deepEqual(completed.world.losses, { spikes: 4 });
}

type Variant = readonly [name: string, execute: () => void];
type MechanicSet = Readonly<{
  layer: "fixture primitives" | "shared ordered hit";
  mechanics: readonly (readonly [name: string, level: number | null])[];
  variants: readonly Variant[];
}>;

const sets: readonly MechanicSet[] = [
  {
    layer: "fixture primitives",
    mechanics: [
      ["heal", 1],
      ["falling", 1],
      ["massiveDamage", 1],
    ],
    variants: [
      ["fall-dies", () => falling(false)],
      ["fall-survives", () => falling(true)],
    ],
  },
  {
    layer: "shared ordered hit",
    mechanics: [
      ["heal", 1],
      ["attack", 1],
      ["rebuke", 1],
    ],
    variants: [
      ["cure-after-no-rebuke-offer", () => healingAndRebuke("no prior cure")],
      ["cure-before-decline-rebuke", () => healingAndRebuke("decline")],
      ["cure-before-accept-rebuke", () => healingAndRebuke("accept")],
    ],
  },
  {
    layer: "shared ordered hit",
    mechanics: [
      ["attack", 1],
      ["sameTurnAttacks", 1],
      ["shield", 1],
      ["burn", 1],
    ],
    variants: [
      ["shield-blocks-both", () => shieldAndExtraAttack(false)],
      ["second-attack-beats-shield", () => shieldAndExtraAttack(true)],
    ],
  },
  {
    layer: "fixture primitives",
    mechanics: [
      ["spikeDamage", 3],
      ["aura", 15],
      ["replacement", null],
    ],
    variants: [
      ["aura-ends", () => auraAfterSpikes(false)],
      ["aura-replacement", () => auraAfterSpikes(true)],
    ],
  },
];

const { values } = parseArgs({
  options: {
    only: { type: "string" },
    runs: { type: "string", default: "0" },
    seed: { type: "string", default: "1349" },
  },
});
const runs = Number(values.runs);
let seed = Number(values.seed);
assert(
  Number.isSafeInteger(runs) && runs >= 0,
  "Runs must be a nonnegative integer",
);
assert(
  Number.isSafeInteger(seed) && seed >= 0 && seed <= 0xffffffff,
  "Seed must be an unsigned 32-bit integer",
);

const weighted = sets.map((set) => {
  const weights = set.mechanics.flatMap(([, level]) =>
    level === null ? [] : [100 - (70 * (level - 1)) / 19],
  );
  return {
    set,
    weight: weights.reduce((sum, weight) => sum + weight) / weights.length,
  };
});
const deck = weighted.flatMap(({ set }) =>
  set.variants
    .filter(([name]) => !values.only || name === values.only)
    .map((variant) => ({ set, variant })),
);
assert(deck.length > 0, `No variant named ${values.only}`);
assert(!values.only || runs === 0, "Use --only for an explicit variant");

function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 2 ** 32;
}

const totalWeight = weighted.reduce((sum, { weight }) => sum + weight, 0);
for (let index = 0; index < runs; index++) {
  let ticket = random() * totalWeight;
  const selected = weighted.find(({ weight }) => (ticket -= weight) < 0);
  assert(selected);
  const { set } = selected;
  deck.push({
    set,
    variant: set.variants[Math.floor(random() * set.variants.length)],
  });
}

const counts = new Map<MechanicSet, number>();
for (const {
  set,
  variant: [name, execute],
} of deck) {
  try {
    execute();
  } catch (error) {
    throw new Error(`Variant ${name} diverged`, { cause: error });
  }
  counts.set(set, (counts.get(set) ?? 0) + 1);
}
console.log(
  JSON.stringify(
    {
      seed: Number(values.seed),
      scheduledRepeats: runs,
      variants: new Set(deck.map(({ variant: [name] }) => name)).size,
      trials: deck.length,
      allExecutedVariantsPassedSets: counts.size,
      sets: weighted
        .filter(({ set }) => counts.has(set))
        .map(({ set, weight }) => ({
          layer: set.layer,
          configured: set.mechanics
            .map(([name]) => name)
            .toSorted()
            .join("+"),
          weight: Number(weight.toFixed(2)),
          trials: counts.get(set),
        })),
    },
    null,
    2,
  ),
);
