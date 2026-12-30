// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELL_INVOCATION_UNRESTRICTED
// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-SPELLCASTING-LONG-CASTING-TIME-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.spell-invocation.unrestricted
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.SPELLCASTING_LONG_CASTING_TIME
import { Option } from "effect";
import type {
  BattleExecutableSpellInvocation,
  BattleState,
  BattleConcentration,
} from "../battle-state-execution.ts";
import type { CombatantId, StatBlockSpellInvocationRef } from "../identity.ts";
import type { LongCastingTime } from "../procedure-execution/spell-rule-facts.ts";
import { isLongCastingReadyToComplete } from "./long-casting-progress.ts";

/**
 * The Stat Block invocation a casting belongs to: one procedure can be listed
 * under several, each with its own uses. A character's casting has none, since
 * its procedure already names the spell and the slot it spends.
 */
export function statBlockInvocationRefOf(
  invocation: BattleExecutableSpellInvocation,
): StatBlockSpellInvocationRef | undefined {
  const source = invocation.spellRuleFacts.castingSource;
  return source.tag === "statBlock" ? source.invocationRef : undefined;
}

export function sameInvocationRef(
  left: StatBlockSpellInvocationRef | undefined,
  right: StatBlockSpellInvocationRef | undefined,
): boolean {
  if (left === undefined || right === undefined) return left === right;
  return (
    left.procedureRef === right.procedureRef &&
    left.groupOrdinal === right.groupOrdinal &&
    left.invocationOrdinal === right.invocationOrdinal
  );
}

/** The casting time of an invocation that takes a minute or more to cast. */
export function invocationLongCastingTime(
  invocation: BattleExecutableSpellInvocation,
): Option.Option<LongCastingTime> {
  return Option.fromUndefinedOr(invocation.spellRuleFacts.longCastingTime);
}

/** A pending cast belongs to one admitted child procedure, not just its listed spell. */
export function longCastingConcentrationForInvocation(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
):
  | Extract<BattleConcentration, { readonly effectKind: "castingSpell" }>
  | undefined {
  const concentration = state.combatants.get(actorId)?.concentration;
  if (concentration?.effectKind !== "castingSpell") return undefined;
  return concentration.sourceProcedureRef === invocation.sourceProcedureRef &&
    sameInvocationRef(
      concentration.invocationRef,
      statBlockInvocationRefOf(invocation),
    )
    ? concentration
    : undefined;
}

export function longCastingCompletionResource(
  state: BattleState,
  actorId: CombatantId,
  invocation: BattleExecutableSpellInvocation,
): Option.Option<{ readonly kind: "alreadySpent" }> {
  const concentration = longCastingConcentrationForInvocation(
    state,
    actorId,
    invocation,
  );
  return concentration !== undefined &&
    isLongCastingReadyToComplete(concentration.progress, state.initiative.round)
    ? Option.some({ kind: "alreadySpent" as const })
    : Option.none();
}
