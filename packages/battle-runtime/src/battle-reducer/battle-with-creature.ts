import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";

/** The battle with the creature in place of its earlier state. */
export function battleWithCreature(
  state: BattleState,
  creature: BattleCreatureState,
): BattleState {
  return {
    ...state,
    combatants: new Map(state.combatants).set(creature.combatantId, creature),
  };
}
