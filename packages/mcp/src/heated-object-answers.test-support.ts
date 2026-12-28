// What the table answers about the object that Heat Metal heats, Light lights or
// Remove Curse touches.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

/** Chooses an object, about which the question names the fact it needs. */
export const choosesObject =
  (objectId: string): Answer =>
  (hole) =>
    hole.kind === "objectTargetChoice"
      ? {
          value: objectId,
          spatialFacts: [
            {
              ...Schema.decodeUnknownSync(
                Schema.Struct({ targetSpatialFactRequest: JsonSchema }),
              )(hole).targetSpatialFactRequest,
              objectId,
            },
          ],
        }
      : undefined;

const LightRequestSchema = Schema.Struct({
  targetSpatialFactRequest: Schema.StructWithRest(
    Schema.Struct({ maxSize: Schema.String }),
    [JsonSchema],
  ),
});

/** Lights a small object that lies about, or this one that somebody carries. */
export const lightsUp =
  (objectId: string, wornOrCarried: Json = { kind: "nobody" }): Answer =>
  (hole) => {
    if (hole.kind !== "objectTargetChoice") return undefined;
    const { maxSize: _limit, ...request } =
      Schema.decodeUnknownSync(LightRequestSchema)(
        hole,
      ).targetSpatialFactRequest;
    return {
      value: objectId,
      spatialFacts: [{ ...request, objectId, size: "small", wornOrCarried }],
    };
  };

const ContactHoleSchema = Schema.Struct({
  objectContact: Schema.Struct({
    sourceCombatantId: Schema.String,
    sourceProcedureRef: Schema.String,
    objectId: Schema.String,
    rangeFeet: Schema.Number,
    requiresObjectWithinRange: Schema.Boolean,
    requestsHoldingOrWearing: Schema.optionalKey(Schema.Boolean),
  }),
});
export type Relation = "holding" | "wearing" | "only touching";

/**
 * This creature touches the metal. The table says how, for `relatedId`, only
 * where the question asks for it.
 */
export const touchesObject =
  (targetId: string, relation: Relation, relatedId = targetId): Answer =>
  (hole) => {
    if (hole.kind !== "objectContactTargets") return undefined;
    const {
      rangeFeet,
      requiresObjectWithinRange,
      requestsHoldingOrWearing,
      ...object
    } = Schema.decodeUnknownSync(ContactHoleSchema)(hole).objectContact;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellObjectPhysicalContact", ...object, targetId },
        ...(requiresObjectWithinRange
          ? [{ kind: "spellObjectWithinSpellRange", ...object, rangeFeet }]
          : []),
        ...(requestsHoldingOrWearing === true && relation !== "only touching"
          ? [
              {
                kind: "spellObjectHoldingOrWearing",
                ...object,
                targetId: relatedId,
                relation,
              },
            ]
          : []),
      ],
    };
  };
