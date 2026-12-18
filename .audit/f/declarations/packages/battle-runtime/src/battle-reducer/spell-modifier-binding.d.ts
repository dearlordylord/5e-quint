import type {
  BattleActiveEffect,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  FixedCostMovementReplacementSpellProcedureExecution,
  GrantedAreaSaveDamageActionSpellProcedureExecution,
  SaveGatedTurnConstraintBundleSpellProcedureExecution,
  TargetingSaveInterdictionSpellProcedureExecution,
  WeaponAttackDamageEnhancementSpellProcedureExecution,
} from "../procedure-execution/spell-procedure-execution.ts";
type EffectOf<Kind extends BattleActiveEffect["kind"]> = Extract<
  BattleActiveEffect,
  {
    readonly kind: Kind;
  }
>;
export type BoundFixedCostMovementReplacementEffect =
  EffectOf<"fixedCostMovementReplacement"> &
    Pick<
      FixedCostMovementReplacementSpellProcedureExecution["activeEffect"],
      "movementCostFeet" | "maxJumpDistanceFeet"
    >;
export declare function boundFixedCostMovementReplacementEffect(
  state: BattleState,
  effect: EffectOf<"fixedCostMovementReplacement">,
): BoundFixedCostMovementReplacementEffect | undefined;
export declare function weaponAttackDamageEnhancementBonus(
  state: BattleState,
  effect: EffectOf<"weaponAttackDamageEnhancement">,
): WeaponAttackDamageEnhancementSpellProcedureExecution["bonus"] | undefined;
type WisdomSave<
  Execution extends {
    readonly ability: "wis";
    readonly dc: unknown;
  },
> = {
  readonly save: Pick<Execution, "ability" | "dc">;
};
export type BoundSaveGatedTurnConstraintBundleEffect =
  EffectOf<"saveGatedTurnConstraintBundle"> &
    WisdomSave<SaveGatedTurnConstraintBundleSpellProcedureExecution> &
    Pick<SaveGatedTurnConstraintBundleSpellProcedureExecution, "constraints">;
export declare function boundSaveGatedTurnConstraintBundleEffect(
  state: BattleState,
  effect: EffectOf<"saveGatedTurnConstraintBundle">,
): BoundSaveGatedTurnConstraintBundleEffect | undefined;
export type BoundTargetingSaveInterdictionEffect =
  EffectOf<"targetingSaveInterdiction"> &
    Pick<
      TargetingSaveInterdictionSpellProcedureExecution["activeEffect"],
      "save"
    >;
export declare function boundTargetingSaveInterdictionEffect(
  state: BattleState,
  effect: EffectOf<"targetingSaveInterdiction">,
): BoundTargetingSaveInterdictionEffect | undefined;
export type BoundGrantedAreaSaveDamageActionEffect =
  EffectOf<"grantedAreaSaveDamageAction"> & {
    readonly save: Pick<
      GrantedAreaSaveDamageActionSpellProcedureExecution,
      "ability" | "dc"
    >;
  } & Pick<
      GrantedAreaSaveDamageActionSpellProcedureExecution,
      "coneLengthFeet" | "damageDice" | "damageDieSize"
    >;
export declare function boundGrantedAreaSaveDamageActionEffect(
  state: BattleState,
  effect: EffectOf<"grantedAreaSaveDamageAction">,
): BoundGrantedAreaSaveDamageActionEffect | undefined;
export {};
