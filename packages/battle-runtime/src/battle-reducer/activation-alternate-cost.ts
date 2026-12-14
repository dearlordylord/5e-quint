// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.activation-alternate-cost
import * as Result from "effect/Result";

import type { BattleCreatureState } from "../battle-state-execution.ts";
import {
  characterBattleResourceIsPointPool,
  resourceHasUsesRemaining,
  spendCharacterPointPoolResource,
  type CharacterBattleActivationAlternateCost,
  type CharacterBattleResourceState,
} from "../character-battle-resource-execution.ts";

/**
 * The alternate cost the actor can pay to activate the feature that owns this
 * resource: only once the resource has no uses left, and only while the
 * cost's point pool has enough points.
 */
export function affordableActivationAlternateCost(
  actor: BattleCreatureState,
  resource: CharacterBattleResourceState,
): CharacterBattleActivationAlternateCost | undefined {
  if (actor.origin.kind !== "character" || resourceHasUsesRemaining(resource)) {
    return undefined;
  }
  const resources = actor.origin.resources;
  return (actor.origin.activationAlternateCosts ?? []).find(
    (cost) =>
      cost.activationResourcePoolRef === resource.resourcePoolRef &&
      resources.some(
        (candidate) =>
          candidate.resourcePoolRef === cost.pointResourcePoolRef &&
          characterBattleResourceIsPointPool(candidate) &&
          candidate.pointsRemaining >= cost.points,
      ),
  );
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

/** The resources after paying an alternate cost from its point pool. */
export function resourcesAfterActivationAlternateCost(
  resources: readonly CharacterBattleResourceState[],
  cost: CharacterBattleActivationAlternateCost,
): readonly CharacterBattleResourceState[] {
  return resources.map((candidate) => {
    if (candidate.resourcePoolRef !== cost.pointResourcePoolRef) {
      return candidate;
    }
    const spent = spendCharacterPointPoolResource({
      resource: candidate,
      points: cost.points,
    });
    /* v8 ignore next -- @preserve -- affordableActivationAlternateCost admitted a point pool with enough points. */
    return Result.isSuccess(spent) ? spent.success : candidate;
  });
}
