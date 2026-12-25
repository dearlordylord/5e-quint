// What the table answers about the object that Heat Metal heats.
import { Schema } from "effect";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Answer } from "./damage-reaction-table.test-support.ts";

/** Chooses a metal object, about which the question names the fact it needs. */
export const choosesMetalObject =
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
