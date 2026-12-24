// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-creature-size-change
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CREATURE_SIZE_CHANGE_LIFECYCLE
import type { BattleState } from "../battle-state-execution.ts";
import { allocateBattleEffectExecutionRefForCreature } from "../effect-execution-ref.ts";
import type { CombatantId } from "../identity.ts";
import { replaceTargetActiveEffectsEndingDisplacedConcentrations } from "./active-effect-replacement.ts";
import {
  activeEffectsWithCreatureSizeChangeReplaced,
  type SpellCreatureSizeChangeEffect,
} from "./creature-size-change-effects.ts";

/**
 * Enlarges or reduces a creature. A size change already on it ends, and so does
 * the Concentration that kept that one going (ASSUMPTIONS A49).
 */
export function battleStateWithCreatureSizeChange(
  state: BattleState,
  targetId: CombatantId,
  effect: Omit<SpellCreatureSizeChangeEffect, "effectRef">,
): BattleState {
  const target = state.combatants.get(targetId);
  if (target === undefined) return state;
  const allocation = allocateBattleEffectExecutionRefForCreature({
    owner: target,
  });
  const replacement = activeEffectsWithCreatureSizeChangeReplaced(
    allocation.owner.activeEffects,
    { ...effect, effectRef: allocation.effectRef },
  );
  return replaceTargetActiveEffectsEndingDisplacedConcentrations(
    {
      ...state,
      combatants: new Map(state.combatants).set(targetId, allocation.owner),
    },
    targetId,
    replacement.activeEffects,
    replacement.displacedEffects,
  );
}
