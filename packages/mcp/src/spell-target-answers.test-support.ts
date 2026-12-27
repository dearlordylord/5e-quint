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

/** Dispel Magic aimed at a creature in range, or at the first spell on offer. */
export const dispelsOn =
  (
    targetId: string,
    aim: "combatant" | "magicalEffect" = "combatant",
  ): Answer =>
  (hole) => {
    if (!Schema.is(DispelHoleSchema)(hole)) return undefined;
    const target = hole.choices.find(
      ({ kind, combatantId = targetId }) =>
        kind === aim && combatantId === targetId,
    );
    return {
      value: target,
      spatialFacts: [{ ...hole.targetSpatialFactRequest, target }],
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
