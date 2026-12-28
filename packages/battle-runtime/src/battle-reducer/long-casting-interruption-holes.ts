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
export function longCastingInterruptionHoles(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
) {
  const hole = spellCastReactionFactsHole({
    state,
    casterId: actorId,
    invocation,
    reactors: spellCastInterruptionReactionCapableReactors(state),
  });
  return hole === null ? ([] as const) : ([hole] as const);
}
