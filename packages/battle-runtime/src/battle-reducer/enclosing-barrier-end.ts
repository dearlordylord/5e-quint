// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ENCLOSING_BARRIER
import type { BattleState } from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { replaceTargetActiveEffectsEndingDisplacedConcentrations } from "./active-effect-replacement.ts";
import { isEnclosingBarrierEffect } from "./enclosing-barrier.ts";

/**
 * The battle once the creature is no longer in a barrier: it got out by
 * teleporting, or another barrier takes the place of the first. The spell has
 * nothing left to enclose, so its caster stops concentrating on it.
 */
export function battleWithoutEnclosingBarrier(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const effects = state.combatants.get(creatureId)?.activeEffects ?? [];
  const barriers = effects.filter(isEnclosingBarrierEffect);
  return barriers.length === 0
    ? state
    : replaceTargetActiveEffectsEndingDisplacedConcentrations(
        state,
        creatureId,
        effects.filter((effect) => !isEnclosingBarrierEffect(effect)),
        barriers,
      );
}
