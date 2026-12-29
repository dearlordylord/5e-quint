import assert from "node:assert/strict";
import { read, resolveAttack, roll, run, yesNo } from "../ordered-hit/core";
import type { Attack, DamageInput, Rules, World } from "../ordered-hit/core";
import { proneOnFailedSave, rebukeAfterDamage } from "../ordered-hit/rules";
import { sneakAttack } from "../ordered-hit/sneak-attack";
import { bindFixtureDamage } from "./consequences";
import type { DamageResponse, DamageResult } from "./consequences";

const initial: World = {
  creatures: {
    striker: { hp: 22, maxHp: 22, ac: 15 },
    target: { hp: 22, maxHp: 22, ac: 15, reaction: true, slot: true },
    ally: { hp: 22, maxHp: 22, ac: 15, reaction: true },
  },
  turn: 1,
  losses: {},
};
const swing: Attack = {
  id: "swing",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 0,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
};
const attackParticipants = { source: "striker", target: "target" };
const rebukeParticipants = { source: "target", target: "striker" };
const readiedParticipants = { source: "ally", target: "striker" };
const directQuestions = [
  "swing attack",
  "swing damage weapon",
  "swing Hellish Rebuke?",
  "swing Hellish Rebuke save succeeds",
  "swing Hellish Rebuke damage",
];
const tripQuestions = [
  "swing attack (advantage)",
  "swing Sneak Attack?",
  "swing Trip?",
  "swing damage weapon",
  "swing damage Sneak Attack",
  "swing Trip Dexterity DC 15 fails?",
  "swing readied Ray after failed save?",
  "swing Ray attack",
  "swing Ray damage Ray of Frost",
  "swing Hellish Rebuke?",
  "swing Hellish Rebuke save succeeds",
  "swing Hellish Rebuke damage",
];

function runSwing(trip: boolean) {
  const receipts: DamageResult[] = [];
  const observedHp: number[] = [];
  const observe: DamageResponse = function* (result) {
    const hp = yield* read(({ creatures }) => creatures[result.target].hp);
    observedHp.push(hp);
    receipts.push(result);
  };
  const rebuke = bindFixtureDamage("accepted retaliation", rebukeParticipants, [
    observe,
  ]);
  const attack = bindFixtureDamage("accepted attack", attackParticipants, [
    observe,
    (result) => rebukeAfterDamage(swing.id, result, rebuke.damage),
  ]);
  const readied = bindFixtureDamage(
    "accepted Ready release",
    readiedParticipants,
    [observe],
  );
  const grant = Symbol();
  const tripRule: Rules = {
    damageDieCost: {
      poolGrant: grant,
      count: 1,
      *choose(hit) {
        if (yield* yesNo("swing Trip?")) {
          return () =>
            proneOnFailedSave(hit, "Trip Dexterity DC 15", "ally", readied.hit);
        }
      },
    },
  };
  const program = resolveAttack(
    trip ? { ...swing, rollMode: "advantage" } : swing,
    trip ? [sneakAttack(grant, 3), tripRule] : [],
    () => undefined,
    attack.hit,
  );
  const outcomes = trip
    ? [
        [8, 7],
        true,
        true,
        [4],
        [5, 3],
        true,
        true,
        [16],
        [4],
        true,
        true,
        [4, 6],
      ]
    : [[8], [4], true, true, [10, 10]];
  const questions = trip ? tripQuestions : directQuestions;
  const outcome = run(program, initial, outcomes, (prompt, world, index) => {
    assert.equal(prompt, questions[index]);
    if (prompt === "swing Trip Dexterity DC 15 fails?") {
      assert.equal(world.creatures.target.hp, 10);
      assert.equal(receipts.length, 0);
    }
  });
  return { ...outcome, receipts, observedHp };
}

const direct = runSwing(false);
assert.deepEqual(
  direct.receipts.map(({ hit, ...damage }) => [hit?.attack.id, damage]),
  [
    ["swing", { source: "striker", target: "target", amount: 4, loss: 4 }],
    [undefined, { source: "target", target: "striker", amount: 10, loss: 10 }],
  ],
);
assert.deepEqual(direct.observedHp, [18, 12]);
assert.equal(direct.world.creatures.striker.hp, 12);
assert.equal(direct.world.creatures.target.reaction, false);
assert.equal(direct.world.creatures.target.slot, false);

const trip = runSwing(true);
assert.deepEqual(
  trip.receipts.map(({ hit, loss }) => [hit?.attack.id, loss]),
  [
    ["swing Ray", 4],
    ["swing", 12],
    [undefined, 5],
  ],
);
assert.deepEqual(trip.observedHp, [18, 10, 13]);
assert.deepEqual(trip.world.losses, {
  "accepted attack": 12,
  "accepted Ready release": 4,
  "accepted retaliation": 5,
});
assert.equal(trip.world.creatures.target.prone, true);
assert.equal(trip.world.creatures.ally.reaction, false);
assert.equal(trip.world.creatures.striker.hp, 13);

const spikeReceipts: DamageResult[] = [];
const spikeParticipants = { source: "ally", target: "target" };
const spike = bindFixtureDamage(
  "admitted movement segment",
  spikeParticipants,
  [
    function* (damage) {
      spikeReceipts.push(damage);
    },
  ],
);
function* crossedSpikes() {
  const [a, b] = yield* roll("Spike Growth dice for one 5-foot segment", 2, 4);
  return yield* spike.damage({ ...spikeParticipants, amount: a + b });
}
const spikes = run(
  crossedSpikes(),
  {
    ...initial,
    creatures: {
      ...initial.creatures,
      target: { ...initial.creatures.target, hp: 3 },
    },
  },
  [[2, 2]],
);
const spikeResult = { ...spikeParticipants, amount: 4, loss: 3 };
assert.deepEqual(spikes.result, { kind: "applied", result: spikeResult });
assert.deepEqual(spikeReceipts, [spikeResult]);
assert.equal(spikes.world.creatures.target.hp, 0);

const sparkReceipts: DamageResult[] = [];
const recordSpark: DamageResponse = function* (result) {
  sparkReceipts.push(result);
};
const spark = bindFixtureDamage(
  "accepted synthetic Spark",
  rebukeParticipants,
  [recordSpark],
);
const sparkProposal = (label: string) => ({
  ...rebukeParticipants,
  amount: 4,
  id: label,
  hit: { attack: swing, total: 16 },
});
const first = run(spark.damage(sparkProposal("Spark")), initial, []);
assert.deepEqual(sparkReceipts, [
  { ...rebukeParticipants, amount: 4, loss: 4 },
]);
const loaded: World = JSON.parse(JSON.stringify(first.world));
const restoredSpark = bindFixtureDamage(
  "accepted synthetic Spark",
  rebukeParticipants,
  [recordSpark],
);
const renamed = run(
  restoredSpark.damage(sparkProposal("Renamed Spark")),
  loaded,
  [],
);
assert.equal(renamed.world.creatures.striker.hp, 18);
assert.deepEqual(renamed.result, { kind: "alreadyApplied" });
assert.equal(sparkReceipts.length, 1);

const ray = bindFixtureDamage("accepted separate Ray", rebukeParticipants, [
  recordSpark,
]);
const legalRay = run(
  resolveAttack(
    {
      id: "Ray",
      attacker: "target",
      target: "striker",
      bonus: 0,
      flatDamage: 0,
      baseDamage: { name: "Ray of Frost", dice: { count: 1, sides: 8 } },
    },
    [],
    () => undefined,
    ray.hit,
  ),
  renamed.world,
  [[16], [4]],
);
assert.deepEqual(
  [initial, first.world, renamed.world, legalRay.world].map(
    ({ creatures }) => creatures.striker.hp,
  ),
  [22, 18, 18, 14],
);
assert.equal(sparkReceipts.length, 2);
assert.equal(sparkReceipts[1].hit?.attack.id, "Ray");

const wrongTarget: DamageInput = {
  source: "target",
  target: "ally",
  amount: 4,
};
assert.throws(
  () => run(spark.damage(wrongTarget), initial, []),
  /admitted participants/,
);
assert.throws(
  () => run(spark.damage({ ...rebukeParticipants, amount: -1 }), initial, []),
  /Invalid Hit Point amount/,
);

console.log("Rebuke reached the same observer as weapon damage without a hit.");
console.log(
  "Attack damage → Trip saves and readied Ray → attack damage response.",
);
console.log("Spike Growth returned 4 damage and 3 HP lost, with no hit.");
console.log("Loaded Spark and distinct Ray left HP at 22 → 18 → 18 → 14.");
