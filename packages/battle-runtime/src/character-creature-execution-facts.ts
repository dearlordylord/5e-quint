import type {
  AbilityScore,
  HeldOwnedItem,
  MovementFeet,
  ReadonlyNonEmptyArray,
  WeaponGrip,
} from "@dnd/shared/types";
import type { UnitId } from "@dnd/shared/game-facts";
import type {
  ArmorMagic,
  ArmorClassMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import type { WornItem } from "@dnd/shared-algebras/worn-item-algebra";
import type {
  Ability,
  SixAbilityScores,
  Skill,
} from "@dnd/surface/surface/types";
import type { BattleObjectId } from "./identity.ts";

export const HELD_WEAPON_LOADOUT_SLOTS = [
  "mainWeapon",
  "offHandWeapon",
] as const;
export type HeldWeaponLoadoutSlot = (typeof HELD_WEAPON_LOADOUT_SLOTS)[number];

export type CharacterBattleInvocationFeature = {
  readonly tag: "eldritchMind";
};

export type CharacterBattleLoadoutRef = {
  readonly heldItem?: HeldOwnedItem;
  readonly armor?: {
    readonly itemId: BattleObjectId;
    readonly unitId: UnitId;
    /** The Strength score the armor requires, when its table lists one. */
    readonly strengthRequirement?: AbilityScore;
    /** Whether its table gives the wearer Disadvantage on Stealth checks. */
    readonly stealthDisadvantage?: true;
    /**
     * The armor's magic, whether or not it does anything now. Omission means
     * nonmagical armor. Its Armor Class bonus is in the wearer's Armor Class
     * state; `combatantArmorMagicInEffect` says when the rest counts.
     */
    readonly magic?: ArmorMagic;
  };
  readonly shield?: {
    readonly itemId: BattleObjectId;
    readonly unitId: UnitId;
    /** The Shield's magic. Omission means a nonmagical Shield. */
    readonly magic?: ArmorClassMagic;
  };
  readonly weapon?: {
    readonly itemId: BattleObjectId;
    readonly unitId: UnitId;
    readonly grip: WeaponGrip;
  };
  readonly offHandWeapon?: {
    readonly itemId: BattleObjectId;
    readonly unitId: UnitId;
  };
  /**
   * The magic items the character wears. Their Armor Class bonuses are in the
   * wearer's Armor Class state; `wornItemsInEffect` says which items count.
   */
  readonly wornItems?: ReadonlyNonEmptyArray<WornItem>;
};

export type CharacterBattleWeaponMasterySelection = {
  readonly weaponUnitId: UnitId;
};

export function weaponMasteryIsSelectedForWeapon(
  weaponUnitId: UnitId,
  weaponMasteries: readonly CharacterBattleWeaponMasterySelection[],
): boolean {
  return weaponMasteries.some(
    (mastery) => mastery.weaponUnitId === weaponUnitId,
  );
}

export type CharacterBattleD20Statistics = {
  readonly abilityScores: SixAbilityScores;
  readonly savingThrowProficiencies: readonly Ability[];
  readonly skillProficiencies: readonly Skill[];
  readonly skillExpertise: readonly Skill[];
};

export type BattleWalkSpeed = { readonly walkFeet: MovementFeet };
