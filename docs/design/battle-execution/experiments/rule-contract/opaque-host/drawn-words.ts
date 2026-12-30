// What the host had to learn for the six drawn Units. Savage Attacker and
// Fireball needed nothing, because the contract can say all of theirs.
import { Schema } from "effect";
import { entries, places } from "./words";

const only = <const V extends string>(...values: readonly V[]) =>
  Schema.Literals(values);
type Point = readonly [number, number];

// ---- Lightning Bolt ----

places["area:line"] = {
  fields: Schema.Struct({
    kind: only("area"),
    shape: Schema.Struct({
      ...{ kind: only("line"), lengthFeet: Schema.Int, widthFeet: Schema.Int },
    }),
    origin: Schema.Struct({ kind: only("self") }),
    range: Schema.Struct({ kind: only("self") }),
  }),
  who({ shape: { lengthFeet, widthFeet } }, { world, caster, at }) {
    const { creatures } = world;
    const from = creatures[caster].at;
    if (!at || at.join() === from.join()) return "a line needs a direction";
    const along = Math.hypot(at[0] - from[0], at[1] - from[1]);
    const [dx, dy] = [(at[0] - from[0]) / along, (at[1] - from[1]) / along];
    return Object.keys(creatures).filter((id) => {
      if (id === caster) return false;
      const [x, y] = [
        creatures[id].at[0] - from[0],
        creatures[id].at[1] - from[1],
      ];
      const far = x * dx + y * dy;
      const aside = Math.abs(x * dy - y * dx);
      return far > 0 && far <= lengthFeet && aside <= widthFeet / 2;
    });
  },
};

// ---- Tiny Hut ----

/** Whoever is inside, with the caster, when the hut springs into existence. */
places["area:emanation"] = {
  fields: Schema.Struct({
    kind: only("area"),
    shape: Schema.Struct({ kind: only("emanation"), radiusFeet: Schema.Int }),
    origin: Schema.Struct({ kind: only("self") }),
    range: Schema.Struct({ kind: only("self") }),
  }),
  who: ({ shape }, { world: { creatures }, caster }) =>
    Object.keys(creatures).filter((id) =>
      isInside(creatures[id].at, {
        at: creatures[caster].at,
        feet: shape.radiusFeet,
      }),
    ),
};
export type Around = Readonly<{ at: Point; feet: number }>;
export const isInside = (point: Point, { at, feet }: Around) =>
  point.every((one, axis) => Math.abs(one - at[axis]) <= feet);
const STOPS = {
  non_initial_creatures_and_objects_through_emanation: "travel",
  level_3_or_lower_spell_casting_through_or_effects_extending_into_emanation:
    "spells",
} as const;
entries.block_travel = {
  fields: Schema.Struct({
    kind: only("block_travel"),
    scope: only(...(Object.keys(STOPS) as (keyof typeof STOPS)[])),
  }),
  tells: () => ({ lasts: true }),
  // These words don't say how large the Emanation is. That stands in the unread
  // place of the same rule, so the host has to know both parts together.
  settle: (_, { sheet, area }): Around => ({
    ...{ at: sheet.at, feet: area!.shape.radiusFeet },
  }),
  meanwhile: ({ scope }, around) => [
    {
      ...{ kind: "barrier", around: around as Around },
      stops: STOPS[scope as keyof typeof STOPS],
    },
  ],
};

// ---- Elven Darkvision ----

entries.grant_sense = {
  fields: Schema.Struct({
    ...{ kind: only("grant_sense"), sense: only("darkvision") },
    rangeFeet: Schema.Int,
  }),
  tells: () => ({ lasts: true }),
  meanwhile: ({ rangeFeet }) => [{ kind: "darkvision", feet: rangeFeet }],
};

// ---- Spider Climb ----

entries.grant_speed = {
  fields: Schema.Struct({
    ...{ kind: only("grant_speed"), speedKind: only("climb") },
    feet: Schema.Struct({ kind: only("walk_speed") }),
  }),
  tells: () => ({ lasts: true }),
  meanwhile: () => [{ kind: "climbs" }],
};

// ---- Silence, for a probe ----

entries.area_of_silence = {
  fields: Schema.Struct({
    kind: only("area_of_silence"),
    soundBoundary: only("blocks_creation_and_passage"),
    appliesWhen: only("entirely_inside_area"),
    grantsDamageImmunity: only("thunder"),
    imposesCondition: only("deafened"),
    preventsSpellComponent: only("verbal"),
  }),
  tells: () => ({ lasts: true }),
  meanwhile: () => [{ kind: "condition", condition: "deafened" }],
};
