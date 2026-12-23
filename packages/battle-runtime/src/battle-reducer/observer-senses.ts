import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { activeDruidWildShapeForm } from "./druid-wild-shape.ts";
import type { BattleStatBlockRuntimeSense } from "../stat-block-execution-state.ts";

/**
 * The special senses the battle state itself records for a combatant: a Stat
 * Block's senses, or the senses of an active Wild Shape form. A runtime
 * session adds the senses its character features and traits grant.
 */
export function combatantStateSenses(
  state: CombatantConditionsBattle,
  combatant: BattleCreatureState,
): readonly BattleStatBlockRuntimeSense[] {
  if (combatant.origin.kind === "statBlock") {
    return combatant.origin.mechanics.specialSenses;
  }
  return activeDruidWildShapeForm(state, combatant)?.statBlock.senses ?? [];
}
