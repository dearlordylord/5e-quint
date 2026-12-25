// Answers about a spell's targets, and about where Deflect Attacks sends damage.
import { Schema } from "effect";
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
