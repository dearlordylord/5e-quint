import { attackExecutionSelectionIdentitiesEqual } from "../battle-action-options.ts";
import type { BattleOpportunityAttackThreat } from "../battle-state-execution.ts";
import type { ObserverSightLineFacts } from "./observer-sight.ts";

export function opportunityAttackThreatIdentityEqual(
  left: BattleOpportunityAttackThreat,
  right: BattleOpportunityAttackThreat,
): boolean {
  return (
    left.reactorId === right.reactorId &&
    attackExecutionSelectionIdentitiesEqual(left, right)
  );
}

export function opportunityAttackThreatEqual(
  left: BattleOpportunityAttackThreat,
  right: BattleOpportunityAttackThreat,
): boolean {
  return (
    opportunityAttackThreatIdentityEqual(left, right) &&
    Number(left.distanceFeet) === Number(right.distanceFeet) &&
    left.cover === right.cover &&
    sightLineFactsEqual(left.moverSightFacts, right.moverSightFacts)
  );
}

function sightLineFactsEqual(
  left: ObserverSightLineFacts | undefined,
  right: ObserverSightLineFacts | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.hasSightLine === right.hasSightLine &&
    left.illumination === right.illumination &&
    left.obscuredBy === right.obscuredBy
  );
}
