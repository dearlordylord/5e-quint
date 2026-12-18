import type { BattleActiveEffect } from "./types.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
export type ShapeShiftOwnerActiveEffect = Extract<
  BattleActiveEffect,
  {
    readonly kind: "druidWildShapeForm" | "spellShapeShiftedForm";
  }
>;
export declare function isShapeShiftOwnerActiveEffect(
  effect: BattleActiveEffect,
): effect is ShapeShiftOwnerActiveEffect;
export declare function activeEffectsWithoutShapeShiftOwner(
  activeEffects: readonly BattleActiveEffect[],
): readonly BattleActiveEffect[];
export declare function activeEffectsWithShapeShiftOwnerReplaced(
  activeEffects: readonly BattleActiveEffect[],
  owner: ShapeShiftOwnerActiveEffect,
): readonly BattleActiveEffect[];
export declare function activeShapeShiftOwnerEffect(
  activeEffects: readonly BattleActiveEffect[],
): ShapeShiftOwnerActiveEffect | null;
export declare const SPELL_CREATED_HELD_OBJECT_HAND_USE: "spellCreatedHeldObject";
export declare function battleCreatureWithoutSpellCreatedHeldObjectHand(
  combatant: BattleCreatureState,
): BattleCreatureState;
export declare function battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
  combatant: BattleCreatureState,
): BattleCreatureState;
export declare function battleCreatureWithSpellActiveEffects(
  combatant: BattleCreatureState,
  activeEffects: readonly BattleActiveEffect[],
): BattleCreatureState;
