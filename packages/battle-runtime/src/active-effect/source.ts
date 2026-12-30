import type { BattleProcedureExecutionRef, CombatantId } from "../identity.ts";

export type BattleActiveEffectSource = {
  readonly sourceProcedureRef: BattleProcedureExecutionRef;
  readonly sourceCombatantId: CombatantId;
};

/** Whether both come from the same procedure of the same creature. */
export function activeEffectSourceMatches(
  effect: BattleActiveEffectSource,
  source: BattleActiveEffectSource,
): boolean {
  return (
    effect.sourceProcedureRef === source.sourceProcedureRef &&
    effect.sourceCombatantId === source.sourceCombatantId
  );
}

/**
 * Marks an effect that by its own rule doesn't depend on the creature that
 * caused it, so it goes on after that creature has left the battle: a wound, a
 * fire, a magic item's condition, what a potion gives. Whatever asks the table about such an effect
 * must not name its source, which may be gone.
 */
export type OutlivesSource = { readonly outlivesSource: true };

export function activeEffectOutlivesSource(effect: object): boolean {
  return "outlivesSource" in effect && effect.outlivesSource === true;
}
