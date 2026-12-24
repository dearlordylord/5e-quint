// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.WOUND_ON_HIT
// The action to stanch a wound, by the wounded creature or by one within 5 feet
// of it (ASSUMPTIONS A124).
import { spendUnlistedAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import type {
  BattleAbilityCheckSpatialFact,
  BattleResolutionResult,
  StanchWoundBattleResolutionInput,
} from "../battle-state-execution.ts";
import { abilityCheckFill } from "./attack-resolution.ts";
import { stanchWoundSkillCheck } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";
import { battleWithWoundClosed, stanchableWounds } from "./wounds.ts";

export function resolveStanchWound(
  input: StanchWoundBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { actorId, targetId, effectRef } = subject;
  const wound = stanchableWounds(state.combatants.get(targetId)).find(
    (candidate) => candidate.effectRef === effectRef,
  );
  if (wound === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "The wound can no longer be stanched.",
    );
  }
  const { hole, stateAfterCheck } = stanchWoundSkillCheck(state, wound, {
    actorId,
    targetId,
  });
  const check = abilityCheckFill(input, fills, hole.holeId, "Stanch wound");
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.value === undefined) {
    return needsHolesResult(state, subject, [hole]);
  }
  const { value, spatialFacts = [] } = check.value;
  if (!stancherCanReach(subject, spatialFacts)) {
    return invalidResult(
      state,
      "invalidFill",
      "A creature that stanches another's wound must be within 5 feet of it by table-supplied fact.",
    );
  }
  const spent = spendUnlistedAction(state.currentTurnResources);
  if (Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Stanching a wound is no longer available for the current actor.",
    );
  }
  const afterCheck = {
    ...stateAfterCheck,
    currentTurnResources: spent.success,
  };
  return resolvedResult(
    value.total >= wound.stanchCheck.dc
      ? battleWithWoundClosed(afterCheck, targetId, wound)
      : afterCheck,
  );
}

function stancherCanReach(
  { actorId, targetId }: StanchWoundBattleResolutionInput["subject"],
  spatialFacts: readonly BattleAbilityCheckSpatialFact[],
): boolean {
  return (
    actorId === targetId ||
    spatialFacts.some(
      (fact) =>
        fact.kind === "woundStancherWithin5Feet" &&
        fact.actorId === actorId &&
        fact.targetId === targetId,
    )
  );
}
