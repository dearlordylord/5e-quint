// Answers about a spell's targets, and about where Deflect Attacks sends damage.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Answer } from "./damage-reaction-table.test-support.ts";

const SpellTargetListSchema = Schema.Struct({
  kind: Schema.Literal("spellTargetList"),
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** A spell that asks for a list of targets targets this one creature in range. */
export const castsAtOnly =
  (targetId: string): Answer =>
  (hole) => {
    if (!Schema.is(SpellTargetListSchema)(hole)) return undefined;
    const { casterId, sourceProcedureRef } = hole.spellTargetSpatialFactRequest;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

const DispelHoleSchema = Schema.Struct({
  kind: Schema.Literal("ongoingSpellTargetChoice"),
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
  choices: Schema.Array(
    Schema.Struct({
      kind: Schema.String,
      combatantId: Schema.optionalKey(Schema.String),
      effect: Schema.optionalKey(Schema.Unknown),
    }),
  ),
});

type DispelChoice = (typeof DispelHoleSchema.Type)["choices"][number];

/** Dispel Magic aimed at the one choice of this sort that it offers, in range. */
const dispels =
  (isAimedAt: (choice: DispelChoice) => boolean): Answer =>
  (hole) => {
    if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
    const [target, ...others] = hole.choices.filter(isAimedAt);
    if (target === undefined || others.length > 0)
      throw new Error(`Not one such target: ${JSON.stringify(hole.choices)}`);
    return {
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
    };
  };

export const dispelsOn = (targetId: string): Answer =>
  dispels(({ combatantId }) => combatantId === targetId);

/** Aimed at the spell itself, which has to be the only one there is. */
export const dispelsTheOnlySpell: Answer = dispels(
  ({ kind }) => kind === "magicalEffect",
);

/** The Monk spends a Focus Point to send the deflected damage at a creature. */
export const redirects: Answer = (hole) =>
  hole.label === "Spend a Focus Point to redirect the reduced attack damage?"
    ? { value: "use" }
    : undefined;

/** Deflect Attacks sends the damage at a creature within 5 feet of the Monk. */
export const redirectsAt =
  (monkId: string, targetId: string): Answer =>
  (hole) =>
    hole.label === "Attack damage reduction redirect target"
      ? {
          value: targetId,
          spatialFacts: [
            {
              kind: "meleeRedirectTargetWithin5Feet",
              sourceId: monkId,
              targetId,
            },
          ],
        }
      : undefined;

/** The caster of Dispel Magic aims at a magical effect within its range. */
export const dispelsEffect: Answer = (hole) => {
  if (hole.kind !== "ongoingSpellTargetChoice") return undefined;
  const { choices, targetSpatialFactRequest } = Schema.decodeUnknownSync(
    Schema.Struct({
      choices: Schema.Array(JsonSchema),
      targetSpatialFactRequest: JsonSchema,
    }),
  )(hole);
  const target = choices.find(({ kind }) => kind === "magicalEffect");
  return {
    value: target,
    spatialFacts: [{ ...targetSpatialFactRequest, target }],
  };
};

const CharmHoleSchema = Schema.Struct({
  relationshipFactRequest: JsonSchema,
});

/** The charm is cast on these creatures, which nobody on its side is fighting. */
export const charms =
  (...targetIds: readonly string[]): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { relationshipFactRequest } =
      Schema.decodeUnknownSync(CharmHoleSchema)(hole);
    return {
      value: { targetIds },
      spatialFacts: targetIds.flatMap((targetId) =>
        Schema.decodeUnknownSync(Schema.Array(JsonSchema))(
          castsAtOnly(targetId)(hole)?.spatialFacts,
        ),
      ),
      relationshipFacts: targetIds.map((targetId) => ({
        ...relationshipFactRequest,
        targetId,
        targetIsHostileToCaster: false,
      })),
    };
  };
