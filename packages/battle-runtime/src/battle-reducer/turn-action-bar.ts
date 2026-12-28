// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-turn-start-poison-area
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.TURN_START_POISON_AREA
//
// What an effect's condition keeps the creature whose turn it is from doing.
// RAW: .references/srd-5.2.1/spells.md, "Stinking Cloud": "While Poisoned in
// this way, the creature can't take an action or a Bonus Action."; classes.md,
// Paladin, "Abjure Foes": "While Frightened in this way, a target can do only
// one of the following on its turns: move, take an action, or take a Bonus
// Action."
// The limit follows the condition: it lifts as soon as the condition ends or
// the creature becomes immune to it, and is back if the immunity ends first
// (ASSUMPTIONS A166).
import { hasCondition } from "@dnd/shared-algebras/conditions-algebra";
import {
  disableMovementActionBonusActionExclusion,
  enableMovementActionBonusActionExclusion,
  withActionAndBonusActionBarred,
} from "@dnd/shared-algebras/action-economy-algebra";
import type {
  BattleCreatureState,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { combatantConditions } from "./combatant-conditions.ts";

export function turnRestrictionInEffect(
  state: BattleState,
  creature: BattleCreatureState,
  restriction: "noActionOrBonusAction" | "moveActionOrBonusAction",
): boolean {
  const conditions = combatantConditions(state, creature);
  return creature.activeEffects.some(
    (effect) =>
      effect.kind === "condition" &&
      effect.turnRestriction?.kind === restriction &&
      effect.conditions.some((condition) =>
        hasCondition(conditions, condition),
      ),
  );
}

/** What the actor has already done this turn counts as its one of the three. */
export function moveActionOrBonusActionTurnResources(
  state: BattleState,
  resources: BattleTurnResources,
  actor: BattleCreatureState | undefined,
): BattleTurnResources {
  return actor !== undefined &&
    turnRestrictionInEffect(state, actor, "moveActionOrBonusAction")
    ? enableMovementActionBonusActionExclusion(
        resources,
        Number(actor.movementSpentFeet) > 0,
      )
    : disableMovementActionBonusActionExclusion(resources);
}

/** What these conditions leave of the resources of the creature's turn. */
export function restrictedTurnResources(
  state: BattleState,
  resources: BattleTurnResources,
  actor: BattleCreatureState | undefined,
): BattleTurnResources {
  return moveActionOrBonusActionTurnResources(
    state,
    withActionAndBonusActionBarred(
      resources,
      actor !== undefined &&
        turnRestrictionInEffect(state, actor, "noActionOrBonusAction"),
    ),
    actor,
  );
}

export function battleStateWithReconciledActionBar(
  state: BattleState,
): BattleState {
  const currentTurnResources = restrictedTurnResources(
    state,
    state.currentTurnResources,
    state.combatants.get(currentActorId(state)),
  );
  return currentTurnResources === state.currentTurnResources
    ? state
    : { ...state, currentTurnResources };
}
