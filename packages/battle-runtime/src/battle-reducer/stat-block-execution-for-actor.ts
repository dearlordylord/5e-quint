import type { BattleCreatureState } from "../battle-state-execution.ts";
import type { StatBlockExecutionState } from "../stat-block-execution-state.ts";
import type { CombatantConditionsBattle } from "./combatant-conditions.ts";
import { combatantActiveDruidWildShape } from "./druid-wild-shape-form-state.ts";

/** The stat block the actor acts with: its own, or its Wild Shape form's. */
export function statBlockExecutionForActor(
  state: CombatantConditionsBattle,
  actor: BattleCreatureState | undefined,
): StatBlockExecutionState | undefined {
  return actor?.origin.kind === "statBlock"
    ? actor.origin.execution
    : combatantActiveDruidWildShape(state, actor)?.admission.execution;
}
