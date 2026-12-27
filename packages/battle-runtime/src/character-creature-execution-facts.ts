import type {
  AbilityScore,
  HeldOwnedItem,
  MovementFeet,
  ReadonlyNonEmptyArray,
  PositiveInteger,
  WeaponGrip,
} from "@dnd/shared/types";
import type { ClassName, UnitId } from "@dnd/shared/game-facts";
import type {
  ArmorMagic,
  HeldArmorMagic,
} from "@dnd/shared-algebras/armor-magic-algebra";
import {
  abilityScoresWithWornItems,
  type WornItem,
} from "@dnd/shared-algebras/worn-item-algebra";
import type {
  Ability,
  SixAbilityScores,
  Size,
  Skill,
} from "@dnd/surface/surface/types";
import type { BattleObjectId } from "./identity.ts";

export const HELD_WEAPON_LOADOUT_SLOTS = [
  "mainWeapon",
  "offHandWeapon",
] as const;
export type HeldWeaponLoadoutSlot = (typeof HELD_WEAPON_LOADOUT_SLOTS)[number];

export type CharacterBattleInvocationFeature =
  | { readonly tag: "eldritchMind" }
  /** Sees normally in Dim Light and Darkness of any kind within range. */
  | {
      readonly tag: "normalSightInTheDark";
      readonly rangeFeet: PositiveInteger;
    }
  /**
   * Adds the ability's modifier to the damage rolls of one cantrip cast as a
   * spell of the class (Agonizing Blast).
   */
  | {
      readonly tag: "cantripDamageAbilityModifier";
      readonly className: ClassName;
      readonly spellId: UnitId;
      readonly ability: Ability;
    }
  /**
   * Increases the range of one cantrip cast as a spell of the class by this
   * many feet for each level in the class (Eldritch Spear).
   */
  | {
      readonly tag: "cantripRangeIncreasePerClassLevel";
      readonly className: ClassName;
      readonly spellId: UnitId;
      readonly feetPerClassLevel: PositiveInteger;
    }
  /**
   * Lets a hit of one cantrip cast as a spell of the class push a creature of
   * at most this size up to this many feet straight away (Repelling Blast).
   */
  | {
      readonly tag: "cantripHitPush";
      readonly className: ClassName;
      readonly spellId: UnitId;
      readonly largestTargetSize: Size;
      readonly upToFeet: PositiveInteger;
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
    /**
     * The Shield's magic, whether or not it does anything now. Omission means
     * a nonmagical Shield. Its Armor Class bonus is in the wearer's Armor Class
     * state; `combatantHeldArmorMagicInEffect` says when the rest counts.
     */
    readonly magic?: HeldArmorMagic;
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
   * The magic items the character wears or has on their person. Their Armor
   * Class bonuses are in the wearer's Armor Class state; `wornItemsInEffect`
   * says which items count.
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
  /**
   * The character's own scores, without what a magic item they wear sets.
   * `characterAbilityScores` adds the items.
   */
  readonly abilityScores: SixAbilityScores;
  readonly savingThrowProficiencies: readonly Ability[];
  readonly skillProficiencies: readonly Skill[];
  readonly skillExpertise: readonly Skill[];
};

/**
 * The character's ability scores with the magic items they wore into the
 * battle. Attack bonuses, spell save DCs and the Hit Point maximum were worked
 * out from these when it began. In a Wild Shape form,
 * `combatantD20AbilityScore` says which score counts.
 */
export function characterAbilityScores(character: {
  readonly d20Statistics: CharacterBattleD20Statistics;
  readonly selectedLoadout: CharacterBattleLoadoutRef;
}): SixAbilityScores {
  return abilityScoresWithWornItems(
    character.d20Statistics.abilityScores,
    character.selectedLoadout.wornItems ?? [],
  );
}

export type BattleWalkSpeed = { readonly walkFeet: MovementFeet };
