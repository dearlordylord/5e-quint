// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-ATTACK-PROCEDURE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.attack-procedure
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.druid-wild-shape-known-form
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.ATTACK_PROCEDURE BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER BATTLE.STAT_BLOCK.GRAPPLE_ON_HIT
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";

import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  StatBlockAttackActionOption,
  StatBlockAttackHitTargetSizeConditionRider,
} from "../battle-action-options.ts";
import type { CombatantId } from "../identity.ts";
import { creatureSizeIsAtMost } from "../statblock-attack-hit-condition-support.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import { combatantEffectiveSize } from "./druid-wild-shape.ts";
import { battleWithStatBlockAttackGrapple } from "./stat-block-grapple.ts";
import { conditionApplicationPreventedByConditionImmunity } from "./spell-condition-effects-helpers.ts";

/**
 * The battle once the hit's conditions affect the target: a printed one, such
 * as Prone, or a grapple. An attack has at most one of these riders.
 */
export function applyStatBlockAttackHitConditionRiders(input: {
  readonly state: BattleState;
  readonly attackerId: CombatantId;
  readonly target: BattleCreatureState;
  readonly attack: StatBlockAttackActionOption;
}): BattleState {
  const rider = appliedConditionRider(input.attack);
  if (rider === undefined) {
    return battleWithStatBlockAttackGrapple(input);
  }
  const nextTarget = applyStatBlockAttackHitConditionRider(
    input.state,
    input.target,
    rider,
  );
  return nextTarget === input.target
    ? input.state
    : {
        ...input.state,
        combatants: new Map(input.state.combatants).set(
          input.target.combatantId,
          nextTarget,
        ),
      };
}

/** The condition the hit applies: at any hit, or after a straight move. */
function appliedConditionRider(
  attack: StatBlockAttackActionOption,
): StatBlockAttackHitTargetSizeConditionRider | undefined {
  const { conditionRider, straightMovementRider } = attack.attack.onHit;
  return attack.straightMovementRiderApplies === true
    ? straightMovementRider
    : conditionRider;
}

function applyStatBlockAttackHitConditionRider(
  state: BattleState,
  target: BattleCreatureState,
  rider: StatBlockAttackHitTargetSizeConditionRider,
): BattleCreatureState {
  if (
    !creatureSizeIsAtMost(
      combatantEffectiveSize(state, target),
      rider.targetSizePredicate.maxCreatureSize,
    ) ||
    conditionApplicationPreventedByConditionImmunity(
      state,
      target,
      rider.condition,
    )
  ) {
    return target;
  }
  return battleCreatureStateWithKnockOutPreservedConditions(
    target,
    applyCondition(target.standaloneConditions, rider.condition),
  );
}
