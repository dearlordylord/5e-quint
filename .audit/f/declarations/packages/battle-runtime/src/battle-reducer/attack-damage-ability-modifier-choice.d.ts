import type { SupportedAttackActionOption } from "../battle-action-options.ts";
import type { BattleRolledDiceFill } from "../battle-state-execution.ts";
import type { AbilityModifier } from "@dnd/shared/types";
import type { BattleProcedureExecutionRef } from "../identity.ts";
export declare const ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_SELECTIONS: readonly [
  "apply",
  "decline",
];
export type AttackDamageAbilityModifierChoiceSelection =
  (typeof ATTACK_DAMAGE_ABILITY_MODIFIER_CHOICE_SELECTIONS)[number];
export type AttackDamageAbilityModifierChoiceFill = {
  readonly procedureRef: BattleProcedureExecutionRef;
  readonly selection: AttackDamageAbilityModifierChoiceSelection;
};
export type AttackDamageAbilityModifierChoiceProcedureRefs = readonly [
  BattleProcedureExecutionRef,
  ...BattleProcedureExecutionRef[],
];
export type AttackDamageAbilityModifierChoice = {
  readonly procedureRefs: AttackDamageAbilityModifierChoiceProcedureRefs;
  readonly appliedDamageAbilityModifier: AbilityModifier;
  readonly declinedDamageAbilityModifier: AbilityModifier;
};
export declare function attackDamageAbilityModifierChoiceProcedureRefs(
  procedureRefs: readonly BattleProcedureExecutionRef[],
): AttackDamageAbilityModifierChoiceProcedureRefs | null;
export type AttackDamageAbilityModifierChoiceResolution =
  | {
      readonly tag: "notOffered";
    }
  | {
      readonly tag: "missingSelection";
    }
  | {
      readonly tag: "ineligibleSelection";
    }
  | {
      readonly tag: "selected";
      readonly choice: AttackDamageAbilityModifierChoice;
      readonly fill: AttackDamageAbilityModifierChoiceFill;
    };
export type ResolvedAttackDamageAbilityModifierChoice = Extract<
  AttackDamageAbilityModifierChoiceResolution,
  {
    readonly tag: "notOffered" | "selected";
  }
>;
export declare function resolveAttackDamageAbilityModifierChoice(
  attack: SupportedAttackActionOption,
  damageRoll: BattleRolledDiceFill,
): AttackDamageAbilityModifierChoiceResolution;
