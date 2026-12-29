// What the table answers to the saves and the areas of features such as Breath
// Weapon, Land's Aid and Turn Undead.
import { Schema } from "effect";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

const AreaInputSchema = Schema.Struct({
  areaInput: Schema.Struct({ originAnchorId: Schema.String }),
});
const InRangeSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});
const RerollsSchema = Schema.Struct({
  failedSavingThrowRerolls: Schema.Array(
    Schema.Struct({ effectKind: Schema.String, rollerId: Schema.String }),
  ),
});
/** The rerolls the question offers to this creature, all declined. */
const declinedRerolls = (hole: Json, targetId: string) =>
  Schema.is(RerollsSchema)(hole)
    ? hole.failedSavingThrowRerolls
        .filter(({ rollerId }) => rollerId === targetId)
        .map(({ effectKind }) => ({ kind: "decline", effectKind }))
    : [];

/**
 * The creatures fail or succeed on their saves as listed, and take no reroll.
 * They are in the area or the range that the question asks about.
 */
export const saves =
  (outcomes: Readonly<Record<string, boolean>>): Answer =>
  (hole) => {
    if (hole.kind !== "savingThrowOutcome") return undefined;
    const targetIds = Object.keys(outcomes);
    const value = {
      outcomes: Object.entries(outcomes).map(([targetId, succeeded]) => {
        const rerolls = declinedRerolls(hole, targetId);
        return {
          targetId,
          succeeded,
          d20TestRoll: { tag: "single", naturalD20: succeeded ? 18 : 2 },
          ...(rerolls.length === 0 ? {} : { d20TestRerolls: rerolls }),
        };
      }),
    };
    if (Schema.is(AreaInputSchema)(hole))
      return {
        value: {
          ...value,
          area: {
            originAnchorId: hole.areaInput.originAnchorId,
            affectedTargetIds: targetIds,
          },
        },
      };
    if (Schema.is(InRangeSchema)(hole))
      return {
        value,
        spatialFacts: targetIds.map((targetId) => ({
          ...hole.targetSpatialFactRequest,
          targetId,
        })),
      };
    return { value };
  };

const SphereSchema = Schema.Struct({
  sphereFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});
/** These creatures are in the feature's Sphere. */
export const inSphere =
  (...targetIds: readonly string[]): Answer =>
  (hole) =>
    Schema.is(SphereSchema)(hole)
      ? { spatialFacts: [{ ...hole.sphereFactRequest, targetIds }] }
      : undefined;
