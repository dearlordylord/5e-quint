// Answers about a spell's targets, and about where Deflect Attacks sends damage,
// that state a fact the question doesn't name yet.
import { Schema } from "effect";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Answer } from "./damage-reaction-table.test-support.ts";

const SpellTargetFillSchema = Schema.Struct({
  spatialFacts: Schema.NonEmptyArray(JsonSchema),
});

/**
 * Casts the spell at a willing creature. The question doesn't ask whether the
 * creature is willing (#1357), so a play that uses this says so with
 * `volunteered`.
 */
export const castsAtWilling =
  (targetId: string): Answer =>
  (hole) => {
    const fill = castsAt(targetId)(hole);
    if (fill === undefined) return undefined;
    const [spellTarget] = Schema.decodeUnknownSync(SpellTargetFillSchema)(
      fill,
    ).spatialFacts;
    return {
      ...fill,
      spatialFacts: [
        spellTarget,
        { ...spellTarget, kind: "spellTargetKnownWilling" },
      ],
    };
  };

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

/**
 * Deflect Attacks sends the damage at a creature within 5 feet of the Monk. The
 * question doesn't ask for that distance (#1319).
 */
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
