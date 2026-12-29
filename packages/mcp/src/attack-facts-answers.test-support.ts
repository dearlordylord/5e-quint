// What the table answers to the facts that an attack's target question names.
import { Schema } from "effect";
import {
  attacksFrom,
  reportsAsAsked,
} from "./damage-reaction-answers.test-support.ts";
import type { Answer, Json } from "./damage-reaction-table.test-support.ts";

/** How things stand around the target, which the table tells only if asked. */
export type Around = {
  readonly allies?: readonly string[];
  readonly targetSeesAttacker?: boolean;
  readonly sightLine?: Json;
};

export const AskingAttackSchema = Schema.Struct({
  attack: Schema.Struct({
    actorId: Schema.String,
    factRequests: Schema.optionalKey(
      Schema.NonEmptyArray(
        Schema.Struct({
          kind: Schema.String,
          field: Schema.optionalKey(Schema.String),
        }),
      ),
    ),
  }),
});
export const FactsSchema = Schema.Struct({
  spatialFacts: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});

/** Each fact by its kind, or by the field of the target's distance that is asked. */
export const factsAsked = ({
  factRequests,
}: (typeof AskingAttackSchema.Type)["attack"]): readonly string[] =>
  factRequests?.map(({ kind, field }) => field ?? kind) ?? [];

/** Attacks the target from 5 feet and tells what its question asks. */
export const attacks =
  (targetId: string, around: Around): Answer =>
  (hole) => {
    const fill = attacksFrom(targetId, 5)(hole);
    if (fill === undefined) return undefined;
    const { attack } = Schema.decodeUnknownSync(AskingAttackSchema)(hole);
    const { actorId: attackerId } = attack;
    const asked = factsAsked(attack);
    const [distance, ...others] =
      Schema.decodeUnknownSync(FactsSchema)(fill).spatialFacts;
    return {
      ...fill,
      spatialFacts: [
        {
          ...distance,
          ...(asked.includes("targetSightFacts") && around.sightLine
            ? { targetSightFacts: around.sightLine }
            : {}),
        },
        ...others,
        ...(asked.includes("attackerAllyWithin5FeetOfTarget")
          ? (around.allies ?? []).map((allyId) => ({
              kind: "attackerAllyWithin5FeetOfTarget",
              attackerId,
              targetId,
              allyId,
            }))
          : []),
        ...(asked.includes("attackTargetCannotSeeAttacker") &&
        around.targetSeesAttacker === false
          ? [{ kind: "attackTargetCannotSeeAttacker", attackerId, targetId }]
          : []),
      ],
    };
  };

const SecondTargetSchema = Schema.Struct({
  acceptsDecline: Schema.Literal(true),
  attack: Schema.Unknown,
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** Attacks a second creature near the first, as the use that was chosen asks. */
export const attacksSecond =
  (secondTargetId: string, around: Around = {}): Answer =>
  (hole) => {
    if (!Schema.is(SecondTargetSchema)(hole)) return undefined;
    const fill = attacks(secondTargetId, around)(hole);
    if (fill === undefined) return undefined;
    return {
      ...fill,
      spatialFacts: [
        ...Schema.decodeUnknownSync(FactsSchema)(fill).spatialFacts,
        { ...hole.targetSpatialFactRequest, secondTargetId },
      ],
    };
  };

const RedirectTargetSchema = Schema.Struct({
  label: Schema.Literal("Attack damage reduction redirect target"),
  targetSpatialFactRequest: Schema.Record(Schema.String, Schema.Unknown),
});

/** Deflect Attacks sends the attack's force at this creature. */
export const redirectsAt =
  (targetId: string): Answer =>
  (hole) =>
    Schema.is(RedirectTargetSchema)(hole)
      ? {
          value: targetId,
          spatialFacts: [{ ...hole.targetSpatialFactRequest, targetId }],
        }
      : undefined;

const MarkedTargetSchema = Schema.Struct({
  visibleSecondaryDamageTargetRequest: Schema.Record(
    Schema.String,
    Schema.Unknown,
  ),
  damageTakenReactionRequests: Schema.optionalKey(Schema.Unknown),
});

/** Gives the mark's extra damage to a creature this far from the marked one. */
export const alsoHurts =
  (targetId: string, distanceFeet: number): Answer =>
  (hole) => {
    if (!Schema.is(MarkedTargetSchema)(hole)) return undefined;
    const { rangeFromOriginalTargetFeet: _limit, ...request } =
      hole.visibleSecondaryDamageTargetRequest;
    return {
      value: targetId,
      spatialFacts: [
        {
          ...request,
          targetId,
          distanceFromOriginalTargetFeet: distanceFeet,
        },
        ...(hole.damageTakenReactionRequests === undefined
          ? []
          : reportsAsAsked(hole).filter(
              ({ reactorId }) => reactorId === targetId,
            )),
      ],
    };
  };
