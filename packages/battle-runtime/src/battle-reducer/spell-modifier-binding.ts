import type { PositiveInteger } from "@dnd/shared/types";
import type {
  BattleActiveEffect,
  BattleGrantedAreaSaveDamageActionArea,
  BattleGrantedAreaSaveDamageActionDamageRollHole,
  BattleState,
} from "../battle-state-execution.ts";
import type {
  FixedCostMovementReplacementSpellProcedureExecution,
  GrantedAreaSaveDamageActionSpellProcedureExecution,
  SaveGatedRolledTurnBehaviorSpellProcedureExecution,
  SaveGatedTurnConstraintBundleSpellProcedureExecution,
  TargetingSaveInterdictionSpellProcedureExecution,
  WeaponAttackDamageEnhancementSpellProcedureExecution,
} from "../procedure-execution/spell-procedure-execution.ts";
import { spellProcedureBoundToActiveEffect } from "./spell-active-effect-binding.ts";

type EffectOf<Kind extends BattleActiveEffect["kind"]> = Extract<
  BattleActiveEffect,
  { readonly kind: Kind }
>;

export type BoundFixedCostMovementReplacementEffect =
  EffectOf<"fixedCostMovementReplacement"> &
    Pick<
      FixedCostMovementReplacementSpellProcedureExecution["activeEffect"],
      "movementCostFeet" | "maxJumpDistanceFeet"
    >;

export function boundFixedCostMovementReplacementEffect(
  state: BattleState,
  effect: EffectOf<"fixedCostMovementReplacement">,
): BoundFixedCostMovementReplacementEffect | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return facts?.procedure === "fixedCostMovementReplacement"
    ? {
        ...effect,
        movementCostFeet: facts.activeEffect.movementCostFeet,
        maxJumpDistanceFeet: facts.activeEffect.maxJumpDistanceFeet,
      }
    : undefined;
}

export function weaponAttackDamageEnhancementBonus(
  state: BattleState,
  effect: EffectOf<"weaponAttackDamageEnhancement">,
): WeaponAttackDamageEnhancementSpellProcedureExecution["bonus"] | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return facts?.procedure === "weaponAttackDamageEnhancement"
    ? facts.bonus
    : undefined;
}

type WisdomSave<
  Execution extends { readonly ability: "wis"; readonly dc: unknown },
> = {
  readonly save: Pick<Execution, "ability" | "dc">;
};

export type BoundSaveGatedTurnConstraintBundleEffect =
  EffectOf<"saveGatedTurnConstraintBundle"> &
    WisdomSave<SaveGatedTurnConstraintBundleSpellProcedureExecution> &
    Pick<SaveGatedTurnConstraintBundleSpellProcedureExecution, "constraints">;

export function boundSaveGatedTurnConstraintBundleEffect(
  state: BattleState,
  effect: EffectOf<"saveGatedTurnConstraintBundle">,
): BoundSaveGatedTurnConstraintBundleEffect | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return facts?.procedure === "saveGatedTurnConstraintBundle"
    ? {
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        constraints: facts.constraints,
      }
    : undefined;
}

export type BoundRolledTurnBehaviorEffect = EffectOf<"rolledTurnBehavior"> &
  WisdomSave<SaveGatedRolledTurnBehaviorSpellProcedureExecution> &
  Pick<SaveGatedRolledTurnBehaviorSpellProcedureExecution, "turnBehavior">;

export function boundRolledTurnBehaviorEffect(
  state: BattleState,
  effect: EffectOf<"rolledTurnBehavior">,
): BoundRolledTurnBehaviorEffect | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return facts?.procedure === "saveGatedRolledTurnBehavior"
    ? {
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        turnBehavior: facts.turnBehavior,
      }
    : undefined;
}

export type BoundTargetingSaveInterdictionEffect =
  EffectOf<"targetingSaveInterdiction"> &
    Pick<
      TargetingSaveInterdictionSpellProcedureExecution["activeEffect"],
      "save"
    >;

export function boundTargetingSaveInterdictionEffect(
  state: BattleState,
  effect: EffectOf<"targetingSaveInterdiction">,
): BoundTargetingSaveInterdictionEffect | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  return facts?.procedure === "targetingSaveInterdiction"
    ? { ...effect, save: facts.activeEffect.save }
    : undefined;
}

export type BoundGrantedAreaSaveDamageActionEffect =
  EffectOf<"grantedAreaSaveDamageAction"> & {
    readonly save: Pick<
      GrantedAreaSaveDamageActionSpellProcedureExecution,
      "ability" | "dc"
    >;
    readonly area: BattleGrantedAreaSaveDamageActionArea;
    readonly damageDice: PositiveInteger;
    readonly damageDieSize: BattleGrantedAreaSaveDamageActionDamageRollHole["grantedAreaSaveDamageAction"]["expr"]["dieSize"];
  };

/**
 * The granted area save-damage action an effect gives the creature it is
 * attached to, with the area, save and dice its casting's procedure fixed:
 * Dragon's Breath's Cone from the attached creature, or Call Lightning's
 * Sphere under the storm cloud its casting set up.
 */
export function boundGrantedAreaSaveDamageActionEffect(
  state: BattleState,
  effect: EffectOf<"grantedAreaSaveDamageAction">,
): BoundGrantedAreaSaveDamageActionEffect | undefined {
  const facts = spellProcedureBoundToActiveEffect(state, effect);
  if (facts?.procedure === "grantedAreaSaveDamageAction") {
    return {
      ...effect,
      save: { ability: facts.ability, dc: facts.dc },
      area: { kind: "attachedCreatureCone", lengthFeet: facts.coneLengthFeet },
      damageDice: facts.damageDice,
      damageDieSize: facts.damageDieSize,
    };
  }
  return facts?.procedure === "repeatableAreaSaveDamage" &&
    effect.hostAreaId !== undefined
    ? {
        ...effect,
        save: { ability: facts.ability, dc: facts.dc },
        area: {
          kind: "pointSphereUnderHostArea",
          radiusFeet: facts.strikeRadiusFeet,
          hostAreaId: effect.hostAreaId,
        },
        damageDice: facts.damageDice,
        damageDieSize: facts.damageDieSize,
      }
    : undefined;
}
