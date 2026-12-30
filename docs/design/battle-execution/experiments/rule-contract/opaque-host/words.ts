// What the host knows about each kind of unread words: which fields they have,
// what they say about themselves, and what they do. The kernel sees only `tells`.
// One entry here is what a native reader and its procedure are today.
import { Schema } from "effect";
import type { DamageType, Given } from "../prototype/schema";
import type { World } from "../prototype/world";
import type { Around } from "./drawn-words";
import type { Cause, Id, Procedure, Tells, Words } from "./host";

export type Condition = "deafened" | "paralyzed" | "prone" | "restrained";
/** What is true of a creature meanwhile, in the host's own terms. */
export type State =
  | Exclude<Given, { kind: "option" | "condition" }>
  | Readonly<{ kind: "condition"; condition: Condition }>
  | Readonly<{ kind: "maximum"; more: number }>
  | Readonly<{ kind: "climbs" }>
  | Readonly<{ kind: "darkvision"; feet: number }>
  | Readonly<{ kind: "barrier"; stops: "travel" | "spells"; around: Around }>
  | Readonly<{
      kind: "change";
      amount: "damage_taken" | "damage_dice";
      from?: any;
      by?: any;
    }>;
export type Dice = Readonly<{ count: number; sides: number; plus: number }>;
/** What the host's procedures may use. Whoever changes something else is caught. */
export type Tools<Step> = Readonly<{
  /** To look at. Whatever is to change goes through the tools below. */
  world: Unchanging<World>;
  cause: Cause;
  /** Whoever did this: the caster, or the creature that has the rule. */
  by: Id;
  roll: (about: string, dice: Dice) => Procedure<Step, number>;
  heal: (id: Id, amount: number) => void;
  lose: (id: Id, amount: number) => Procedure<Step, void>;
  fallProne: (id: Id) => void;
  push: (who: Id, awayFrom: Id, upTo: number, by: Id) => Procedure<Step, void>;
  take: (who: Id, action: "dash" | "disengage" | "hide") => void;
}>;
type Unchanging<T> = { readonly [K in keyof T]: Unchanging<T[K]> };
type Sheet = World["creatures"][Id] &
  Readonly<{ classLevel?: number; characterLevel?: number }>;
/** What an amount or a DC may depend on. */
export type From = Readonly<{
  level: number;
  sheet: Sheet;
  /** The unread place of the same rule. */
  area?: Words;
  weapon?: Readonly<{ attackBonus: number; abilityModifier: number }>;
}>;
export type Entry = Readonly<{
  fields: Schema.Top;
  tells: (words: Words) => Tells;
  /** Whom it can still concern. Otherwise anybody who is alive. */
  possible?: (words: Words, sheet: Sheet) => boolean;
  /** Damage: what is rolled, or an amount that the event already has. */
  damage?: (
    words: Words,
    from: From,
  ) => Readonly<{ amount: Dice | "contract"; type: DamageType }>;
  /** Done at once. */
  now?: (
    words: Words,
    id: Id,
    tools: Tools<any>,
    from: From,
  ) => Procedure<any, void>;
  /** What is settled when it begins, such as a number, and kept with it. */
  settle?: (words: Words, from: From) => unknown;
  meanwhile?: (words: Words, settled: any) => readonly State[];
  begins?: (
    words: Words,
    id: Id,
    settled: any,
    tools: Tools<any>,
  ) => Procedure<any, void>;
  ends?: (
    words: Words,
    id: Id,
    settled: any,
    tools: Tools<any>,
  ) => Procedure<any, void>;
}>;

const only = <const V extends string>(...values: readonly V[]) =>
  Schema.Literals(values);
const expr = Schema.Struct({
  dice: Schema.Int,
  dieSize: Schema.Int,
  flat: Schema.optionalKey(Schema.Int),
});
const perLevel = (axis: "slot" | "class") =>
  Schema.Struct({
    ...{ kind: only("linear_per_level"), axis: only(axis), base: expr },
    perLevel: Schema.Struct({ flat: Schema.Int }),
    startingAtLevel: Schema.Int,
  });
const levels = ({ axis, startingAtLevel }: any, { level, sheet }: From) => {
  const now = axis === "slot" ? level : sheet.classLevel;
  if (now === undefined) throw new Error("No sheet says the class level");
  return Math.max(0, now - startingAtLevel);
};
/** An amount of the kinds above, as dice. */
export const diceOf = (amount: any, from: From): Dice => ({
  count: amount.base.dice,
  sides: amount.base.dieSize,
  plus: (amount.base.flat ?? 0) + amount.perLevel.flat * levels(amount, from),
});

export const entries: Record<string, Entry> = {
  heal_hp: {
    fields: Schema.Struct({
      ...{ kind: only("heal_hp"), amount: perLevel("class") },
      target: only("self"),
    }),
    tells: () => ({}),
    *now({ amount }, id, { roll, heal }, from) {
      heal(id, yield* roll("healing roll", diceOf(amount, from)));
    },
  },
  modify_max_hp: {
    fields: Schema.Struct({
      ...{ kind: only("modify_max_hp"), direction: only("increase") },
      delta: perLevel("slot"),
    }),
    tells: () => ({ lasts: true }),
    settle: ({ delta }, from) => diceOf(delta, from).plus,
    meanwhile: (_, more) => [{ kind: "maximum", more }],
    *begins(_, id, more, { heal }) {
      heal(id, more);
    },
    // "For the duration" governs both increases (spells.md:297).
    *ends(_, id, more, { lose }) {
      yield* lose(id, more);
    },
  },
  apply_condition: {
    fields: Schema.Struct({
      kind: only("apply_condition"),
      condition: only("prone", "restrained"),
    }),
    // Prone has an end of its own (rules-glossary.md:1187). The others last as
    // long as their rule says.
    tells: ({ condition }) => (condition === "prone" ? {} : { lasts: true }),
    meanwhile: ({ condition }) => [{ kind: "condition", condition }],
    *now({ condition }, id, { fallProne }) {
      if (condition !== "prone")
        throw new Error(`Nothing would ever end ${condition}`);
      fallProne(id);
    },
  },
};

/** The words of a save's DC. */
export const dcs: Record<
  string,
  Readonly<{ fields: Schema.Top; dc: (words: Words, from: From) => number }>
> = {
  weapon_attack_dc: {
    fields: Schema.Struct({ kind: only("weapon_attack_dc"), base: Schema.Int }),
    // The attack bonus is the ability modifier and the Proficiency Bonus here.
    dc: ({ base }, { weapon }) => base + weapon!.attackBonus,
  },
};

/** Whom a casting concerns, where the words speak of the board. */
export type Place = Readonly<{
  world: World;
  caster: Id;
  at?: readonly [number, number];
  targets?: readonly Id[];
}>;
export const places: Record<
  string,
  Readonly<{
    fields: Schema.Top;
    /** These creatures, or why nobody can be chosen so. */
    who: (words: Words, place: Place) => readonly Id[] | string;
  }>
> = {
  "area:cube": {
    fields: Schema.Struct({
      kind: only("area"),
      shape: Schema.Struct({ kind: only("cube"), sideFeet: Schema.Int }),
      origin: Schema.Struct({ kind: only("point_within_range") }),
      range: Schema.Struct({ kind: only("point"), feet: Schema.Int }),
    }),
    // On the ground, with the point in its middle. The SRD puts the point on a
    // face (rules-glossary.md:557), which this flat board can't show.
    who({ shape, range }, { world, caster, at }) {
      if (!at) return "a cube needs a point";
      const near = (id: Id, feet: number) =>
        world.creatures[id].at.every(
          (one, axis) => Math.abs(one - at[axis]) <= feet,
        );
      if (!near(caster, range.feet)) return "That point is out of range";
      return Object.keys(world.creatures).filter((id) =>
        near(id, shape.sideFeet / 2),
      );
    },
  },
};
export const placeName = ({ kind, shape }: Words) =>
  shape ? `${kind}:${shape.kind}` : kind;
