import {
  battleHoleAcceptsNotTaken,
  type BattleHole,
} from "@dnd/battle-runtime";
import { Match } from "effect";
import {
  ALLY_BESIDE_TARGET_INSTRUCTION,
  ATTACKER_SIGHT_INSTRUCTION,
  COMPELLED_ROUTE_INSTRUCTION,
  DAMAGE_RELATIONSHIP_INSTRUCTION,
  DAMAGE_TAKEN_REACTION_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  PUSH_REQUEST_INSTRUCTION,
  IMPOSSIBLE_REACTION_ATTACK_INSTRUCTION,
  IMPOSSIBLE_READIED_SPELL_INSTRUCTION,
  KNOWN_WILLING_INSTRUCTION,
  LINKED_EFFECT_INSTRUCTION,
  MOVEMENT_FACT_INSTRUCTIONS,
  MOVEMENT_TERRAIN_INSTRUCTION,
  NOT_TAKEN_INSTRUCTION,
  NO_TARGET_INSTRUCTION,
  OBJECT_CONTACT_INSTRUCTION,
  OBJECT_IGNITION_INSTRUCTION,
  OPPORTUNITY_ATTACK_REACH_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
  SPELL_ATTACK_FACTS_INSTRUCTION,
  SPELL_CAST_REACTION_INSTRUCTION,
  SECONDARY_DAMAGE_TARGET_INSTRUCTION,
  SPELL_LEAP_INSTRUCTION,
  STOPPED_WALK_INSTRUCTION,
  STRAIGHT_MOVEMENT_INSTRUCTION,
  TARGET_SIGHT_INSTRUCTION,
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
    applies: (hole) =>
      "damageTakenReactionRequests" in hole &&
      hole.damageTakenReactionRequests !== undefined,
    instruction: DAMAGE_TAKEN_REACTION_INSTRUCTION,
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
      (hole.kind === "targetChoice" &&
        (hole.spellTargetSpatialFactRequest?.requiresKnownWillingTarget ===
          true ||
          hole.spellTargetSpatialFactRequest?.asksWhetherTargetIsWilling ===
            true)) ||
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
  { applies: battleHoleAcceptsNotTaken, instruction: NOT_TAKEN_INSTRUCTION },
  { applies: targetQuestionAcceptsDecline, instruction: NO_TARGET_INSTRUCTION },
];

/** Whether a use that was already chosen can still be declined here, for want of a target. */
export function targetQuestionAcceptsDecline(hole: BattleHole): boolean {
  return hole.kind === "targetChoice" && hole.acceptsDecline === true;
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

type FactRequestKind = NonNullable<
  AttackTargetRequest["factRequests"]
>[number]["kind"];

/** How the table answers each fact that the question names by its kind. */
const REQUESTED_FACT_INSTRUCTIONS = {
  attackerAllyWithin5FeetOfTarget: ALLY_BESIDE_TARGET_INSTRUCTION,
  attackTargetDistance: ATTACKER_SIGHT_INSTRUCTION,
  attackTargetCannotSeeAttacker: TARGET_SIGHT_INSTRUCTION,
} as const satisfies Record<FactRequestKind, string>;

function attackTargetInstructions(
  attack: AttackTargetRequest | undefined,
): readonly string[] {
  return [
    ...ATTACK_TARGET_FACT_INSTRUCTIONS.flatMap(([field, instruction]) =>
      attack?.[field] === undefined ? [] : [instruction],
    ),
    ...(attack?.factRequests ?? []).map(
      ({ kind }) => REQUESTED_FACT_INSTRUCTIONS[kind],
    ),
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
