// What the table answers when a spell's attack is aimed at an object.
import { Schema } from "effect";
import type {
  Answer,
  Json,
} from "./damage-reaction-prepared-answers.test-support.ts";

const ObjectTargetHoleSchema = Schema.Struct({
  spellObjectTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
    rangeFeet: Schema.Number,
    requiresObjectIgnition: Schema.optionalKey(Schema.Boolean),
  }),
});

/** What the table says of the object that a spell can set on fire, if it is asked. */
export const ignitionIfAsked = (
  hole: Json,
  objectId: string,
  disposition: "flammableUnattended" | "notFlammable",
): readonly Json[] => {
  const {
    spellObjectTargetSpatialFactRequest: {
      casterId,
      sourceProcedureRef,
      requiresObjectIgnition,
    },
  } = Schema.decodeUnknownSync(ObjectTargetHoleSchema)(hole);
  return requiresObjectIgnition === true
    ? [
        {
          kind: "spellObjectIgnition",
          casterId,
          sourceProcedureRef,
          objectId,
          disposition: { kind: disposition },
        },
      ]
    : [];
};

/** Chooses a door of dry wood in reach of the spell attack, or where `place` puts it. */
export const castsAtDoor =
  (place: { readonly cover?: string } = {}): Answer =>
  (hole) => {
    if (hole.kind !== "objectTargetChoice") return undefined;
    const { spellObjectTargetSpatialFactRequest: asked } =
      Schema.decodeUnknownSync(ObjectTargetHoleSchema)(hole);
    const { casterId, sourceProcedureRef, rangeFeet } = asked;
    const aboutDoor = { casterId, sourceProcedureRef, objectId: "door" };
    return {
      value: "door",
      spatialFacts: [
        {
          kind: "spellObjectTarget",
          ...aboutDoor,
          rangeFeet,
          distanceFeet: 30,
          armorClass: 15,
          damageDisposition: { kind: "hitPoints", hitPoints: 18 },
          ...place,
        },
        {
          kind: "spellObjectTargetSight",
          ...aboutDoor,
          attackerCanSeeObject: true,
        },
        {
          kind: "rangedAttackEnemyProximity",
          attackerId: casterId,
          procedureRef: sourceProcedureRef,
          enemies: [],
        },
        ...ignitionIfAsked(hole, "door", "flammableUnattended"),
      ],
    };
  };
