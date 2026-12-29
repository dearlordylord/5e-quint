// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.SAVE_GATED_SHAPE_SHIFT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-save-gated-shape-shift
//
// A creature that a spell put in another form. The form's Stat Block replaces
// its game statistics (`origin`), and `trueForm` holds what they replaced. Its
// Hit Points, conditions and effects stay its own.
// RAW: .references/srd-5.2.1/spells.md, "Polymorph" ("The target's game
// statistics are replaced by the stat block of the chosen Beast, but the target
// retains its alignment, personality, creature type, Hit Points, and Hit Point
// Dice."); .references/srd-5.2.1/rules-glossary.md, "Shape-Shifting".
import { Hp } from "@dnd/shared/types";

import type { BattleCreatureState } from "../battle-state-execution.ts";
import { optionalProperty } from "../optional-property.ts";
import type { BattleActiveEffect } from "./types.ts";

/**
 * What the creature is without a form a spell gave it: who it is, and what its
 * own spells and effects come from, which go on while it has another form.
 */
export function trueFormOrigin(
  creature: BattleCreatureState,
): BattleCreatureState["origin"] {
  return creature.trueForm?.origin ?? creature.origin;
}

/** The creature with its own game statistics, whatever form it has now. */
export function creatureInTrueForm(
  creature: BattleCreatureState,
): BattleCreatureState {
  const { trueForm, inLights: _formLights, ...shared } = creature;
  if (trueForm === undefined) return creature;
  return {
    ...shared,
    origin: trueForm.origin,
    armorClass: trueForm.armorClass,
    size: trueForm.size,
    ammunitionStocks: trueForm.ammunitionStocks,
    ...optionalProperty("inLights", trueForm.inLights),
  };
}

/**
 * The creature once its form has ended. "These Temporary Hit Points vanish if
 * any remain when the spell ends" (spells.md, "Polymorph").
 */
export function creatureReturnedToTrueForm(
  creature: BattleCreatureState,
): BattleCreatureState {
  if (creature.trueForm === undefined) return creature;
  const returned = creatureInTrueForm(creature);
  return creature.trueForm.formTemporaryHitPoints === null
    ? returned
    : { ...returned, tempHp: Hp(0) };
}

type ShapeShiftedFormEffect = Extract<
  BattleActiveEffect,
  { readonly kind: "spellShapeShiftedForm" }
>;

/** The effect that keeps the creature in the form a spell gave it. */
export function spellShapeShiftedFormEffect(
  creature: Pick<BattleCreatureState, "activeEffects">,
): ShapeShiftedFormEffect | undefined {
  return creature.activeEffects.find(
    (effect): effect is ShapeShiftedFormEffect =>
      effect.kind === "spellShapeShiftedForm",
  );
}

/**
 * The creature that this damage reaches. Damage that takes the last of its
 * Temporary Hit Points ends its form, so what is left of the damage falls on
 * the creature in its true form (ASSUMPTIONS.md A219).
 */
export function creatureTakingDamage(
  creature: BattleCreatureState,
  damageAmount: number,
): BattleCreatureState {
  const damage = Math.floor(damageAmount);
  if (
    creature.trueForm === undefined ||
    damage <= 0 ||
    damage < Number(creature.tempHp)
  )
    return creature;
  const returned = creatureInTrueForm(creature);
  return {
    ...returned,
    activeEffects: returned.activeEffects.filter(
      ({ kind }) => kind !== "spellShapeShiftedForm",
    ),
  };
}
