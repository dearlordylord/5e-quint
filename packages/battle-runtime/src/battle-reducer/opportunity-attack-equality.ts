import { attackExecutionSelectionIdentitiesEqual } from "../battle-action-options.ts";
import type { BattleOpportunityAttackThreatReport } from "../battle-state-execution.ts";
import { sightLineFactsEqual } from "./observer-sight.ts";

/** Whether both name the same reactor, with the same attack or none. */
export function opportunityAttackThreatIdentityEqual(
  left: BattleOpportunityAttackThreatReport,
  right: BattleOpportunityAttackThreatReport,
): boolean {
  if (left.reactorId !== right.reactorId) return false;
  if (left.procedureRef === undefined || right.procedureRef === undefined)
    return left.procedureRef === right.procedureRef;
  return attackExecutionSelectionIdentitiesEqual(left, right);
}

export function opportunityAttackThreatEqual(
  left: BattleOpportunityAttackThreatReport,
  right: BattleOpportunityAttackThreatReport,
): boolean {
  return (
    opportunityAttackThreatIdentityEqual(left, right) &&
    Number(left.distanceFeet) === Number(right.distanceFeet) &&
    left.cover === right.cover &&
    sightLineFactsEqual(left.moverSightFacts, right.moverSightFacts)
  );
}
