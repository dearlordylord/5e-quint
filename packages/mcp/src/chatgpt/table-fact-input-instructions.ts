import type { BattleHole } from "@dnd/battle-runtime";
import { Match } from "effect";
import {
  DAMAGE_TAKEN_REACTION_INSTRUCTION,
  FORCED_MOVEMENT_INSTRUCTION,
  PROJECTILE_DEFLECTION_INSTRUCTION,
  STOPPED_WALK_INSTRUCTION,
  STRAIGHT_MOVEMENT_INSTRUCTION,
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
    ...("damageTakenReactionRequests" in hole &&
    hole.damageTakenReactionRequests !== undefined
      ? [DAMAGE_TAKEN_REACTION_INSTRUCTION]
      : []),
  ];
}

function requestedFactInstructions(hole: BattleHole): readonly string[] {
  if (hole.kind === "movement") return [STOPPED_WALK_INSTRUCTION];
  if (hole.kind === "abilityCheck")
    return helperReachInstructions(hole.helperReachRequest);
  if (hole.kind === "targetChoice")
    return attackTargetInstructions(hole.attack);
  return hole.kind === "targetingSaveInterdictionOutcome" &&
    hole.replacementTargetKind === "attackRoll"
    ? attackTargetInstructions(hole.attack)
    : [];
}

function attackTargetInstructions(
  attack: AttackTargetRequest | undefined,
): readonly string[] {
  return [
    ...(attack?.straightMovementRiderMinimumFeet === undefined
      ? []
      : [STRAIGHT_MOVEMENT_INSTRUCTION]),
    ...(attack?.forcedMovementRider === undefined
      ? []
      : [FORCED_MOVEMENT_INSTRUCTION]),
    ...(attack?.projectileDeflectingEffectRefs === undefined
      ? []
      : [PROJECTILE_DEFLECTION_INSTRUCTION]),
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
