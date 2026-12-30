// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-LONG-CASTING-TIME-001
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_LONG_CASTING_TIME
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
import type {
  BattleExecutableSpellInvocation,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  spellCastInterruptionReactionCapableReactors,
  spellCastReactionFactsHole,
} from "./spell-cast-interruption-reaction-discovery.ts";
import { breakBattleConcentration } from "./damage-apply.ts";
import { longCastingConcentrationForInvocation } from "./long-casting-readiness.ts";

/**
 * Who could react to this Magic action of a long casting. The first one starts
 * the casting and ends the caster's old Concentration, so a creature that the
 * old spell held can react.
 */
export function longCastingInterruptionHoles(
  battle: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
) {
  const state =
    longCastingConcentrationForInvocation(battle, actorId, invocation) ===
    undefined
      ? breakBattleConcentration(battle, actorId)
      : battle;
  const hole = spellCastReactionFactsHole({
    state,
    casterId: actorId,
    invocation,
    reactors: spellCastInterruptionReactionCapableReactors(state),
  });
  return hole === null ? ([] as const) : ([hole] as const);
}
