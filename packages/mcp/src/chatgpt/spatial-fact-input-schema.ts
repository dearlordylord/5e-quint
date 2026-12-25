// The spatial facts a question asks the table for, as the schema of its answer.
import type { BattleHole, BattleTargetSpatialFact } from "@dnd/battle-runtime";
import {
  jsonSchemaRecord as record,
  jsonSchemaAlternatives as alternatives,
  jsonSchemaHasKind as hasKind,
  resolveLocalSchemaReference,
} from "../json-schema-sharing.ts";
import type { McpOutputSchema } from "../schema-codec.ts";
import { pinFact } from "./battle-target-fact-schema.ts";

/** The spatial fact a hole asks for, and how many answers it takes. */
function spatialFactRequest(hole: BattleHole) {
  const exactly = (n: number) => ({ minItems: n, maxItems: n });
  if ("sphereFactRequest" in hole)
    return { request: hole.sphereFactRequest, count: exactly(1) };
  if ("sizeChangeSpaceRequest" in hole)
    return { request: hole.sizeChangeSpaceRequest, count: exactly(1) };
  if ("meleeAttackerDistanceRequest" in hole)
    return { request: hole.meleeAttackerDistanceRequest, count: exactly(1) };
  if ("noLeapTargetRequest" in hole)
    return { request: hole.noLeapTargetRequest, count: exactly(1) };
  if ("attachedMonsterReachRequest" in hole)
    return { request: hole.attachedMonsterReachRequest, count: exactly(1) };
  if ("linkedEffectSeparation" in hole) {
    const { maxDistanceFeet: _limit, ...request } = hole.linkedEffectSeparation;
    return { request, count: exactly(1) };
  }
  if ("targetRangeFactRequest" in hole)
    return { request: hole.targetRangeFactRequest, count: exactly(1) };
  if (hole.kind === "abilityCheck")
    return { request: hole.helperReachRequest, count: exactly(1) };

  return { request: chosenTargetFactRequest(hole), count: { minItems: 1 } };
}

/** The fact a hole asks for about the target that its answer chooses. */
function chosenTargetFactRequest(hole: BattleHole) {
  if (hole.kind === "targetChoice" && hole.pushRequest !== undefined) {
    const { pusherId, targetId } = hole.pushRequest;
    return {
      kind: "attackForcedMovement",
      attackerId: pusherId,
      targetId,
    } as const;
  }
  if (
    hole.kind === "targetChoice" &&
    hole.visibleSecondaryDamageTargetRequest !== undefined
  ) {
    const { rangeFromOriginalTargetFeet: _limit, ...request } =
      hole.visibleSecondaryDamageTargetRequest;
    return request;
  }
  if (
    !("targetSpatialFactRequest" in hole) ||
    hole.targetSpatialFactRequest === undefined
  )
    return undefined;
  // The largest size is a limit on the fact, not a part of it.
  const { maxSize: _limit, ...request } = {
    maxSize: undefined,
    ...hole.targetSpatialFactRequest,
  };
  return request;
}

type SpatialFactRequest = {
  readonly kind:
    | BattleTargetSpatialFact["kind"]
    | "ongoingSpellTargetWithinRange";
};

/** The fact schemas that answer a request, each field it states pinned. */
export function requestedFactSchema(
  facts: readonly McpOutputSchema[],
  request: SpatialFactRequest,
  definitions: McpOutputSchema,
): McpOutputSchema {
  const requested = facts.filter((fact) =>
    hasKind(fact, request.kind, definitions),
  );
  if (requested.length === 0)
    throw new Error(
      "The canonical spatial fill must contain its requested fact.",
    );
  return { anyOf: requested.map((fact) => pinFact(fact, request)) };
}

/** The `spatialFacts` that answer a hole's request, if it makes one. */
export function requestedSpatialFacts(
  schema: McpOutputSchema,
  hole: BattleHole,
  definitions: McpOutputSchema,
): McpOutputSchema | undefined {
  if ("spellCastReactionRequests" in hole)
    return castReactionFacts(
      resolveLocalSchemaReference(schema, definitions),
      hole.spellCastReactionRequests,
      definitions,
    );
  // An attack's target schema already has its facts.
  if (hole.kind === "targetChoice" && hole.attack !== undefined)
    return undefined;
  const { request, count } = spatialFactRequest(hole);
  if (request === undefined) return undefined;
  const array = resolveLocalSchemaReference(schema, definitions);
  const facts = alternatives(record(array.items), definitions);
  const required = requestedFactSchema(facts, request, definitions);
  const beside = [
    ...(hole.kind === "targetChoice" &&
    hole.targetHearingFactRequest !== undefined
      ? [requestedFactSchema(facts, hole.targetHearingFactRequest, definitions)]
      : []),
    ...(asksForDamageReactionFacts(hole)
      ? facts.filter((fact) =>
          hasKind(fact, "damageSourceWithinReactionRange", definitions),
        )
      : []),
    ...("spellAttackFactRequests" in hole
      ? facts.filter((fact) =>
          hole.spellAttackFactRequests?.some(({ kind }) =>
            hasKind(fact, kind, definitions),
          ),
        )
      : []),
  ];
  return {
    ...array,
    ...count,
    ...(beside.length === 0
      ? { items: required }
      : { contains: required, items: { anyOf: [required, ...beside] } }),
  };
}

/** Who is near enough to react to a casting, which can be nobody. */
function castReactionFacts(
  array: McpOutputSchema,
  requests: Extract<
    BattleHole,
    { readonly spellCastReactionRequests: unknown }
  >["spellCastReactionRequests"],
  definitions: McpOutputSchema,
): McpOutputSchema {
  const facts = alternatives(record(array.items), definitions);
  return {
    ...array,
    maxItems: requests.length,
    items: {
      anyOf: requests.map(({ requiresVisibleCaster: _asked, ...request }) =>
        requestedFactSchema(facts, request, definitions),
      ),
    },
  };
}

/**
 * Whether a creature hit by this target's damage could react to it, so its
 * Reaction facts go beside the target's own fact.
 */
const asksForDamageReactionFacts = (hole: BattleHole): boolean =>
  "damageTakenReactionRequests" in hole &&
  hole.damageTakenReactionRequests !== undefined;
