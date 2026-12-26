// How the table answers the target question of a familiar's touch.
import { Schema } from "effect";
import type { Answer } from "./damage-reaction-table.test-support.ts";

const FamiliarTouchHoleSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Struct({
    kind: Schema.Literal("spawnedCompanionTouchSpellTarget"),
    ownerId: Schema.String,
    familiarId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
  requiresKnownWillingTarget: Schema.optionalKey(Schema.Literal(true)),
  asksWhetherTargetIsWilling: Schema.optionalKey(Schema.Literal(true)),
});

/**
 * The familiar delivers the Touch spell to the target, which is willing if
 * the question asks.
 */
export const touchesThroughFamiliar =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "targetChoice") return undefined;
    const {
      requiresKnownWillingTarget,
      asksWhetherTargetIsWilling,
      targetSpatialFactRequest: request,
    } = Schema.decodeUnknownSync(FamiliarTouchHoleSchema)(hole);
    const asksWilling =
      (requiresKnownWillingTarget === true ||
        asksWhetherTargetIsWilling === true) &&
      targetId !== request.ownerId;
    return {
      value: targetId,
      spatialFacts: [
        { ...request, targetId },
        ...(asksWilling
          ? [
              {
                kind: "spellTargetKnownWilling",
                casterId: request.ownerId,
                targetId,
                sourceProcedureRef: request.sourceProcedureRef,
              },
            ]
          : []),
      ],
    };
  };
