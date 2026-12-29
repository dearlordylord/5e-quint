import assert from "node:assert/strict";
import {
  applyDamage,
  changeCreature,
  endAura,
  read,
  resolveAttack,
  run,
  update,
  yesNo,
} from "./core";
import type { Attack, Creature, DamageOccurrence, World } from "./core";
import {
  brutalStrike,
  chooseOrbType,
  echoDie,
  hellishRebuke,
  holyAura,
  shield,
  sneakAttackWithTrip,
  topple,
} from "./rules";

function world(target: Creature): World {
  return {
    creatures: {
      striker: { hp: 25, maxHp: 25, ac: 15 },
      target,
      ally: { hp: 25, maxHp: 25, ac: 15, reaction: true },
    },
    turn: 1,
    losses: {},
  };
}

const maul: Attack = {
  id: "maul",
  attacker: "striker",
  target: "target",
  bonus: 8,
  flatDamage: 4,
  baseDamage: { name: "weapon", dice: { count: 2, sides: 6 } },
};
const wizard = { hp: 22, maxHp: 22, ac: 15, reaction: true, slot: true };
const barRules = [brutalStrike, shield, topple("ally")];
const collect = (_hit: unknown, sources: unknown) => sources;
const barbarian = (rules = barRules) => resolveAttack(maul, rules, collect);

const blocked = run(barbarian(), world(wizard), [true, [8], true]);
assert.deepEqual(blocked.questions, [
  "maul forgo Advantage for Brutal Strike (Hamstring Blow)?",
  "maul attack",
  "maul Shield?",
]);
assert.deepEqual(blocked.world.creatures.target, {
  ...wizard,
  ac: 20,
  reaction: false,
  slot: false,
});
assert.deepEqual(blocked.world.losses, {});

const reactionRules = [...barRules, hellishRebuke];
const toppleFirst = run(barbarian(reactionRules), world(wizard), [
  true,
  [8],
  false,
  false,
  true,
  true,
  true,
  [3],
  [3, 4],
  [6],
  true,
  true,
  [4, 6],
]);
assert.deepEqual(toppleFirst.questions.slice(3), [
  "maul damage first?",
  "maul Topple?",
  "maul Topple Constitution DC 16 fails?",
  "maul readied Ray after failed save?",
  "maul Ray attack",
  "maul damage weapon",
  "maul damage Brutal Strike",
  "maul Hellish Rebuke?",
  "maul Hellish Rebuke save succeeds",
  "maul Hellish Rebuke damage",
]);
assert.deepEqual(toppleFirst.world.losses, { maul: 17, "maul Hellish Rebuke": 5 });
assert.equal(toppleFirst.world.creatures.ally.reaction, false);
assert.equal(toppleFirst.world.creatures.target.reaction, false);
assert.equal(toppleFirst.world.creatures.target.slot, false);
assert.equal(toppleFirst.world.creatures.striker.hp, 20);
assert.equal(toppleFirst.world.creatures.target.prone, true);
assert.equal(toppleFirst.world.creatures.target.hamstringSpeedReduction, 15);
assert.deepEqual(toppleFirst.result, [
  { name: "weapon", dice: [3, 4] },
  { name: "Brutal Strike", dice: [6] },
]);

const damageFirst = run(barbarian(reactionRules), world(wizard), [
  true,
  [8],
  false,
  true,
  [3, 4],
  [6],
  true,
  true,
  [4, 6],
  true,
  true,
  true,
  [3],
]);
assert.deepEqual(damageFirst.questions.slice(3), [
  "maul damage first?",
  "maul damage weapon",
  "maul damage Brutal Strike",
  "maul Hellish Rebuke?",
  "maul Hellish Rebuke save succeeds",
  "maul Hellish Rebuke damage",
  "maul Topple?",
  "maul Topple Constitution DC 16 fails?",
  "maul readied Ray after failed save?",
  "maul Ray attack",
]);
assert.deepEqual(damageFirst.world.losses, { maul: 17, "maul Hellish Rebuke": 5 });
assert.equal(damageFirst.world.creatures.ally.reaction, false);
assert.equal(damageFirst.world.creatures.target.slot, false);
assert.equal(damageFirst.world.creatures.striker.hp, 20);
assert.equal(damageFirst.world.creatures.target.reaction, false);
assert.equal(damageFirst.world.creatures.target.hp, 5);

const lowHpStriker = changeCreature(world(wizard), "striker", {
  hp: 2,
  maxHp: 8,
  ac: 15,
});
const retaliationRules = [topple("ally"), hellishRebuke];
const lethalRebuke = run(barbarian(retaliationRules), lowHpStriker, [
  [8],
  true,
  [3, 4],
  true,
  true,
  [10, 10],
]);
assert.deepEqual(lethalRebuke.questions, [
  "maul attack",
  "maul damage first?",
  "maul damage weapon",
  "maul Hellish Rebuke?",
  "maul Hellish Rebuke save succeeds",
  "maul Hellish Rebuke damage",
]);
assert.equal(lethalRebuke.world.creatures.striker.hp, 0);
assert.equal(lethalRebuke.world.creatures.striker.dead, true);
assert.equal(lethalRebuke.world.creatures.target.reaction, false);
assert.equal(lethalRebuke.world.creatures.target.slot, false);
assert.deepEqual(lethalRebuke.world.losses, {
  maul: 11,
  "maul Hellish Rebuke": 2,
});

const survivedRebuke = run(barbarian(retaliationRules), lowHpStriker, [
  [8],
  true,
  [3, 4],
  true,
  true,
  [1, 2],
  true,
  true,
  false,
]);
assert.deepEqual(survivedRebuke.questions, [
  ...lethalRebuke.questions,
  "maul Topple?",
  "maul Topple Constitution DC 16 fails?",
  "maul readied Ray after failed save?",
]);
assert.equal(survivedRebuke.world.creatures.striker.hp, 1);
assert.equal(survivedRebuke.world.creatures.striker.dead, false);
assert.equal(survivedRebuke.world.creatures.target.prone, true);
assert.equal(survivedRebuke.world.creatures.target.reaction, false);
assert.equal(survivedRebuke.world.creatures.target.slot, false);
assert.deepEqual(survivedRebuke.world.losses, {
  maul: 11,
  "maul Hellish Rebuke": 1,
});

const dead = run(barbarian(), world({ ...wizard, hp: 5, maxHp: 12 }), [
  true,
  [8],
  false,
  true,
  [3, 4],
  [6],
]);
const dying = run(barbarian(), world({ ...wizard, hp: 5 }), [
  true,
  [8],
  false,
  true,
  [3, 4],
  [6],
  true,
  true,
  false,
]);
assert.equal(dead.world.creatures.target.dead, true);
assert.equal(dying.world.creatures.target.hp, 0);
assert.equal(dying.world.creatures.target.dead, false);
assert.equal(dying.world.creatures.target.prone, true);

const shot: Attack = {
  ...maul,
  id: "shot",
  bonus: 7,
  baseDamage: { name: "weapon", dice: { count: 1, sides: 6 } },
  rollMode: "advantage",
};
const rogueRules = [shield, sneakAttackWithTrip("ally"), hellishRebuke];
const guard = { hp: 30, maxHp: 30, ac: 15, reaction: true, slot: true };
const shotBlocked = run(
  resolveAttack(shot, rogueRules, collect),
  world(guard),
  [[9, 2], true],
);
assert.equal(shotBlocked.result, undefined);
assert.deepEqual(shotBlocked.world.losses, {});
const declined = run(resolveAttack(shot, rogueRules, collect), world(guard), [
  [9, 2],
  false,
  false,
  [4],
  false,
]);
assert.deepEqual(declined.world.losses, { shot: 8 });
assert.equal(declined.world.sneakUsed, undefined);
const tripped = run(resolveAttack(shot, rogueRules, collect), world(guard), [
  [9, 2],
  false,
  true,
  true,
  [4],
  [5, 3],
  true,
  true,
  [3],
  true,
  true,
  [4, 6],
]);
assert.deepEqual(tripped.questions, [
  "shot attack (advantage)",
  "shot Shield?",
  "shot Sneak Attack?",
  "shot Trip?",
  "shot damage weapon",
  "shot damage Sneak Attack",
  "shot Trip Dexterity DC 15 fails?",
  "shot readied Ray after failed save?",
  "shot Ray attack",
  "shot Hellish Rebuke?",
  "shot Hellish Rebuke save succeeds",
  "shot Hellish Rebuke damage",
]);
assert.deepEqual(tripped.world.losses, { shot: 16, "shot Hellish Rebuke": 5 });
assert.equal(tripped.world.creatures.target.hp, 14);
assert.equal(tripped.world.creatures.target.prone, true);
assert.equal(tripped.world.creatures.striker.hp, 20);
assert.equal(tripped.world.creatures.ally.reaction, false);
assert.equal(tripped.world.creatures.target.reaction, false);
assert.equal(tripped.world.creatures.target.slot, false);
const secondShot = { ...shot, id: "second shot" };
const sameTurn = run(
  resolveAttack(secondShot, rogueRules, collect),
  tripped.world,
  [[9, 2], [4]],
);
assert.deepEqual(sameTurn.result, [{ name: "weapon", dice: [4] }]);
const nextTurn = run(
  resolveAttack(secondShot, rogueRules, collect),
  { ...tripped.world, turn: 2 },
  [[9, 2], true, false, [4], [5, 3, 1]],
);
assert.deepEqual(nextTurn.result, [
  { name: "weapon", dice: [4] },
  { name: "Sneak Attack", dice: [5, 3, 1] },
]);

const afterDecline = run(
  resolveAttack(secondShot, rogueRules, collect),
  declined.world,
  [[9, 2], false, true, false, [4], [5, 3, 1], false],
);
assert.deepEqual(afterDecline.world.losses, { shot: 8, "second shot": 17 });
assert.equal(afterDecline.world.sneakUsed, 1);

const fiend: Attack = { ...maul, id: "fiend", rollMode: "disadvantage" };
const protectedCleric = world({
  hp: 40,
  maxHp: 40,
  ac: 15,
  aura: { id: "E1", dc: 17 },
});
const aura = run(resolveAttack(fiend, [holyAura], collect), protectedCleric, [
  [10, 8],
  true,
  [4, 4],
  true,
  true,
]);
assert.deepEqual(aura.questions, [
  "fiend attack (disadvantage)",
  "fiend damage first?",
  "fiend damage weapon",
  "fiend Concentration DC 10 at Advantage fails?",
  "fiend Holy Aura Constitution DC 17 fails?",
]);
assert.equal(aura.world.creatures.target.aura, undefined);
assert.equal(aura.world.creatures.target.hp, 28);
assert.equal(aura.world.creatures.striker.blinded, true);

const damage: DamageOccurrence = {
  id: maul.id,
  source: maul.attacker,
  target: maul.target,
  amount: 8,
};
assert.throws(
  () => run(applyDamage(damage), toppleFirst.world, []),
  /Repeated damage/,
);
assert.throws(
  () =>
    run(
      applyDamage({
        id: "maul Hellish Rebuke",
        source: "target",
        target: "striker",
        amount: 10,
      }),
      lethalRebuke.world,
      [],
    ),
  /Repeated damage: maul Hellish Rebuke/,
);

function* staleAC() {
  const snapshot = yield* read(({ creatures }) => creatures.target);
  yield* shield.defend!(maul);
  return 16 >= snapshot.ac;
}
const stale = run(staleAC(), world(wizard), [true]);
assert.equal(stale.world.creatures.target.ac, 20);
assert.equal(stale.result, true);

function* oldHp(keepSnapshot: boolean) {
  const hp = yield* read(({ creatures }) => creatures.target.hp);
  yield* applyDamage(damage);
  yield* update("target", (current) => ({
    ...current,
    hp: Math.min(current.maxHp, (keepSnapshot ? hp : current.hp) + 4),
  }));
}
assert.equal(
  run(oldHp(false), world(wizard), []).world.creatures.target.hp,
  18,
);
assert.equal(run(oldHp(true), world(wizard), []).world.creatures.target.hp, 22);

function* replacement() {
  const occurrence = yield* read(({ creatures }) => creatures.target.aura!.id);
  yield* update("target", (current) => ({
    ...current,
    aura: { id: "E2", dc: 17 },
  }));
  yield* endAura("target", occurrence);
}
assert.equal(
  run(replacement(), protectedCleric, []).world.creatures.target.aura?.id,
  "E2",
);
assert.equal(
  run(endAura("target", "E1"), protectedCleric, []).world.creatures.target.aura,
  undefined,
);

function* orb() {
  const type = yield* chooseOrbType();
  const orbAttack: Attack = {
    ...maul,
    id: "orb",
    flatDamage: 0,
    baseDamage: { name: "Orb", dice: { count: 3, sides: 8 } },
  };
  // The first pool is the original base damage. The independent extension
  // supplies a second pool with the same die size.
  const dice = yield* resolveAttack(
    orbAttack,
    [echoDie],
    (_hit, [base]) => base.dice,
  );
  if (!dice || new Set(dice).size === dice.length) return;
  if (!(yield* yesNo("Orb leap to ally?"))) return;
  return yield* resolveAttack(
    { ...orbAttack, id: "orb leap", target: "ally" },
    [],
    (_hit, [base]) => ({ type, dice: base.dice }),
  );
}
const echoDoubles = run(orb(), world(wizard), ["fire", [8], [1, 2, 3], [4, 4]]);
const orbDoubles = run(orb(), world(wizard), [
  "cold",
  [8],
  [2, 2, 3],
  [4, 5],
  true,
  [9],
  [3, 2, 1],
]);
assert.equal(echoDoubles.result, undefined);
assert.deepEqual(orbDoubles.result, { type: "cold", dice: [3, 2, 1] });
assert.deepEqual(echoDoubles.world.losses, { orb: 14 });
assert.deepEqual(orbDoubles.world.losses, { orb: 16, "orb leap": 6 });

for (const [label, trial] of Object.entries({
  blocked,
  toppleFirst,
  damageFirst,
  lethalRebuke,
  survivedRebuke,
  dead,
  dying,
  shotBlocked,
  declined,
  afterDecline,
  tripped,
  sameTurn,
  nextTurn,
  aura,
  echoDoubles,
  orbDoubles,
})) {
  console.log(label, trial.questions.join(" → "));
}
console.log(
  "Stale healing remains representable. Duplicate hit damage was rejected. Exact cleanup preserved the replacement.",
);
