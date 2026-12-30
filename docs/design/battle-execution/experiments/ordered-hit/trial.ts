import {
  admit,
  answer,
  openBattle,
  revisit,
  type Turn,
} from "../admitted-step-boundary/spark-admission/owner";
import { suppliedAdjacentSight } from "./fixture-observer-sight";
import assert from "node:assert/strict";
import {
  applyDamage,
  changeCreature,
  endAura,
  heal,
  read,
  resolveAttack,
  run,
  update,
  yesNo,
} from "./core";
import type {
  Attack,
  Creature,
  DamageOccurrence,
  DamageResult,
  RolledSource,
  Rules,
  World,
} from "./core";
import { cunningStrikeTrip } from "./cunning-strike-trip";
import { firesBurn } from "./fires-burn";
import {
  brutalStrike,
  recklessAttack,
  chooseOrbType,
  echoDie,
  hellishRebuke,
  holyAura,
  shield,
  topple,
} from "./rules";
import { sneakAttack } from "./sneak-attack";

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
  rollFacts: {
    strengthBased: true,
    ownTurn: true,
    recklessAttackUsed: true,
    brutalStrikeAvailable: true,
  },
};
const wizard = { hp: 22, maxHp: 22, ac: 15, reaction: true, slot: true };
const barRules = [recklessAttack, brutalStrike, shield, topple("ally")];
const collect = (_hit: unknown, sources: unknown) => sources;
const rebuke = hellishRebuke("target", { striker: suppliedAdjacentSight });
const barbarian = (initial: World, answers: unknown[], rules = barRules) =>
  run(resolveAttack(maul, rules, collect), initial, answers, { rules });
const playAttack = (
  attack: Attack,
  rules: Rules[],
  initial: World,
  answers: unknown[],
) => run(resolveAttack(attack, rules, collect), initial, answers, { rules });

const blocked = barbarian(world(wizard), [true, [8], true]);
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

const reactionRules = [...barRules, rebuke];
const toppleFirstAnswers = [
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
];
const toppleFirst = barbarian(world(wizard), toppleFirstAnswers, reactionRules);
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
assert.deepEqual(toppleFirst.world.losses, {
  maul: 17,
  "maul Hellish Rebuke": 5,
});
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

const damageFirst = barbarian(
  world(wizard),
  [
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
  ],
  reactionRules,
);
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
assert.deepEqual(damageFirst.world.losses, {
  maul: 17,
  "maul Hellish Rebuke": 5,
});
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
const retaliationRules = [topple("ally"), rebuke];
const lethalRebuke = barbarian(
  lowHpStriker,
  [[8], true, [3, 4], true, true, [10, 10]],
  retaliationRules,
);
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

const survivedRebuke = barbarian(
  lowHpStriker,
  [[8], true, [3, 4], true, true, [1, 2], true, true, false],
  retaliationRules,
);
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

const dead = barbarian(world({ ...wizard, hp: 5, maxHp: 12 }), [
  true,
  [8],
  false,
  true,
  [3, 4],
  [6],
]);
const dying = barbarian(world({ ...wizard, hp: 5 }), [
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
  rollSources: [{ source: "Supplied shot advantage", mode: "advantage" }],
};
const sneakGrant = Symbol();
const sneak = sneakAttack(sneakGrant, 3);
const trip = cunningStrikeTrip(sneakGrant, {
  holder: "ally",
  dc: 15,
  targetIsLargeOrSmaller: true,
});
const rogueRules = [shield, sneak, trip, rebuke];
const guard = { hp: 30, maxHp: 30, ac: 15, reaction: true, slot: true };
const shotBlocked = playAttack(shot, rogueRules, world(guard), [[9, 2], true]);
assert.equal(shotBlocked.result, undefined);
assert.deepEqual(shotBlocked.world.losses, {});
const declined = playAttack(shot, rogueRules, world(guard), [
  [9, 2],
  false,
  false,
  [4],
  false,
]);
assert.deepEqual(declined.world.losses, { shot: 8 });
assert.equal(declined.world.sneakUsed, undefined);
const tripped = playAttack(shot, rogueRules, world(guard), [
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

const damageSeenDuringTrip: DamageResult[] = [];
const tripObserver: Rules = {
  *damageTaken(result) {
    damageSeenDuringTrip.push(result);
  },
};
const tripWithHit = run(
  resolveAttack(shot, rogueRules, collect),
  world(guard),
  [
    [9, 2],
    false,
    true,
    true,
    [4],
    [5, 3],
    true,
    true,
    [17],
    [5],
    true,
    true,
    [4, 6],
  ],
  {
    rules: [tripObserver, ...rogueRules],
    observeQuestion(prompt, state) {
      if (prompt === "shot Trip Dexterity DC 15 fails?") {
        assert.deepEqual(state.losses, { shot: 16 });
        assert.deepEqual(damageSeenDuringTrip, []);
      }
      if (prompt === "shot Hellish Rebuke?") {
        assert.equal(state.creatures.target.prone, true);
        assert.equal(state.creatures.ally.reaction, false);
        assert.deepEqual(state.losses, { shot: 16, "shot Ray": 5 });
        assert.deepEqual(
          damageSeenDuringTrip.map(({ id }) => id),
          ["shot Ray", "shot"],
        );
      }
    },
  },
);
assert.deepEqual(
  tripWithHit.questions,
  tripped.questions.flatMap((prompt) =>
    prompt === "shot Ray attack"
      ? [prompt, "shot Ray damage Ray of Frost"]
      : [prompt],
  ),
);
assert.deepEqual(
  damageSeenDuringTrip.map(({ id, source, target, hit, hpLoss }) => ({
    id,
    source,
    target,
    hit: hit?.attack.id,
    hpLoss,
  })),
  [
    {
      id: "shot Ray",
      source: "ally",
      target: "striker",
      hit: "shot Ray",
      hpLoss: 5,
    },
    {
      id: "shot",
      source: "striker",
      target: "target",
      hit: "shot",
      hpLoss: 16,
    },
    {
      id: "shot Hellish Rebuke",
      source: "target",
      target: "striker",
      hit: undefined,
      hpLoss: 5,
    },
  ],
);
assert.deepEqual(tripWithHit.world.losses, {
  shot: 16,
  "shot Ray": 5,
  "shot Hellish Rebuke": 5,
});

console.log(
  "Trip answered before the hit's damage responses",
  tripWithHit.questions,
);

const secondShot = { ...shot, id: "second shot" };
const sameTurn = playAttack(secondShot, rogueRules, tripped.world, [
  [9, 2],
  [4],
]);
assert.deepEqual(sameTurn.result, [{ name: "weapon", dice: [4] }]);
const nextTurn = playAttack(
  secondShot,
  rogueRules,
  { ...tripped.world, turn: 2 },
  [[9, 2], true, false, [4], [5, 3, 1]],
);
assert.deepEqual(nextTurn.result, [
  { name: "weapon", dice: [4] },
  { name: "Sneak Attack", poolGrant: sneakGrant, dice: [5, 3, 1] },
]);

const afterDecline = playAttack(secondShot, rogueRules, declined.world, [
  [9, 2],
  false,
  true,
  false,
  [4],
  [5, 3, 1],
  false,
]);
assert.deepEqual(afterDecline.world.losses, { shot: 8, "second shot": 17 });
assert.equal(afterDecline.world.sneakUsed, 1);

const fireGrant = Symbol();
const fire = firesBurn(fireGrant);
const weaponGrant = Symbol();
const goliathShot = {
  ...shot,
  baseDamage: { ...shot.baseDamage, poolGrant: weaponGrant },
};
const rogueWorld = world(guard);
const goliath = {
  ...rogueWorld,
  creatures: {
    ...rogueWorld.creatures,
    striker: { ...rogueWorld.creatures.striker, fireBurnUses: 3 },
  },
};

type ShotAnswer = readonly [question: string, answer: unknown];
function playGoliathShot(
  rules: readonly Rules[],
  script: readonly ShotAnswer[],
  observe?: (prompt: string, state: World) => void,
) {
  const registered = [shield, ...rules, rebuke];
  return run(
    resolveAttack(goliathShot, registered, collect),
    goliath,
    script.map(([, answer]) => answer),
    {
      rules: registered,
      observeQuestion(prompt, state, index) {
        assert.equal(
          prompt,
          script[index]?.[0],
          `Unexpected question ${index + 1}`,
        );
        observe?.(prompt, state);
      },
    },
  );
}

const opening: readonly ShotAnswer[] = [
  ["shot attack (advantage)", [9, 2]],
  ["shot Shield?", false],
];
const acceptSneak: ShotAnswer = ["shot Sneak Attack?", true];
const acceptFire: ShotAnswer = ["shot Fire's Burn?", true];
const rollWeapon: ShotAnswer = ["shot damage weapon", [4]];
const rollSneak: ShotAnswer = ["shot damage Sneak Attack", [5, 3]];
const rollFire: ShotAnswer = ["shot damage Fire's Burn", [7]];
const failedTrip: ShotAnswer = ["shot Trip Dexterity DC 15 fails?", true];
const weaponDice: RolledSource = {
  name: "weapon",
  poolGrant: weaponGrant,
  dice: [4],
};
const sneakDice: RolledSource = {
  name: "Sneak Attack",
  poolGrant: sneakGrant,
  dice: [5, 3],
};
const fireDice: RolledSource = {
  name: "Fire's Burn",
  poolGrant: fireGrant,
  dice: [7],
};
const withTrip = [sneak, trip, fire];
const withTripAndFireFirst = [trip, fire, sneak];
for (const { rules, declarations, rolls, sources, label } of [
  {
    rules: withTrip,
    declarations: [acceptSneak, acceptFire],
    rolls: [rollSneak, rollFire],
    sources: [sneakDice, fireDice],
    label: "sneak first",
  },
  {
    rules: withTripAndFireFirst,
    declarations: [acceptFire, acceptSneak],
    rolls: [rollFire, rollSneak],
    sources: [fireDice, sneakDice],
    label: "trip registered first, fire contributed first",
  },
]) {
  const composed = playGoliathShot(
    rules,
    [
      ...opening,
      ...declarations,
      ["shot Trip?", true],
      rollWeapon,
      ...rolls,
      failedTrip,
      ["shot readied Ray after failed save?", true],
      ["shot Ray attack", [3]],
      ["shot Hellish Rebuke?", true],
      ["shot Hellish Rebuke save succeeds", true],
      ["shot Hellish Rebuke damage", [4, 6]],
    ],
    (prompt, state) => {
      if (prompt === failedTrip[0]) {
        assert.deepEqual(state.losses, { shot: 23 });
        assert.equal(state.creatures.target.hp, 7);
        assert.equal(state.creatures.target.prone, undefined);
        assert.equal(state.creatures.striker.fireBurnUses, 2);
      }
      if (prompt === "shot Hellish Rebuke?") {
        assert.equal(state.creatures.target.prone, true);
        assert.equal(state.creatures.ally.reaction, false);
      }
    },
  );
  assert.deepEqual(composed.result, [weaponDice, ...sources]);
  assert.deepEqual(composed.world.losses, {
    shot: 23,
    "shot Hellish Rebuke": 5,
  });
  assert.equal(composed.world.creatures.target.hp, 7);
  assert.equal(composed.world.creatures.striker.hp, 20);
  console.log(label, composed.questions.join(" → "));
}

const burnWithoutSneak = playGoliathShot(withTrip, [
  ...opening,
  ["shot Sneak Attack?", false],
  acceptFire,
  rollWeapon,
  rollFire,
  ["shot Hellish Rebuke?", false],
]);
assert.deepEqual(burnWithoutSneak.result, [weaponDice, fireDice]);
assert.deepEqual(burnWithoutSneak.world.losses, { shot: 15 });
assert.equal(burnWithoutSneak.world.sneakUsed, undefined);
assert.equal(burnWithoutSneak.world.creatures.striker.fireBurnUses, 2);

const burnWithoutTrip = playGoliathShot(
  withTrip.filter((rule) => rule !== trip),
  [
    ...opening,
    acceptSneak,
    acceptFire,
    rollWeapon,
    ["shot damage Sneak Attack", [5, 3, 1]],
    rollFire,
    ["shot Hellish Rebuke?", false],
  ],
);
assert.deepEqual(burnWithoutTrip.result, [
  weaponDice,
  { ...sneakDice, dice: [5, 3, 1] },
  fireDice,
]);
assert.deepEqual(burnWithoutTrip.world.losses, { shot: 24 });
assert.equal(burnWithoutTrip.world.sneakUsed, 1);
assert.equal(burnWithoutTrip.world.creatures.striker.fireBurnUses, 2);

const otherGrant = Symbol();
const otherDice: RolledSource = {
  ...sneakDice,
  poolGrant: otherGrant,
  dice: [1, 2, 3],
};
const sameLookingPool: Rules = {
  *damage() {
    return {
      source: {
        name: otherDice.name,
        poolGrant: otherGrant,
        dice: { count: 3, sides: 6 },
      },
    };
  },
};
const wrongGrant = playGoliathShot(
  [sameLookingPool, ...withTrip],
  [
    ...opening,
    ["shot Sneak Attack?", false],
    acceptFire,
    rollWeapon,
    ["shot damage Sneak Attack", [1, 2, 3]],
    rollFire,
    ["shot Hellish Rebuke?", false],
  ],
);
assert.deepEqual(wrongGrant.result, [weaponDice, otherDice, fireDice]);
assert.deepEqual(wrongGrant.world.losses, { shot: 21 });

const fiend: Attack = {
  ...maul,
  id: "fiend",
  rollSources: [{ source: "Holy Aura", mode: "disadvantage" }],
};
const protectedCleric = world({
  hp: 40,
  maxHp: 40,
  ac: 15,
  aura: { id: "E1", dc: 17 },
});
const aura = playAttack(fiend, [holyAura], protectedCleric, [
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

const hazard = { id: "hazard", source: "ally", target: "target" };
const zeroDamage = run(
  applyDamage({ ...hazard, amount: 0 }),
  protectedCleric,
  [],
  { rules: [holyAura] },
);
assert.deepEqual(zeroDamage.result, { ...hazard, amount: 0, hpLoss: 0 });
assert.deepEqual(zeroDamage.questions, []);
assert.equal(zeroDamage.world.creatures.target.hp, 40);
assert.deepEqual(
  zeroDamage.world.creatures.target.aura,
  protectedCleric.creatures.target.aura,
);

const positiveDamage = run(
  applyDamage({ ...hazard, amount: 4 }),
  protectedCleric,
  [true],
  { rules: [holyAura] },
);
assert.deepEqual(positiveDamage.result, { ...hazard, amount: 4, hpLoss: 4 });
assert.deepEqual(positiveDamage.questions, [
  "hazard Concentration DC 10 at Advantage fails?",
]);
assert.equal(positiveDamage.world.creatures.target.hp, 36);
assert.equal(positiveDamage.world.creatures.target.aura, undefined);

const damage: DamageOccurrence = {
  id: maul.id,
  source: maul.attacker,
  target: maul.target,
  amount: 8,
};
const retaliation: DamageOccurrence = {
  id: "maul Hellish Rebuke",
  source: "target",
  target: "striker",
  amount: 5,
};
function throughSave<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}
// The admitted maul returns from a save at every question. Neither its hit nor
// the Wizard's retaliation is dealt again, there or after it has finished.
const reactions = { rules: reactionRules };
const admittedMaul = () => resolveAttack(maul, reactionRules, collect);
let maulTurn: Turn<unknown> = admit(
  openBattle(world(wizard)),
  admittedMaul(),
  reactions,
);
for (const [index, value] of toppleFirstAnswers.entries()) {
  assert.equal(maulTurn.kind, "waiting");
  const restored: Turn<unknown> = revisit(
    throughSave(maulTurn.battle),
    maulTurn.admission,
    admittedMaul(),
    reactions,
  );
  assert.equal(restored.kind, "waiting", "The maul lost an owed question");
  assert.equal(restored.question.prompt, toppleFirst.questions[index]);
  maulTurn = answer(
    restored.battle,
    restored.question,
    value,
    admittedMaul(),
    reactions,
  );
}
assert.equal(maulTurn.kind, "finished");
assert.deepEqual(maulTurn.battle.world, toppleFirst.world);
for (const repeat of [
  admittedMaul,
  () => applyDamage(damage),
  () => applyDamage(retaliation),
]) {
  const again: Turn<unknown> = revisit(
    throughSave(maulTurn.battle),
    maulTurn.admission,
    repeat(),
    reactions,
  );
  assert.equal(again.kind, "settled", "The finished maul ran again");
  assert.equal(again.battle.world.creatures.target.hp, 5);
  assert.equal(again.battle.world.creatures.striker.hp, 20);
  assert.deepEqual(again.battle.world.losses, toppleFirst.world.losses);
}
// Another run is another admission, whatever its label.
const nextMaul = run(applyDamage(damage), toppleFirst.world, []);
assert.equal(toppleFirst.world.creatures.target.hp, 5);
assert.deepEqual(nextMaul.result, { ...damage, hpLoss: 5 });

function* staleAC() {
  const snapshot = yield* read(({ creatures }) => creatures.target);
  yield* shield.defend!(maul);
  return 16 >= snapshot.ac;
}
const stale = run(staleAC(), world(wizard), [true]);
assert.equal(stale.world.creatures.target.ac, 20);
assert.equal(stale.result, true);

function* damageAndHealing() {
  yield* applyDamage(damage);
  return yield* heal("target", 4);
}
const healed = run(damageAndHealing(), world(wizard), []);
assert.equal(healed.result, 4);
assert.equal(healed.world.creatures.target.hp, 18);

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
  burnWithoutSneak,
  burnWithoutTrip,
  wrongGrant,
  aura,
  echoDoubles,
  orbDoubles,
})) {
  console.log(label, trial.questions.join(" → "));
}
console.log(
  "Healing used current HP. A revisited admission repeated neither its hit nor its retaliation. A new admission with an old label dealt its own damage. Exact cleanup preserved the replacement.",
);
