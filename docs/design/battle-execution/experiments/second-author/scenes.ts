// The starting facts and the procedure of each scene in predictions.ts.
import * as change from "../change-lifecycle/core";
import * as changeRules from "../change-lifecycle/rules";
import { resolveAttack } from "../attack-lifecycle/attack";
import type * as attack from "../attack-lifecycle/attack";
import * as attackRules from "../attack-lifecycle/rules";
import * as mine from "./attack-side";
import * as own from "./change-side";
import { damageFromTheOtherCore, imposedByAnAlly } from "./probes";
import type { attackPredictions, changePredictions } from "./predictions";

type Facts = Readonly<Record<string, unknown>>;

// ---- Attack side ----

const swing: attack.Attack = {
  id: "swing",
  attacker: "striker",
  target: "target",
  bonus: 5,
  flatDamage: 3,
  baseDamage: {
    name: "Longsword",
    dice: { count: 1, sides: 8 },
    type: "Slashing",
  },
};
export type AttackScene = Readonly<{
  creatures: Readonly<Record<string, Facts>>;
  // The rules under trial, which a control leaves out, and everyone else's.
  mine: readonly attack.Rules[];
  others?: readonly attack.Rules[];
  // Those that come with the first attack instead of lying on the table.
  weapon?: readonly attack.Rules[];
  attacks?: readonly string[];
}>;
export function* swings(
  { attacks = ["swing"], weapon = [] }: AttackScene,
  without: readonly attack.Rules[] = [],
): attack.Procedure<void> {
  for (const [index, id] of attacks.entries())
    yield* resolveAttack({
      ...swing,
      id,
      rules: index === 0 ? weapon.filter((r) => !without.includes(r)) : [],
    });
}
const ranger = { concentration: "Hunter's Mark", mark: "target" };
const caster = { reaction: true, slot: true };
const paladin = { bonusAction: true, slot: true };

const twice = ["swing", "again"];
const rebuke = attackRules.hellishRebuke("target");
const dodgeAndMark = {
  others: [attackRules.huntersMark],
  creatures: { striker: ranger, target: { reaction: true } },
};
const dodgeAndResistance = {
  others: [attackRules.resistance("target", ["Slashing"])],
  creatures: { target: { reaction: true } },
};

export const attackScenes: Record<
  keyof typeof attackPredictions,
  () => AttackScene
> = {
  "Uncanny Dodge, Hunter's Mark": () => ({
    ...dodgeAndMark,
    mine: [mine.uncannyDodgeWrong("target")],
  }),
  "Uncanny Dodge, Resistance": () => ({
    ...dodgeAndResistance,
    mine: [mine.uncannyDodgeWrong("target")],
  }),
  "Slow, Hellish Rebuke": () => ({
    creatures: { target: caster },
    mine: [mine.slow],
    others: [rebuke],
    weapon: [mine.slow],
  }),
  "Slow, Concentration": () => ({
    creatures: { target: { concentration: "Bless" } },
    mine: [mine.slow],
    others: [attackRules.concentration],
    weapon: [mine.slow],
  }),
  "Protection, Shield": () => ({
    creatures: { target: caster, ally: { reaction: true } },
    mine: [mine.guardianProtection("ally", "target")],
    others: [attackRules.shield],
  }),
  "Protection, Bardic Inspiration": () => ({
    creatures: { striker: { bardicDie: true }, ally: { reaction: true } },
    mine: [mine.guardianProtection("ally", "target"), mine.bardicInspiration],
  }),
  "Divine Smite, Shield too weak": () => ({
    creatures: { striker: paladin, target: caster },
    mine: [mine.divineSmite("striker")],
    others: [attackRules.shield],
  }),
  "Divine Smite, Concentration": () => ({
    creatures: {
      striker: paladin,
      target: { hp: 44, maxHp: 44, concentration: "Bless" },
    },
    mine: [mine.divineSmite("striker")],
    others: [attackRules.concentration],
  }),
  "Bardic Inspiration, Parry": () => ({
    creatures: { striker: { bardicDie: true }, target: { reaction: true } },
    mine: [mine.bardicInspiration, mine.parry("target")],
  }),
  "Bardic Inspiration, Graze": () => ({
    creatures: { striker: { bardicDie: true } },
    mine: [mine.bardicInspiration],
    weapon: [attackRules.graze],
  }),
  "Blur, Prone": () => ({
    creatures: { target: { concentration: "Blur", prone: true } },
    mine: [mine.blur],
    others: [attackRules.proneAdvantage],
  }),
  "Blur, Concentration, a second attack": () => ({
    creatures: { target: { concentration: "Blur" } },
    mine: [mine.blur],
    others: [attackRules.concentration],
    attacks: twice,
  }),
  "Mirror Image, Shield": () => ({
    creatures: { target: { ...caster, duplicates: 3 } },
    mine: [mine.mirrorImageWrong],
    others: [attackRules.shield],
  }),
  "Mirror Image, Graze": () => ({
    creatures: { target: { duplicates: 3 } },
    mine: [mine.mirrorImageWrong],
    weapon: [attackRules.graze],
  }),
  "Mirror Image, a natural 20": () => ({
    creatures: { target: { duplicates: 3 } },
    mine: [mine.mirrorImageWrong],
  }),
  "Parry, Graze": () => ({
    creatures: { target: { reaction: true } },
    mine: [mine.parry("target")],
    weapon: [attackRules.graze],
  }),
  "Parry, a natural 20": () => ({
    creatures: { target: { reaction: true } },
    mine: [mine.parry("target")],
  }),
  "Crossing: Uncanny Dodge, then Concentration": () => ({
    creatures: {
      striker: ranger,
      target: { reaction: true, concentration: "Bless" },
    },
    mine: [mine.uncannyDodgeWrong("target")],
    others: [attackRules.huntersMark, attackRules.concentration],
  }),
  "Crossing: Rebuke drops the attacker before Cleave": () => ({
    creatures: { striker: { hp: 5 }, target: caster },
    mine: [],
    others: [rebuke],
    weapon: [attackRules.cleave("second")],
  }),
  "Crossing: Rebuke drops the attacker before Extra Attack": () => ({
    creatures: { striker: { hp: 5 }, target: caster },
    mine: [],
    others: [rebuke],
    attacks: twice,
  }),
  "Crossing: Topple, Blur ends, the next attack": () => ({
    creatures: { target: { concentration: "Blur" } },
    mine: [mine.blur],
    others: [attackRules.concentration, attackRules.proneAdvantage],
    weapon: [attackRules.topple(13)],
    attacks: twice,
  }),
  "Uncanny Dodge before the damage, Hunter's Mark": () => ({
    ...dodgeAndMark,
    mine: [mine.uncannyDodgeWrong("target")],
  }),
  "Uncanny Dodge before the damage, Resistance": () => ({
    ...dodgeAndResistance,
    mine: [mine.uncannyDodgeWrong("target")],
  }),
  "Uncanny Dodge before the damage, a second attack": () => ({
    creatures: { target: { reaction: true } },
    mine: [mine.uncannyDodgeWrong("target")],
    attacks: twice,
  }),
  "An ally's Reaction imposes Disadvantage": () => ({
    creatures: { ally: { reaction: true } },
    mine: [imposedByAnAlly],
  }),
  "Mirror Image, Bardic Inspiration": () => ({
    creatures: { striker: { bardicDie: true }, target: { duplicates: 3 } },
    mine: [mine.mirrorImageWrong],
    others: [mine.bardicInspiration],
  }),
};

// It compiles, and the attack side stops at a step it does not know.
export const bothCores: AttackScene = {
  creatures: {},
  mine: [damageFromTheOtherCore],
};

// ---- Change side ----

export type ChangeScene = Readonly<{
  creatures: Readonly<Record<string, Partial<change.Creature>>>;
  play: (mine: typeof change.begin) => change.Procedure<unknown>;
}>;
const hit = (amount: number, type: change.DamageType = "slashing") =>
  change.damage({
    label: "swing",
    source: "striker",
    target: "target",
    dealt: { [type]: amount },
  });
const on = (id: string, by = id) => ({ on: id, by });
const inside = { striker: { at: [10, 0] }, target: { at: [0, 0] } } as const;

export const changeScenes: Record<keyof typeof changePredictions, ChangeScene> =
  {
    "Fire Shield, Acid Arrow": {
      creatures: {},
      *play(mine) {
        yield* mine(own.fireShieldWrong, {
          ...on("target"),
          facts: { warm: true },
        });
        yield* change.begin(changeRules.acidArrow, on("target", "striker"));
        yield* change.endTurn("target");
      },
    },
    "Fire Shield, Relentless Endurance": {
      creatures: { striker: { hp: 6 } },
      *play(mine) {
        yield* mine(own.fireShieldWrong, {
          ...on("target"),
          facts: { warm: true },
        });
        yield* change.begin(changeRules.relentlessEndurance, on("striker"));
        yield* hit(8);
      },
    },
    "Fire Shield, its bearer drops": {
      creatures: { target: { hp: 5 } },
      *play(mine) {
        yield* mine(own.fireShieldWrong, {
          ...on("target"),
          facts: { warm: true },
        });
        yield* hit(8);
      },
    },
    "Holy Aura, the hit ends it": {
      creatures: {},
      *play(mine) {
        yield* mine(own.holyAuraWrong, on("target"));
        yield* hit(8);
      },
    },
    "Holy Aura, Death Ward": {
      creatures: { target: { hp: 5 } },
      *play(mine) {
        yield* mine(own.holyAuraWrong, on("target"));
        yield* mine(own.deathWard, on("target"));
        yield* hit(8);
      },
    },
    "Sanctuary, Hellish Rebuke": {
      creatures: { target: { slot: true } },
      *play(mine) {
        yield* mine(own.sanctuary, on("target"));
        yield* change.begin(changeRules.hellishRebuke, on("target"));
        yield* hit(5);
      },
    },
    "Sanctuary, Acid Arrow": {
      creatures: {},
      *play(mine) {
        yield* mine(own.sanctuary, on("striker"));
        yield* change.begin(changeRules.acidArrow, on("target", "striker"));
        yield* change.endTurn("target");
      },
    },
    "Spirit Guardians, enter and end the turn": {
      creatures: { ...inside, striker: { at: [30, 0] } },
      *play(mine) {
        yield* mine(own.spiritGuardians([]), on("target"));
        yield* change.startTurn("striker");
        yield* change.place("striker moves", [["striker", [10, 0]]]);
        yield* change.endTurn("striker");
      },
    },
    "Spirit Guardians, Relentless Endurance": {
      creatures: { ...inside, striker: { at: [10, 0], hp: 5 } },
      *play(mine) {
        yield* mine(own.spiritGuardians(["striker"]), on("target"));
        yield* change.begin(changeRules.relentlessEndurance, on("striker"));
        yield* change.endTurn("striker");
      },
    },
    "Spirit Guardians, Burning": {
      creatures: inside,
      *play(mine) {
        yield* mine(own.spiritGuardians(["striker"]), on("target"));
        yield* change.begin(changeRules.burning, on("striker"));
        yield* change.startTurn("striker");
      },
    },
    "Death Ward, Relentless Endurance": {
      creatures: { target: { hp: 5 } },
      *play(mine) {
        yield* change.begin(changeRules.relentlessEndurance, on("target"));
        yield* mine(own.deathWard, on("target"));
        yield* hit(8);
      },
    },
    "Death Ward, Relentless Endurance, massive damage": {
      creatures: { target: { hp: 5 } },
      *play(mine) {
        yield* change.begin(changeRules.relentlessEndurance, on("target"));
        yield* mine(own.deathWard, on("target"));
        yield* hit(40);
      },
    },
    "Protection from Energy, its own Concentration": {
      creatures: {},
      *play(mine) {
        yield* mine(own.protectionFromEnergy, {
          ...on("target"),
          facts: { type: "fire" },
        });
        yield* hit(20, "fire");
        yield* hit(8, "fire");
      },
    },
    "Protection from Energy, Fire Shield": {
      creatures: {},
      *play(mine) {
        yield* mine(own.protectionFromEnergy, {
          ...on("striker"),
          facts: { type: "fire" },
        });
        yield* mine(own.fireShieldWrong, {
          ...on("target"),
          facts: { warm: true },
        });
        yield* hit(8);
      },
    },
    "Bane, a Concentration save": {
      creatures: {},
      *play(mine) {
        yield* mine(own.bane, on("target", "striker"));
        yield* mine(own.protectionFromEnergy, {
          ...on("target"),
          facts: { type: "fire" },
        });
        yield* hit(8);
      },
    },
    "Bane, Spirit Guardians": {
      creatures: { ...inside, ally: { at: [60, 0] } },
      *play(mine) {
        yield* mine(own.bane, on("striker", "ally"));
        yield* mine(own.spiritGuardians(["striker"]), on("target"));
        yield* change.endTurn("striker");
      },
    },
    "Crossing: Uncanny Dodge, then Concentration": {
      creatures: {},
      *play(mine) {
        yield* mine(own.uncannyDodgeWrong, on("target"));
        yield* mine(own.protectionFromEnergy, {
          ...on("target"),
          facts: { type: "fire" },
        });
        yield* hit(15);
      },
    },
    "Crossing: Uncanny Dodge, Acid Arrow": {
      creatures: {},
      *play(mine) {
        yield* mine(own.uncannyDodgeWrong, on("target"));
        yield* change.begin(changeRules.acidArrow, on("target", "striker"));
        yield* change.endTurn("target");
      },
    },
  };
