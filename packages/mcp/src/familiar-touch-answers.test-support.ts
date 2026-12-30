// How the table answers the target question of a familiar's touch.
import { Schema } from "effect";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

export const TOUCH_REFUSAL =
  "Companion touch delivery requires a table fact that the familiar can deliver the Touch spell to the selected target.";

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
 * the question asks. Reports what `reports` says.
 */
export const touchesThroughFamiliar =
  (
    targetId: string,
    reports: (hole: Json) => readonly Json[] = () => [],
  ): Answer =>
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
        ...reports(hole),
      ],
    };
  };

/** The familiar is within the range that lets it deliver the touch. */
export const connects: Answer = (hole) =>
  hole.kind === "spawnedCompanionConnection"
    ? { value: { withinRange: true } }
    : undefined;

/** What the question asks the familiar's fact to name. */
export const familiarTouchRequestOf = (hole: unknown) =>
  Schema.decodeUnknownSync(FamiliarTouchHoleSchema)(hole)
    .targetSpatialFactRequest;
