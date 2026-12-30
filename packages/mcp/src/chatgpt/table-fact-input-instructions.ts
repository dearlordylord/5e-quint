import {
  battleHoleAcceptsNotTaken,
  type BattleHole,
} from "@dnd/battle-runtime";
import { Match } from "effect";
import { touchDeliveryAnswerKinds } from "./target-answer-kinds.ts";
import {
  ACCOMPANIED_TELEPORTATION_INSTRUCTION,
  ALLY_BESIDE_TARGET_INSTRUCTION,
  ATTACK_COVER_INSTRUCTION,
  ATTACK_SIGHT_INSTRUCTION,
  CARRIED_CREATURE_INSTRUCTION,
  CASTER_AMONG_TARGETS_INSTRUCTION,
  CASTER_SIGHT_INSTRUCTION,
  COMPELLED_ROUTE_INSTRUCTION,
  DAMAGE_RELATIONSHIP_INSTRUCTION,
  DAMAGE_TAKEN_REACTION_INSTRUCTION,
  ETHEREAL_PHASE_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  PUSH_REQUEST_INSTRUCTION,
  IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION,
  IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
  KNOWN_WILLING_INSTRUCTION,
  LINKED_EFFECT_INSTRUCTION,
  MOVEMENT_COST_AREA_INSTRUCTION,
  MOVEMENT_FACT_INSTRUCTIONS,
  MOVEMENT_TERRAIN_INSTRUCTION,
  NOT_TAKEN_INSTRUCTION,
  NO_TARGET_INSTRUCTION,
  ILLUSORY_IMAGE_MOVE_INSTRUCTION,
  ILLUSORY_IMAGE_SPOT_INSTRUCTION,
  PHANTASM_REACH_INSTRUCTION,
  OBJECT_CONTACT_INSTRUCTION,
  OBJECT_IGNITION_INSTRUCTION,
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
  SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION,
  SOURCE_TURN_STRIKE_INSTRUCTION,
  SPELL_ADDRESSEE_INSTRUCTION,
  SPELL_CREATED_LIGHT_OVERLAP_INSTRUCTION,
  SPELL_ATTACK_FACTS_INSTRUCTION,
  SPELL_CAST_REACTION_INSTRUCTION,
  SPELL_COVER_INSTRUCTION,
  SECONDARY_DAMAGE_TARGET_INSTRUCTION,
  SPELL_LEAP_INSTRUCTION,
  SPHERE_TARGETS_INSTRUCTION,
  STOPPED_WALK_INSTRUCTION,
  STRAIGHT_MOVEMENT_INSTRUCTION,
  REANIMATED_CREATURES_INSTRUCTION,
  SUMMONED_CREATURE_INSTRUCTION,
  TELEPORT_DESTINATION_INSTRUCTION,
  SUMMONED_CREATURE_ORDERS_INSTRUCTION,
  SUNLIGHT_AREA_INSTRUCTION,
} from "../battle-table-fact-instructions.ts";
import type { AttackTargetRequest } from "./battle-target-fact-schema.ts";

type HelperReachRequest = NonNullable<
  Extract<BattleHole, { readonly kind: "abilityCheck" }>["helperReachRequest"]
>;

/** The facts that only the table knows of a target, a walk or a helper. */
export function tableFactInputInstructions(
  hole: BattleHole,
): readonly string[] {
  return [
    ...requestedFactInstructions(hole),
    ...FACT_INSTRUCTIONS.flatMap(({ applies, instruction }) =>
      applies(hole) ? [instruction] : [],
    ),
  ];
}

/** What a question of any kind can ask of the table beside its own facts. */
const FACT_INSTRUCTIONS: readonly {
  readonly applies: (hole: BattleHole) => boolean;
  readonly instruction: string;
}[] = [
  {
    applies: ({ kind }) => kind === "accompaniedTeleportation",
    instruction: ACCOMPANIED_TELEPORTATION_INSTRUCTION,
  },
  {
    applies: ({ kind }) => kind === "teleportDestination",
    instruction: TELEPORT_DESTINATION_INSTRUCTION,
  },
  {
    applies: ({ kind }) => kind === "simultaneousDamageOrder",
    instruction: SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "damageTakenReactionRequests" in hole &&
      hole.damageTakenReactionRequests !== undefined,
    instruction: DAMAGE_TAKEN_REACTION_INSTRUCTION,
  },
  {
    applies: (hole) => "phantasmReachRequest" in hole,
    instruction: PHANTASM_REACH_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellAreaChoice" && hole.area.kind === "visibleSpotCube",
    instruction: ILLUSORY_IMAGE_SPOT_INSTRUCTION,
  },
  {
    applies: (hole) => "illusoryImageMoveRequest" in hole,
    instruction: ILLUSORY_IMAGE_MOVE_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "attack" in hole &&
      hole.attack !== undefined &&
      "factRequests" in hole.attack &&
      hole.attack.factRequests?.some(
        (request) => "field" in request && request.field === "cover",
      ) === true,
    instruction: ATTACK_COVER_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "spellTargetSpatialFactRequest" in hole &&
      hole.spellTargetSpatialFactRequest?.asksForCover === true,
    instruction: SPELL_COVER_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellTargetList" &&
      hole.requiresCasterAmongTargets === true,
    instruction: CASTER_AMONG_TARGETS_INSTRUCTION,
  },
  {
    applies: (hole) =>
      (hole.kind === "spellAreaChoice" ||
        hole.kind === "summonedCreaturePlacement") &&
      hole.requiresCasterSight === true,
    instruction: CASTER_SIGHT_INSTRUCTION,
  },
  {
    applies: asksWhoSeesWhom,
    instruction: ATTACK_SIGHT_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "spellAttackFactRequests" in hole &&
      hole.spellAttackFactRequests !== undefined,
    instruction: SPELL_ATTACK_FACTS_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "linkedEffectSeparation" in hole ||
      (hole.kind === "targetChoice" &&
        hole.linkedEffectFactRequests !== undefined),
    instruction: LINKED_EFFECT_INSTRUCTION,
  },
  {
    applies: (hole) => "spellCastReactionRequests" in hole,
    instruction: SPELL_CAST_REACTION_INSTRUCTION,
  },
  {
    applies: (hole) => hole.kind === "objectContactTargets",
    instruction: OBJECT_CONTACT_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "objectTargetChoice" &&
      hole.spellObjectTargetSpatialFactRequest?.requiresObjectIgnition === true,
    instruction: OBJECT_IGNITION_INSTRUCTION,
  },
  {
    applies: (hole) => hole.kind === "damageRelationshipDecisions",
    instruction: DAMAGE_RELATIONSHIP_INSTRUCTION,
  },
  {
    applies: (hole) =>
      spellTargetRequest(hole)?.endsReactionIfImpossible === true,
    instruction: IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
  },
  {
    applies: (hole) =>
      (hole.kind === "targetChoice" && asksWhetherWilling(hole)) ||
      (hole.kind === "spellTargetList" &&
        hole.requiresKnownWillingTargets === true),
    instruction: KNOWN_WILLING_INSTRUCTION,
  },
  {
    applies: (hole) =>
      "compelledRoute" in hole && hole.compelledRoute !== undefined,
    instruction: COMPELLED_ROUTE_INSTRUCTION,
  },
  {
    applies: (hole) => "turnEndEtherealPhase" in hole,
    instruction: ETHEREAL_PHASE_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellTargetList" &&
      hole.targetHearingFactRequest !== undefined,
    instruction: SPELL_ADDRESSEE_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellAreaChoice" &&
      hole.area.kind === "pointOrObjectOriginSphere",
    instruction: SUNLIGHT_AREA_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellAreaChoice" && hole.casterMayExcludeAreas === true,
    instruction: MOVEMENT_COST_AREA_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "spellAreaChoice" &&
      hole.spellCreatedLightOverlapChoices !== undefined,
    instruction: SPELL_CREATED_LIGHT_OVERLAP_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "targetChoice" && hole.pushRequest !== undefined,
    instruction: PUSH_REQUEST_INSTRUCTION,
  },
  {
    applies: (hole) =>
      hole.kind === "targetChoice" &&
      hole.visibleSecondaryDamageTargetRequest !== undefined,
    instruction: SECONDARY_DAMAGE_TARGET_INSTRUCTION,
  },
  {
    applies: ({ kind }) => kind === "persistentAreaSourceTurnStrike",
    instruction: SOURCE_TURN_STRIKE_INSTRUCTION,
  },
  {
    applies: (hole) => "sphereTargetsFactRequest" in hole,
    instruction: SPHERE_TARGETS_INSTRUCTION,
  },
  { applies: battleHoleAcceptsNotTaken, instruction: NOT_TAKEN_INSTRUCTION },
  { applies: targetQuestionAcceptsDecline, instruction: NO_TARGET_INSTRUCTION },
  {
    applies: (hole) => hole.kind === "summonedCreaturePlacement",
    instruction: SUMMONED_CREATURE_INSTRUCTION,
  },
  {
    applies: (hole) => hole.kind === "reanimatedCreatures",
    instruction: REANIMATED_CREATURES_INSTRUCTION,
  },
  {
    applies: (hole) => hole.kind === "summonedCreatureOrders",
    instruction: SUMMONED_CREATURE_ORDERS_INSTRUCTION,
  },
];

/** Whether a use that was already chosen can still be declined here, for want of a target. */
export function targetQuestionAcceptsDecline(hole: BattleHole): boolean {
  return hole.kind === "targetChoice" && hole.acceptsDecline === true;
}

/** Whether the table says if the chosen creature is willing. */
function asksWhetherWilling(
  hole: Extract<BattleHole, { readonly kind: "targetChoice" }>,
): boolean {
  const request = hole.spellTargetSpatialFactRequest;
  return (
    request?.requiresKnownWillingTarget === true ||
    request?.asksWhetherTargetIsWilling === true ||
    touchDeliveryAnswerKinds(hole).includes("spellTargetKnownWilling")
  );
}

/** What a spell's question for its targets asks of the table. */
function spellTargetRequest(hole: BattleHole) {
  if (hole.kind === "targetChoice" || hole.kind === "spellTargetAllocation")
    return hole.spellTargetSpatialFactRequest;
  return hole.kind === "objectTargetChoice"
    ? hole.spellObjectTargetSpatialFactRequest
    : undefined;
}

function requestedFactInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind === "movement") return movementFactInstructions(hole);
  if (hole.kind === "abilityCheck")
    return helperReachInstructions(hole.helperReachRequest);
  if ("noLeapTargetRequest" in hole) return [SPELL_LEAP_INSTRUCTION];
  if (hole.kind === "targetChoice")
    return hole.spellLeapTargetSpatialFactRequest === undefined
      ? attackTargetInstructions(hole.attack)
      : [SPELL_LEAP_INSTRUCTION];
  return hole.kind === "targetingSaveInterdictionOutcome" &&
    hole.replacementTargetKind === "attackRoll"
    ? attackTargetInstructions(hole.attack)
    : [];
}

/** Whose reach the walk leaves, where a Reaction stops it, and what it crosses. */
function movementFactInstructions(
  hole: Extract<BattleHole, { readonly kind: "movement" }>,
): readonly string[] {
  return [
    ...(hole.carriedCreature === undefined
      ? []
      : [CARRIED_CREATURE_INSTRUCTION]),
    ...(hole.opportunityAttackReactors.length === 0
      ? []
      : [OPPORTUNITY_ATTACK_REACH_INSTRUCTION]),
    STOPPED_WALK_INSTRUCTION,
    MOVEMENT_TERRAIN_INSTRUCTION,
    ...hole.factRequests.map(({ kind }) => MOVEMENT_FACT_INSTRUCTIONS[kind]),
  ];
}

/** What each optional field of an attack's target question asks of the table. */
const ATTACK_TARGET_FACT_INSTRUCTIONS = [
  ["straightMovementRiderMinimumFeet", STRAIGHT_MOVEMENT_INSTRUCTION],
  ["forcedMovementRider", FORCED_MOVEMENT_INSTRUCTION],
  ["projectileDeflectingEffectRefs", PROJECTILE_DEFLECTION_INSTRUCTION],
  ["endsReactionIfImpossible", IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION],
] as const satisfies readonly (readonly [keyof AttackTargetRequest, string])[];

/** Whether an attack or a spell's attack asks who sees whom. */
function asksWhoSeesWhom(hole: BattleHole): boolean {
  const requests = [
    ...("attack" in hole &&
    hole.attack !== undefined &&
    "factRequests" in hole.attack
      ? (hole.attack.factRequests ?? [])
      : []),
    ...("spellAttackFactRequests" in hole
      ? (hole.spellAttackFactRequests ?? [])
      : []),
  ];
  return requests.some(
    (request) =>
      request.kind === "attackTargetCannotSeeAttacker" ||
      ("field" in request && request.field === "targetSightFacts"),
  );
}

function attackTargetInstructions(
  attack: AttackTargetRequest | undefined,
): readonly string[] {
  return [
    ...ATTACK_TARGET_FACT_INSTRUCTIONS.flatMap(([field, instruction]) =>
      attack?.[field] === undefined ? [] : [instruction],
    ),
    ...(attack?.factRequests?.some(
      ({ kind }) => kind === "attackerAllyWithin5FeetOfTarget",
    ) === true
      ? [ALLY_BESIDE_TARGET_INSTRUCTION]
      : []),
  ];
}

function helperReachInstructions(
  request: HelperReachRequest | undefined,
): readonly string[] {
  if (request === undefined) return [];
  const { actorId, targetId } = request;
  const closeEnough = Match.value(request).pipe(
    Match.discriminatorsExhaustive("kind")({
      monsterDetacherWithin5Feet: () =>
        `within 5 feet of the attached monster ${targetId}`,
      woundStancherWithin5Feet: () =>
        `within 5 feet of the wounded ${targetId}`,
      spellRestraintEscapeActorWithinTargetReach: () =>
        `within reach of the restrained ${targetId}`,
    }),
  );
  return [
    `Supply exactly one spatialFacts entry matching helperReachRequest, confirming that ${actorId} is ${closeEnough}. Without that it can't make the check.`,
  ];
}
