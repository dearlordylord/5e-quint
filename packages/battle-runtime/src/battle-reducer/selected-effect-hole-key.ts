import type { BattleEffectExecutionRef } from "../identity.ts";

export function escapeSpellRestraintAbilityCheckHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:escape-spell-restraint:${effectRef}:athletics-check`;
}

export function stanchWoundAbilityCheckHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:stanch-wound:${effectRef}:medicine-check`;
}

export function grantedAreaSaveDamageActionHoleKey(
  effectRef: BattleEffectExecutionRef,
  suffix: string,
): string {
  return `battle:granted-area-save-damage-action:${effectRef}:${suffix}`;
}
