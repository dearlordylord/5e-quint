// Active Effect lifecycle: pure-effect operations over a creature's effect list.
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.stunning-strike
// UNIT-PROFILE-COVERAGE: runtime-owner unit-feature.cunning-strike
// This module is a value-leaf — it depends only on effect types and the
// conditions algebra, never on battle-reducer runtime. Spell-coupled
// apply-from-invocation logic stays in battle-reducer/ and calls into here.
import type { HandUse } from "@dnd/shared/types";
import type { BattleActiveEffect } from "./types.ts";
import type { BattleCreatureState } from "../battle-state-execution.ts";
import { battleCreatureWithActiveEffects } from "./condition-ledger.ts";

export type ShapeShiftOwnerActiveEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "druidWildShapeForm" | "spellShapeShiftedForm" }
>;

export function isShapeShiftOwnerActiveEffect(
  effect: BattleActiveEffect,
): effect is ShapeShiftOwnerActiveEffect {
  return (
    effect.kind === "druidWildShapeForm" ||
    effect.kind === "spellShapeShiftedForm"
  );
}

export function activeEffectsWithoutShapeShiftOwner(
  activeEffects: readonly BattleActiveEffect[],
): readonly BattleActiveEffect[] {
  return activeEffects.filter(
    (effect) => !isShapeShiftOwnerActiveEffect(effect),
  );
}

export function activeEffectsWithShapeShiftOwnerReplaced(
  activeEffects: readonly BattleActiveEffect[],
  owner: ShapeShiftOwnerActiveEffect,
): readonly BattleActiveEffect[] {
  return [...activeEffectsWithoutShapeShiftOwner(activeEffects), owner];
}

export function activeShapeShiftOwnerEffect(
  activeEffects: readonly BattleActiveEffect[],
): ShapeShiftOwnerActiveEffect | null {
  for (let index = activeEffects.length - 1; index >= 0; index -= 1) {
    const effect = activeEffects[index];
    if (effect !== undefined && isShapeShiftOwnerActiveEffect(effect)) {
      return effect;
    }
  }
  return null;
}

export const SPELL_CREATED_HELD_OBJECT_HAND_USE =
  "spellCreatedHeldObject" as const satisfies HandUse;

function spellCreatedHeldObjectEffectIsHeld(
  effect: BattleActiveEffect,
): boolean {
  return (
    effect.kind === "spellCreatedHeldObject" &&
    effect.objectState.kind === "held"
  );
}

export function battleCreatureWithoutSpellCreatedHeldObjectHand(
  combatant: BattleCreatureState,
): BattleCreatureState {
  if (
    combatant.armorClass.leftHandUse !== SPELL_CREATED_HELD_OBJECT_HAND_USE &&
    combatant.armorClass.rightHandUse !== SPELL_CREATED_HELD_OBJECT_HAND_USE
  ) {
    return combatant;
  }
  return {
    ...combatant,
    armorClass: {
      ...combatant.armorClass,
      leftHandUse:
        combatant.armorClass.leftHandUse === SPELL_CREATED_HELD_OBJECT_HAND_USE
          ? "free"
          : combatant.armorClass.leftHandUse,
      rightHandUse:
        combatant.armorClass.rightHandUse === SPELL_CREATED_HELD_OBJECT_HAND_USE
          ? "free"
          : combatant.armorClass.rightHandUse,
    },
  };
}

export function battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
  combatant: BattleCreatureState,
): BattleCreatureState {
  return combatant.activeEffects.some(spellCreatedHeldObjectEffectIsHeld)
    ? combatant
    : battleCreatureWithoutSpellCreatedHeldObjectHand(combatant);
}

export function battleCreatureWithSpellActiveEffects(
  combatant: BattleCreatureState,
  activeEffects: readonly BattleActiveEffect[],
): BattleCreatureState {
  const shapeShiftOwner = activeShapeShiftOwnerEffect(activeEffects);
  const exclusiveActiveEffects =
    shapeShiftOwner === null
      ? activeEffects
      : activeEffectsWithShapeShiftOwnerReplaced(
          activeEffects,
          shapeShiftOwner,
        );
  return battleCreatureWithSpellCreatedHeldObjectHandStateFromActiveEffects(
    battleCreatureWithActiveEffects(combatant, exclusiveActiveEffects),
  );
}
