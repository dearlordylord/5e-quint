// What the table answers to the facts that an attack's target question names.
import { Schema } from "effect";
import { attacksFrom } from "./damage-reaction-answers.test-support.ts";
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
      Schema.NonEmptyArray(Schema.Struct({ kind: Schema.String })),
    ),
  }),
});
export const FactsSchema = Schema.Struct({
  spatialFacts: Schema.Array(Schema.Record(Schema.String, Schema.Unknown)),
});

export const kindsAsked = ({
  factRequests,
}: (typeof AskingAttackSchema.Type)["attack"]): readonly string[] =>
  factRequests?.map(({ kind }) => kind) ?? [];

/** Attacks the target from 5 feet and tells what its question asks. */
export const attacks =
  (targetId: string, around: Around): Answer =>
  (hole) => {
    const fill = attacksFrom(targetId, 5)(hole);
    if (fill === undefined) return undefined;
    const { attack } = Schema.decodeUnknownSync(AskingAttackSchema)(hole);
    const { actorId: attackerId } = attack;
    const asked = kindsAsked(attack);
    const [distance, ...others] =
      Schema.decodeUnknownSync(FactsSchema)(fill).spatialFacts;
    return {
      ...fill,
      spatialFacts: [
        {
          ...distance,
          ...(asked.includes("attackTargetDistance") && around.sightLine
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
