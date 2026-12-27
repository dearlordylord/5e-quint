// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-summoning

import { Result } from "effect";

import type { BattleState } from "../battle-state-execution.ts";
import { removeCombatantsFromBattle } from "./combatant-removal.ts";
import { currentActorId } from "./creature-state-leaves.ts";
import { summonedCreatureIsLeaving } from "./summoned-creatures.ts";

/**
 * The battle without the summoned creatures whose stay has ended, once no
 * procedure is open: removing a creature ends the open ones, also those of the
 * creatures that stay. One whose turn it is goes when that turn passes on. When
 * nobody is left to take a turn, it stays.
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
