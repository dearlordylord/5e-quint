// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER
import type { MovementFeet } from "@dnd/shared/types";
import type {
  BoundSupportedAttackActionOption,
  StatBlockAttackStraightMovementRider,
} from "../battle-action-options.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleTargetSpatialFact,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";

/**
 * The attack once its target is known, marked when that target and the
 * attacker's stated move meet its straight-movement rider. The table judges
 * how far the attacker moved straight toward the target immediately before the
 * hit (ASSUMPTIONS A110); with no such fact it made no such move.
 */
export function attackWithSettledStraightMovementRider<
  Attack extends BoundSupportedAttackActionOption,
>(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: Attack;
  readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
}): Attack {
  const { attack } = input;
  if (attack.kind !== "statBlockAttack") return attack;
  const rider = attack.attack.onHit.straightMovementRider;
  return rider !== undefined && straightMovementRiderApplies(input, rider)
    ? { ...attack, straightMovementRiderApplies: true }
    : attack;
}

function straightMovementRiderApplies(
  input: {
    readonly state: BattleState;
    readonly attackerId: CombatantId;
    readonly target: BattleCreatureState;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
  rider: StatBlockAttackStraightMovementRider,
): boolean {
  return (
    creatureSizeIsAtMost(
      combatantEffectiveSize(input.state, input.target),
      rider.targetSizePredicate.maxCreatureSize,
    ) &&
    attackerMovedStraightTowardTarget(
      { ...input, targetId: input.target.combatantId },
      rider.minimumMovementFeet,
    )
  );
}

/** Whether the table states a long enough move (ASSUMPTIONS A110). */
export function attackerMovedStraightTowardTarget(
  input: {
    readonly attackerId: CombatantId;
    readonly targetId: CombatantId;
    readonly targetSpatialFacts: readonly BattleTargetSpatialFact[];
  },
  minimumMovementFeet: MovementFeet,
): boolean {
  return input.targetSpatialFacts.some(
    (fact) =>
      fact.kind === "attackerMovedStraightTowardTarget" &&
      fact.attackerId === input.attackerId &&
      fact.targetId === input.targetId &&
      fact.movedFeet >= minimumMovementFeet,
  );
}
