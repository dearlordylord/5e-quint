// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Result } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { summonedCreatureIsLeaving } from "./summoned-creatures.ts";

/**
 * The battle without the familiars and other summoned creatures whose stay has
 * ended. A removal ends the procedures that are open, also those of the
 * creatures that stay, so it waits until the step that ended the stay is over.
 * A creature that is the only one left stays, since a battle has at least one.
 */
export function battleWithoutLeavingSummonedCreatures(
  state: BattleState,
): BattleState {
  const leaving = [...state.combatants.values()].filter((creature) =>
    summonedCreatureIsLeaving(state, creature),
  );
  return Result.getOrElse(
    removeCombatantsFromBattle({
      state,
      combatantIds: leaving.map(({ combatantId }) => combatantId),
    }),
    () => state,
  );
}
