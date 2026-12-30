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
import { touchDeliveryAnswerKinds } from "./target-answer-kinds.ts";

/** The spatial fact a hole asks for, and how many answers it takes. */
function spatialFactRequest(hole: BattleHole) {
  const onlyFact =
    hole.kind === "abilityCheck"
      ? hole.helperReachRequest
      : hole.kind === "spellTargetList" &&
          hole.sphereTargetsFactRequest !== undefined
        ? hole.sphereTargetsFactRequest
        : onlyFactRequest(hole);
  return onlyFact === undefined
    ? { request: factRequestBesideOthers(hole), count: { minItems: 1 } }
    : { request: onlyFact, count: { minItems: 1, maxItems: 1 } };
}

/** The fact that is all a hole takes. */
function onlyFactRequest(hole: BattleHole) {
  if ("sphereFactRequest" in hole) return hole.sphereFactRequest;
  if ("sizeChangeSpaceRequest" in hole) return hole.sizeChangeSpaceRequest;
  if ("meleeAttackerDistanceRequest" in hole)
    return hole.meleeAttackerDistanceRequest;
  if ("noLeapTargetRequest" in hole) return hole.noLeapTargetRequest;
  if ("attachedMonsterReachRequest" in hole)
    return hole.attachedMonsterReachRequest;
  if ("targetRangeFactRequest" in hole) return hole.targetRangeFactRequest;
  if ("linkedEffectSeparation" in hole) {
    return withoutDistanceLimit(hole.linkedEffectSeparation);
  }
  return undefined;
}

/** The fact a hole asks for that others can come with in one answer. */
function factRequestBesideOthers(hole: BattleHole) {
  return "phantasmReachRequest" in hole
    ? hole.phantasmReachRequest
    : chosenTargetFactRequest(hole);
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
  const beside = factsBeside(hole, facts, definitions);
  return {
    ...array,
    ...count,
    ...(beside.length === 0
      ? { items: required }
      : { contains: required, items: { anyOf: [required, ...beside] } }),
  };
}

/** What the answer can say beside the requested fact. */
function factsBeside(
  hole: BattleHole,
  facts: readonly McpOutputSchema[],
  definitions: McpOutputSchema,
): readonly McpOutputSchema[] {
  const ofKinds = (kinds: readonly string[]) =>
    facts.filter((fact) =>
      kinds.some((kind) => hasKind(fact, kind, definitions)),
    );
  return [
    ...(hole.kind === "targetChoice" &&
    hole.targetHearingFactRequest !== undefined
      ? [requestedFactSchema(facts, hole.targetHearingFactRequest, definitions)]
      : []),
    ...(hole.kind === "targetChoice"
      ? ofKinds(touchDeliveryAnswerKinds(hole))
      : []),
    ...(asksForDamageReactionFacts(hole)
      ? ofKinds(["damageSourceWithinReactionRange"])
      : []),
    ...("spellAttackFactRequests" in hole
      ? ofKinds((hole.spellAttackFactRequests ?? []).map(({ kind }) => kind))
      : []),
    ...linksAfterPush(hole).map((request) =>
      requestedFactSchema(facts, request, definitions),
    ),
  ];
}

/** The grapples and linked effects that the push question asks about. */
function linksAfterPush(hole: BattleHole) {
  if (hole.kind !== "targetChoice") return [];
  const { grappleRangeRequests = [], linkedEffectDistanceRequests = [] } =
    hole.pushRequest ?? {};
  return [
    ...grappleRangeRequests,
    ...linkedEffectDistanceRequests.map(withoutDistanceLimit),
  ];
}

/** A linked effect's request as the fact copies it: without its limit. */
function withoutDistanceLimit({
  maxDistanceFeet: _limit,
  ...request
}: Extract<
  BattleHole,
  { readonly linkedEffectSeparation: unknown }
>["linkedEffectSeparation"]) {
  return request;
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
