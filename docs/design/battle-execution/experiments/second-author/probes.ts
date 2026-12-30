// Which wrong versions does the compiler stop? A line under @ts-expect-error is
// refused. Everything else here compiles and breaks its own text.
import * as change from "../change-lifecycle/core";
import { resolveAttack, set } from "../attack-lifecycle/attack";
import type * as attack from "../attack-lifecycle/attack";
import { protectionFromEnergy } from "./change-side";

// ---- Attack side, refused. The error stands at the step, not at the word ----

export const halvesTheDamage: attack.Rules = {
  // @ts-expect-error No answer halves a hit.
  hit: () => () => ({
    name: "Uncanny Dodge",
    may: "rogue",
    cost: ["reaction"],
    damage: { halves: true },
  }),
};
export const radiant: attack.Rules = {
  // @ts-expect-error Radiant is not in the closed list of damage types.
  hit: () => () => ({
    name: "Divine Smite",
    damage: { adds: { count: 2, sides: 8 }, type: "Radiant" },
  }),
};
export const speed = () =>
  // @ts-expect-error The fixture creature has no Speed.
  set("target", { speed: 20 });

// ---- Attack side, compiled ----

// run.ts plays this one. No SRD 5.2.1 rule in this set needs it.
export const imposedByAnAlly: attack.Rules = {
  modifier: () => () => ({
    name: "Imposed Disadvantage",
    may: "ally",
    cost: ["reaction"],
    mode: "disadvantage",
  }),
};

export const smiteForNothing: attack.Rules = {
  hit: () => () => ({
    name: "Divine Smite",
    damage: { adds: { count: 2, sides: 8 } },
  }),
};
export const slowBeforeDamage: attack.Rules = {
  hit:
    ({ attack: { attacker, target } }) =>
    () => ({
      name: "Slow",
      may: attacker,
      effect: () => set(target, { hamstringSpeedReduction: 10 }).commit(),
    }),
};
export const lastingParry: attack.Rules = {
  contest:
    ({ hits, attack: { target } }) =>
    () =>
      hits
        ? {
            name: "Parry",
            may: target,
            cost: ["reaction"],
            effect: () => set(target, ({ ac }) => ({ ac: ac + 2 })).commit(),
          }
        : undefined,
};
export const bardicTotal: attack.Rules = {
  contest:
    ({ hits, total }) =>
    () =>
      hits
        ? undefined
        : {
            name: "Bardic Inspiration",
            may: "striker",
            *effect() {
              return total + 4;
            },
          },
};
export const blurOnTheWrongSide: attack.Rules = {
  modifier:
    ({ attacker }) =>
    ({ creatures }) =>
      Reflect.get(creatures[attacker], "concentration") === "Blur"
        ? { name: "Blur", mode: "disadvantage" }
        : undefined,
};

// ---- Change side, refused ----

export const giveBlinded: change.Rule = {
  label: "Holy Aura",
  // @ts-expect-error There are three conditions, and Blinded is not one.
  gives: { condition: "blinded" },
};
export const giveAttackPenalty: change.Rule = {
  label: "Bane",
  // @ts-expect-error Nothing here is subtracted from attack rolls.
  gives: { attackRolls: { count: 1, sides: 4 } },
};
export const whenHit: change.Rule = {
  label: "Fire Shield",
  // @ts-expect-error Being hit is not something that happens.
  after: { hit: () => undefined },
};
export const unknownSource: change.Rule = {
  label: "Fire Shield",
  after: {
    damage: (_self, { source, label }) =>
      function* () {
        // @ts-expect-error Damage may have no source, and the author must say so.
        yield* change.damage({ label, target: source, dealt: { fire: 9 } });
      },
  },
};
export const forceIsNoEnergy = () =>
  change.begin(protectionFromEnergy, {
    by: "a",
    on: "a",
    // @ts-expect-error The spell offers five types. The refusal is my own type's.
    facts: { type: "force" },
  });

// ---- Change side, compiled ----

export const wardThatStays: change.Rule = {
  label: "Death Ward",
  instead: () =>
    function* () {
      return 1;
    },
};
export const sanctuaryAsWork: change.Rule = {
  label: "Sanctuary",
  watching: {
    damage: (self, { source }) =>
      source === self.on ? () => self.end() : undefined,
  },
};
export const energyWithoutConcentration: change.Rule = {
  label: "Protection from Energy",
  gives: { resistance: ["fire"] },
};
export const takesOffTheWrongHalf: change.Rule = {
  label: "Uncanny Dodge",
  reduces: (_self, { label, dealt: { slashing = 0 } }) =>
    change.reaction(`${label}: Uncanny Dodge?`, function* () {
      return change.roundDown(slashing / 2);
    }),
};
export const guardiansEveryTime: change.Rule = {
  label: "Spirit Guardians",
  watching: {
    moved: (_self, { creature, label }) =>
      function* () {
        yield* change.damage({
          label,
          target: creature,
          dealt: { radiant: 9 },
        });
      },
  },
};

// ---- Both at once, compiled ----

// The attack side's steps include an empty class, so any step will do.
export const damageFromTheOtherCore: attack.Rules = {
  hit:
    ({ attack: { id, attacker, target } }) =>
    () => ({
      name: "Damage from the other Core",
      *effect() {
        yield* change.damage({
          label: id,
          source: attacker,
          target,
          dealt: { slashing: 5 },
        });
      },
    }),
};
export function* attackFromTheOtherCore(
  swing: attack.Attack,
): change.Procedure<void> {
  // @ts-expect-error The change side does refuse the attack side's steps.
  yield* resolveAttack(swing);
}
