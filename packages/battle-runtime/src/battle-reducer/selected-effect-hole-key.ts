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

export function studyPhantasmAbilityCheckHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:study-phantasm:${effectRef}:investigation-check`;
}

export function studyIllusoryImageAbilityCheckHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:study-illusory-image:${effectRef}:check`;
}

export function detachMonsterAbilityCheckHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:detach-monster:${effectRef}:athletics-check`;
}

export function detachMonsterReachFactsHoleKey(
  effectRef: BattleEffectExecutionRef,
): string {
  return `battle:detach-monster:${effectRef}:reach-facts`;
}

export function grantedAreaSaveDamageActionHoleKey(
  effectRef: BattleEffectExecutionRef,
  suffix: string,
): string {
  return `battle:granted-area-save-damage-action:${effectRef}:${suffix}`;
}
