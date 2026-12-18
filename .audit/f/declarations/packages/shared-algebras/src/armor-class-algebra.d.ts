import type {
  Ability,
  EquipmentHand,
  HandUse,
  WeaponGrip,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  ArmorCategory,
  ArmorAcFormula,
  ArmorTrainingCategory,
} from "@dnd/surface/surface/types";
import {
  type AbilityModifierBlock,
  type ArmorClass,
  type ArmorClassDelta,
} from "./armor-class-values.ts";
export {
  ArmorClassDeltaSchema,
  ArmorClassSchema,
  abilityModifier,
  armorClass,
  armorClassDelta,
  zeroAbilityModifiers,
  type AbilityModifier,
  type AbilityModifierBlock,
  type ArmorClass,
  type ArmorClassDelta,
} from "./armor-class-values.ts";
export type ArmorClassBaseSource =
  | {
      readonly kind: "stat_block";
      readonly ac: ArmorClass;
    }
  | {
      readonly kind: "ability_sum";
      readonly base: ArmorClass;
      readonly abilityModifiers: ReadonlyNonEmptyArray<Ability>;
      readonly source: "default_unarmored";
    }
  | {
      readonly kind: "ability_sum";
      readonly base: ArmorClass;
      readonly abilityModifiers: ReadonlyNonEmptyArray<Ability>;
      readonly source: "unarmored_defense" | "class_feature_base_plus_ability";
      readonly sourceUnitId: string;
    }
  | {
      readonly kind: "ability_sum";
      readonly base: ArmorClass;
      readonly abilityModifiers: ReadonlyNonEmptyArray<Ability>;
      readonly source: "spell_base_plus_ability";
    }
  | {
      readonly kind: "armor";
      readonly formula: ArmorAcFormula;
      readonly category: ArmorCategory;
    };
export type ArmorClassBonusSource =
  | {
      readonly kind: "flat";
      readonly bonus: ArmorClassDelta;
      readonly sourceUnitId?: string;
    }
  | {
      readonly kind: "shield";
      readonly bonus: ArmorClassDelta;
      readonly handUse: "shield";
      readonly trainingRequired: "shield";
      readonly sourceUnitId?: string;
    }
  | {
      readonly kind: "unarmored_no_shield";
      readonly bonus: ArmorClassDelta;
      readonly sourceUnitId?: string;
    }
  | {
      readonly kind: "wearing_armor";
      readonly bonus: ArmorClassDelta;
      readonly categories: ReadonlyArray<ArmorCategory>;
      readonly sourceUnitId?: string;
    };
export type ArmorClassFloorSource = {
  readonly floor: ArmorClass;
  readonly sourceUnitId?: string;
};
export type ArmorClassState = {
  readonly abilityModifiers: AbilityModifierBlock;
  readonly base: ArmorClassBaseSource;
  readonly bonuses: ReadonlyArray<ArmorClassBonusSource>;
  readonly floors: ReadonlyArray<ArmorClassFloorSource>;
  readonly armorTraining: ReadonlySet<ArmorTrainingCategory>;
  readonly leftHandUse: HandUse;
  readonly rightHandUse: HandUse;
};
export declare function defaultUnarmoredArmorClassBase(): Extract<
  ArmorClassBaseSource,
  {
    readonly kind: "ability_sum";
    readonly source: "default_unarmored";
  }
>;
/**
 * The hands a selected loadout holds. The main weapon takes the right hand,
 * and the left too when held with the `two_handed` grip; otherwise the left
 * hand holds the shield or the off-hand weapon, or is free. A hand the loadout
 * holds isn't free for a grapple or a held object. A battle can change the
 * grip to `two_handed` only once the shield or off-hand weapon is off that
 * hand, so the grip takes the left hand first.
 */
export declare function loadoutHandUses(loadout: {
  readonly holdsShield: boolean;
  readonly holdsOffHandWeapon: boolean;
  readonly mainWeaponGrip: WeaponGrip | undefined;
}): Pick<ArmorClassState, "leftHandUse" | "rightHandUse">;
export declare function loadoutHandUse(
  hands: ReturnType<typeof loadoutHandUses>,
  hand: EquipmentHand,
): HandUse;
export declare function defaultArmorClassState(): ArmorClassState;
export declare function statBlockArmorClassState(
  value: number,
): ArmorClassState;
/** The value of the creature's base AC calculation. */
export declare function baseArmorClassValue(
  armorClassState: ArmorClassState,
): number;
/** The creature's AC bonuses that apply to its current base and loadout. */
export declare function applyingArmorClassBonuses(
  armorClassState: ArmorClassState,
): ReadonlyArray<ArmorClassBonusSource>;
export declare function currentArmorClass(
  armorClassState: ArmorClassState,
): ArmorClass;
export declare function currentCreatureArmorClass(creature: {
  readonly armorClass: ArmorClassState;
}): ArmorClass;
