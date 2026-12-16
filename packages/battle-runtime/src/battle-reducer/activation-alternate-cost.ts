// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.activation-alternate-cost
// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.ACTIVATION_ALTERNATE_COST
import * as Result from "effect/Result";

import type { BattleCreatureState } from "../battle-state-execution.ts";
import {
  resourceHasUsesRemaining,
  spendCharacterPointPoolResource,
  type CharacterBattleActivationAlternateCost,
  type CharacterBattlePointPoolResourceState,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";

/** The point pool as it stands after paying an affordable alternate cost. */
export type PaidActivationAlternateCost = {
  readonly paidPointPool: CharacterBattlePointPoolResourceState;
};

/**
 * The alternate cost the actor can pay to activate the feature that owns this
 * resource, already paid from its point pool: only once the resource has no
 * uses left, and only while the pool has enough points.
 */
export function affordableActivationAlternateCost(
  actor: BattleCreatureState,
  resource: CharacterBattleResourceState,
): PaidActivationAlternateCost | undefined {
  if (actor.origin.kind !== "character" || resourceHasUsesRemaining(resource)) {
    return undefined;
  }
  const resources = actor.origin.resources;
  for (const cost of actor.origin.activationAlternateCosts ?? []) {
    if (cost.activationResourcePoolRef !== resource.resourcePoolRef) continue;
    const paidPointPool = pointPoolAfterCost(resources, cost);
    if (paidPointPool !== undefined) return { paidPointPool };
  }
  return undefined;
}

function pointPoolAfterCost(
  resources: readonly CharacterBattleResourceState[],
  cost: CharacterBattleActivationAlternateCost,
): CharacterBattlePointPoolResourceState | undefined {
  const pointPool = resources.find(
    (candidate) => candidate.resourcePoolRef === cost.pointResourcePoolRef,
  );
  if (pointPool === undefined) return undefined;
  const spent = spendCharacterPointPoolResource({
    resource: pointPool,
    points: cost.points,
  });
  return Result.isSuccess(spent) ? spent.success : undefined;
}

/**
 * Whether the actor can pay to activate the feature that owns this resource:
 * with one of its uses, or else with an affordable alternate cost.
 */
export function activationCostIsPayable(
  actor: BattleCreatureState,
  resource: CharacterBattleResourceState,
): boolean {
  return (
    resourceHasUsesRemaining(resource) ||
    affordableActivationAlternateCost(actor, resource) !== undefined
  );
}

/** The resources with the paid point pool in place of the unpaid one. */
export function resourcesAfterActivationAlternateCost(
  resources: readonly CharacterBattleResourceState[],
  paid: PaidActivationAlternateCost,
): readonly CharacterBattleResourceState[] {
  return resources.map((candidate) =>
    candidate.resourcePoolRef === paid.paidPointPool.resourcePoolRef
      ? paid.paidPointPool
      : candidate,
  );
}
