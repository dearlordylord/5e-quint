// KERNEL-COVERAGE: runtime-owner BATTLE.FEATURE.ONGOING_CONDITION_IMMUNITY
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.ongoing-feature-condition-immunity
import type { Condition } from "@dnd/shared/types";
import { characterUnitProcedureBindings } from "../character-execution-queries.ts";
import type {
  BattleCreatureState,
  BattleState,
  OngoingFeatureSourceKey,
} from "../battle-state-execution.ts";
import { activeOngoingFeatureOccurrencesForCombatant } from "./creature-state-queries.ts";

function conditionImmunityProfiles(creature: BattleCreatureState) {
  if (creature.origin.kind !== "character") return [];
  return characterUnitProcedureBindings(creature.origin.execution).flatMap(
    ({ procedure }) =>
      procedure.kind === "unitSupportProfile" &&
      typeof procedure.execution === "object" &&
      procedure.execution.kind === "ongoingFeatureConditionImmunity"
        ? [procedure.execution]
        : [],
  );
}

export function conditionApplicationPreventedByOngoingFeatureImmunity(
  state: BattleState,
  target: BattleCreatureState,
  condition: Condition,
): boolean {
  const profiles = conditionImmunityProfiles(target).filter(({ conditions }) =>
    conditions.some((protectedCondition) => protectedCondition === condition),
  );
  if (profiles.length === 0) return false;
  const active = activeOngoingFeatureOccurrencesForCombatant(state, target);
  return profiles.some(({ ongoingFeatureRef }) =>
    active.has(ongoingFeatureRef),
  );
}

export function conditionsEndedOnOngoingFeatureEntry(
  actor: BattleCreatureState,
  occurrenceKey: OngoingFeatureSourceKey,
): readonly Condition[] {
  return conditionImmunityProfiles(actor).flatMap((profile) =>
    profile.ongoingFeatureRef === occurrenceKey ? profile.conditions : [],
  );
}
