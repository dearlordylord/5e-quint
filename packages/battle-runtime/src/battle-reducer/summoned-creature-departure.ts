// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Result } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { summonedCreatureIsLeaving } from "./summoned-creatures.ts";

/**
 * The battle without the summoned creatures whose stay has ended. The rest of
 * a spell then passes them over. One whose turn it is goes with the end of that
 * turn, which comes once the open procedure is over. When nobody is left to take
 * a turn, it stays.
 */
export function battleWithoutLeavingSummonedCreatures(
  state: BattleState,
): BattleState {
  const actorId = currentActorId(state);
  const leaving = [...state.combatants.values()].filter(
    (creature) =>
      creature.combatantId !== actorId &&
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
