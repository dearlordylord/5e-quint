// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-turn-start-poison-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_START_POISON_AREA
//
// Whether an effect keeps the creature whose turn it is from actions and Bonus
// Actions. RAW: .references/srd-5.2.1/spells.md, "Stinking Cloud": "While
// Poisoned in this way, the creature can't take an action or a Bonus Action."
// The bar follows the condition, so it lifts as soon as the condition ends or
// the creature becomes immune to it.
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import { withActionAndBonusActionBarred } from "@dnd/shared-algebras/action-economy-algebra";
import type {
  BattleCreatureState,
  BattleState,
} from "../battle-state-execution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { combatantConditions } from "./combatant-conditions.ts";

function actionAndBonusActionBarred(
  state: BattleState,
  creature: BattleCreatureState,
): boolean {
  const conditions = combatantConditions(state, creature);
  return creature.activeEffects.some(
    (effect) =>
      effect.kind === "condition" &&
      effect.turnRestriction?.kind === "noActionOrBonusAction" &&
      effect.conditions.some((condition) =>
        hasCondition(conditions, condition),
      ),
  );
}

export function battleStateWithReconciledActionBar(
  state: BattleState,
): BattleState {
  const actor = state.combatants.get(currentActorId(state));
  const currentTurnResources = withActionAndBonusActionBarred(
    state.currentTurnResources,
    actor !== undefined && actionAndBonusActionBarred(state, actor),
  );
  return currentTurnResources === state.currentTurnResources
    ? state
    : { ...state, currentTurnResources };
}
