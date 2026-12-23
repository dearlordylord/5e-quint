import {
  spendAction,
  type ActionEconomySpendError,
} from "@dnd/shared-algebras/action-economy-algebra";
import * as Result from "effect/Result";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";

/**
 * The battle after the creature whose turn it is takes the Dodge action: one
 * of its actions is spent, and it dodges until its next turn starts.
 */
export function battleStateAfterDodgeAction(
  state: BattleState,
  actor: BattleCreatureState,
): Result.Result<BattleState, ActionEconomySpendError> {
  return Result.map(
    spendAction(state.currentTurnResources, "dodge"),
    (currentTurnResources) => ({
      ...state,
      currentTurnResources,
      combatants: new Map(state.combatants).set(actor.combatantId, {
        ...actor,
        dodging: true,
      }),
    }),
  );
}
