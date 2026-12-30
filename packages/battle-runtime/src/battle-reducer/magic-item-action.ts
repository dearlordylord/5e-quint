import { canSpendAction } from "@dnd/shared-algebras/action-economy-algebra";

import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import {
  combatantCanTakeActions,
  currentActorId,
} from "./creature-state-leaves.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";

/** Whether a creature can take a Magic action now to use a magic item. */
export function creatureCanTakeMagicItemAction(
  state: BattleState,
  creature: BattleCreatureState,
): boolean {
  return (
    creature.combatantId === currentActorId(state) &&
    state.currentTurnStart === "started" &&
    combatantCanTakeActions(state, creature) &&
    canSpendAction(state.currentTurnResources, "magic") &&
    !combatantInsideActiveMagicSuppressionEmanation(state, creature.combatantId)
  );
}
