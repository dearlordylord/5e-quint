// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Result } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { isTableFallResolutionFrame } from "./falling-creature.ts";
import { summonedCreatureIsLeaving } from "./summoned-creatures.ts";

/**
 * The battle without the familiars and other summoned creatures whose stay has
 * ended, once the step that ended it is complete: removing a creature ends the
 * procedures that are open, also those of the creatures that stay. A fall that
 * waits for its landing survives the removal, so it holds up only a creature
 * whose turn it is, because its turn can't pass on yet.
 */
export function battleWithoutLeavingSummonedCreatures(
  state: BattleState,
): BattleState {
  const { interruptStack, subjectResolutionPhase } = state;
  if (
    subjectResolutionPhase.kind === "subjectContinuation" ||
    !interruptStack.every(isTableFallResolutionFrame)
  )
    return state;
  const actorId = currentActorId(state);
  const leaving = [...state.combatants.values()].filter(
    (creature) =>
      summonedCreatureIsLeaving(state, creature) &&
      (interruptStack.length === 0 || creature.combatantId !== actorId),
  );
  return Result.getOrElse(
    removeCombatantsFromBattle({
      state,
      combatantIds: leaving.map(({ combatantId }) => combatantId),
    }),
    () => state,
  );
}
