import { UnitId } from "@dnd/shared/game-facts";
import {
  WeaponCategorySchema,
  WeaponDamageSchema,
  WeaponMasteryNameSchema,
  WeaponPropertyDetailSchema,
  WeaponUsageSchema,
} from "@dnd/surface/surface/schema";
import type { WeaponMasteryName } from "@dnd/surface/surface/types";
import { Schema } from "effect";

export const WeaponExecutionFactFields = {
  attachedWeaponAttackOverrideEligibility: Schema.optionalKey(
    Schema.Struct({ kind: Schema.Literal("clubOrQuarterstaff") }),
  ),
  category: WeaponCategorySchema,
  usage: WeaponUsageSchema,
  damage: WeaponDamageSchema,
  properties: Schema.Array(WeaponPropertyDetailSchema),
  costGp: Schema.Finite,
} as const;

/**
 * `masteryProperty` is present only when mastery behavior has been admitted
 * into execution facts. Authored mastery identity never enters this shape.
 */
export const WeaponExecutionFactsSchema = Schema.Union([
  Schema.Struct({
    ...WeaponExecutionFactFields,
    masteryProperty: WeaponMasteryNameSchema,
  }),
  Schema.Struct(WeaponExecutionFactFields),
]);

export const WEAPON_MAGIC_BONUSES = [1, 2, 3] as const;
export const WeaponMagicBonusSchema = Schema.Literals(WEAPON_MAGIC_BONUSES);
export type WeaponMagicBonus = typeof WeaponMagicBonusSchema.Type;

/**
 * The magic a weapon item or a piece of ammunition carries: a +1, +2 or +3
 * template variant (SRD 5.2.1 magic-items.md "Weapon, +1, +2, or +3" and
 * "Ammunition, +1, +2, or +3"). This is the item's magical property;
 * `weaponMagicBonusInEffect` and `ammunitionMagicBonusInEffect` decide what it
 * adds to a roll.
 */
export const CharacterWeaponMagicSchema = Schema.Struct({
  kind: Schema.Literal("bonusTemplate"),
  templateUnitId: UnitId,
  variantId: Schema.NonEmptyString,
  bonus: WeaponMagicBonusSchema,
});
export type CharacterWeaponMagic = typeof CharacterWeaponMagicSchema.Type;

const CharacterWeaponItemFields = {
  weaponUnitId: UnitId,
  /** Omission means a nonmagical weapon. */
  magic: Schema.optionalKey(CharacterWeaponMagicSchema),
} as const;

export const CharacterWeaponAttackExecutionWeaponSchema = Schema.Union([
  Schema.Struct({
    ...CharacterWeaponItemFields,
    ...WeaponExecutionFactFields,
    masteryProperty: WeaponMasteryNameSchema,
  }),
  Schema.Struct({
    ...CharacterWeaponItemFields,
    ...WeaponExecutionFactFields,
  }),
]);

export type CharacterWeaponAttackExecutionWeapon =
  typeof CharacterWeaponAttackExecutionWeaponSchema.Type;
export type CharacterWeaponAttackExecutionWeaponWithMasteryProperty = Extract<
  CharacterWeaponAttackExecutionWeapon,
  { readonly masteryProperty: WeaponMasteryName }
>;
export type WeaponExecutionFacts = typeof WeaponExecutionFactsSchema.Type;
export type WeaponExecutionFactsWithMasteryProperty = Extract<
  WeaponExecutionFacts,
  { readonly masteryProperty: WeaponMasteryName }
>;
export type WeaponExecutionFactsWithoutMasteryProperty = Exclude<
  WeaponExecutionFacts,
  { readonly masteryProperty: WeaponMasteryName }
>;
