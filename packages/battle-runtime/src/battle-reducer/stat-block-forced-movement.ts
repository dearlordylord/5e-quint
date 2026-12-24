// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT
// A stat block attack's push or pull of its target.
import { movementFeet } from "@dnd/shared/types";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackForcedMovementRider,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleForcedMovementDisposition,
  BattleShovePushOutcome,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { attackTargetDistanceFeet } from "./attack-spatial.ts";
import { endGrapplesAfterStraightAwayPush } from "./creature-state-leaves.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";

type StatBlockAttackHit = {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: StatBlockAttackActionOption;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
};

/**
 * The hit's push or pull, where the table places the target (ASSUMPTIONS
 * A115). A target the attack can't move, or no stated movement, leaves the
 * target where it is. A movement the attack can't make is refused with the
 * target (attack-forced-movement-fact.ts).
 */
export function resolveStatBlockAttackForcedMovement(hit: StatBlockAttackHit): {
  readonly state: BattleState;
  readonly shovePushes: readonly BattleShovePushOutcome[];
} {
  const rider = hit.attack.attack.onHit.forcedMovementRider;
  const disposition = statedForcedMovement(hit);
  if (
    rider === undefined ||
    disposition === undefined ||
    !forcedMovementCanMoveTarget(hit, rider)
  ) {
    return { state: hit.state, shovePushes: [] };
  }
  return {
    state: stateAfterForcedMovement(hit, disposition),
    shovePushes: [{ targetId: hit.target.combatantId, disposition }],
  };
}

function statedForcedMovement(
  hit: StatBlockAttackHit,
): BattleForcedMovementDisposition | undefined {
  for (const fact of hit.targetSpatialFacts) {
    if (
      fact.kind === "attackForcedMovement" &&
      fact.attackerId === hit.attackerId &&
      fact.targetId === hit.target.combatantId
    ) {
      return fact.disposition;
    }
  }
  return undefined;
}

function forcedMovementCanMoveTarget(
  { state, target }: StatBlockAttackHit,
  { targetSizePredicate }: StatBlockAttackForcedMovementRider,
): boolean {
  return (
    targetSizePredicate === undefined ||
    creatureSizeIsAtMost(
      combatantEffectiveSize(state, target),
      targetSizePredicate.maxCreatureSize,
    )
  );
}

/**
 * A push out of a grapple's reach ends it; a pull brings the target closer. A
 * push straight away adds to the distance the table stated for the attack.
 * An attack with no stated distance is refused before it hits.
 */
function stateAfterForcedMovement(
  hit: StatBlockAttackHit,
  disposition: BattleForcedMovementDisposition,
): BattleState {
  if (disposition.kind !== "pushed") return hit.state;
  const { state, attackerId, target, attack, targetSpatialFacts } = hit;
  const distanceBeforeFeet =
    attackTargetDistanceFeet(
      targetSpatialFacts,
      attackerId,
      target.combatantId,
      attack,
    ) ?? 0;
  return endGrapplesAfterStraightAwayPush(
    state,
    attackerId,
    target.combatantId,
    movementFeet(distanceBeforeFeet + disposition.distanceFeet),
  );
}
