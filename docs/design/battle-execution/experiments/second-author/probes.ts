// Which wrong versions does the compiler stop? A line under @ts-expect-error is
// refused. Everything else here compiles and breaks its own text.
import * as change from "../change-lifecycle/core";
import { set } from "../attack-lifecycle/attack";
import type * as attack from "../attack-lifecycle/attack";
import { protectionFromEnergy } from "./change-side";

// ---- Attack side, refused ----

export const halvesTheDamage: attack.Rules = {
  hit: () => () => ({
    name: "Uncanny Dodge",
    may: "rogue",
    cost: ["reaction"],
    // @ts-expect-error No answer halves a hit.
    damage: { halves: true },
  }),
};
export const radiant: attack.Rules = {
  hit: () => () => ({
    name: "Divine Smite",
    // @ts-expect-error Radiant is not in the closed list of damage types.
    damage: { adds: { count: 2, sides: 8 }, type: "Radiant" },
  }),
};
export const imposedByAnother: attack.Rules = {
  // @ts-expect-error A modifier cannot be somebody's choice, and cannot cost a Reaction.
  modifier: () => () => ({
    name: "Protection",
    may: "ally",
    cost: ["reaction"],
    mode: "disadvantage",
  }),
};
export const speed = () =>
  // @ts-expect-error The fixture creature has no Speed.
  set("target", { speed: 20 });

// ---- Attack side, compiled ----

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

// ---- Both at once ----

export function* bothContracts(swing: attack.Damage): attack.Procedure<void> {
  // @ts-expect-error Neither Core can run a step of the other.
  yield* change.damage({
    label: swing.id,
    source: swing.source,
    target: swing.target,
    dealt: { slashing: swing.amount },
  });
}
