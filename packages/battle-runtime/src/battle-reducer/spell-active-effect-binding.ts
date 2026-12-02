import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import { characterRetainedSpellProcedureExecution } from "../character-execution-queries.ts";
import type { SpellProcedureExecution } from "../procedure-execution/spell-procedure-execution.ts";
import type { BattleActiveEffectSource } from "../active-effect/source.ts";
import type { SpellPostDamageRider } from "../procedure-execution/spell-execution-vocabulary.ts";
import { CREATURE_REVEAL_EMISSION_RADIUS_FEET } from "./domain-constants.ts";

export function spellAttackRidersIncludeCreatureRevealPair(
  riders: readonly SpellPostDamageRider[],
): boolean {
  return (
    riders.some(({ kind }) => kind === "invisibleBenefitDenied") &&
    riders.some(
      (rider) =>
        rider.kind === "lightEmission" &&
        rider.emission.kind === "dim" &&
        Number(rider.emission.radiusFeet) ===
          CREATURE_REVEAL_EMISSION_RADIUS_FEET &&
        rider.expiresAt === "endOfCasterNextTurn",
    )
  );
}

export function spellOccurrenceSourceIncludesCreatureRevealPair(
  state: BattleState,
  source: BattleActiveEffectSource,
): boolean {
  const procedure = spellProcedureBoundToOccurrenceSource(state, source);
  return (
    procedure?.procedure === "spellAttackDamage" &&
    spellAttackRidersIncludeCreatureRevealPair(procedure.postDamageRiders)
  );
}

export function spellProcedureBoundToOccurrenceSource(
  state: BattleState,
  source: BattleActiveEffectSource,
): SpellProcedureExecution | undefined {
  const sourceCombatant = state.combatants.get(source.sourceCombatantId);
  return sourceCombatant?.origin.kind === "character"
    ? characterRetainedSpellProcedureExecution(
        sourceCombatant.origin.execution,
        source.sourceProcedureRef,
      )
    : undefined;
}

export function spellProcedureBoundToActiveEffect(
  state: BattleState,
  effect: BattleActiveEffect,
): SpellProcedureExecution | undefined {
  return "sourceProcedureRef" in effect
    ? spellProcedureBoundToOccurrenceSource(state, effect)
    : undefined;
}
