// KERNEL-COVERAGE: runtime-owner SHEET.ARMOR_CLASS.BASE_FORMULA_CHOICE
import { Match } from "effect";
import type {
  Ability,
  EquipmentHand,
  HandUse,
  OwnedItemInstanceId,
  WeaponGrip,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  ArmorCategory,
  ArmorAcFormula,
  ArmorTrainingCategory,
} from "@dnd/surface/surface/types";
import {
  armorClass,
  zeroAbilityModifiers,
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

/** The worn magic item that gives a bonus; the bonus lasts while it is worn. */
type WornItemBonusSource = {
  readonly wornItemInstanceId?: OwnedItemInstanceId;
};

export type ArmorClassBonusSource =
  | ({
      readonly kind: "flat";
      readonly bonus: ArmorClassDelta;
      readonly sourceUnitId?: string;
    } & WornItemBonusSource)
  | {
      readonly kind: "shield";
      readonly bonus: ArmorClassDelta;
      readonly handUse: "shield";
      readonly trainingRequired: "shield";
      readonly sourceUnitId?: string;
    }
  | ({
      readonly kind: "unarmored_no_shield";
      readonly bonus: ArmorClassDelta;
      readonly sourceUnitId?: string;
    } & WornItemBonusSource)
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

export function defaultUnarmoredArmorClassBase(): Extract<
  ArmorClassBaseSource,
  { readonly kind: "ability_sum"; readonly source: "default_unarmored" }
> {
  return {
    kind: "ability_sum",
    base: armorClass(10),
    abilityModifiers: ["dex"],
    source: "default_unarmored",
  };
}

/**
 * The hands a selected loadout holds. The main weapon takes the right hand,
 * and the left too when held with the `two_handed` grip; otherwise the left
 * hand holds the shield or the off-hand weapon, or is free. A hand the loadout
 * holds isn't free for a grapple or a held object. A battle can change the
 * grip to `two_handed` only once the shield or off-hand weapon is off that
 * hand, so the grip takes the left hand first.
 */
export function loadoutHandUses(loadout: {
  readonly holdsShield: boolean;
  readonly holdsOffHandWeapon: boolean;
  readonly mainWeaponGrip: WeaponGrip | undefined;
}): Pick<ArmorClassState, "leftHandUse" | "rightHandUse"> {
  return {
    leftHandUse:
      loadout.mainWeaponGrip === "two_handed"
        ? "mainWeapon"
        : loadout.holdsShield
          ? "shield"
          : loadout.holdsOffHandWeapon
            ? "offWeapon"
            : "free",
    rightHandUse: loadout.mainWeaponGrip === undefined ? "free" : "mainWeapon",
  };
}

export function loadoutHandUse(
  hands: ReturnType<typeof loadoutHandUses>,
  hand: EquipmentHand,
): HandUse {
  return hand === "left" ? hands.leftHandUse : hands.rightHandUse;
}

export function defaultArmorClassState(): ArmorClassState {
  return {
    abilityModifiers: zeroAbilityModifiers(),
    base: defaultUnarmoredArmorClassBase(),
    bonuses: [],
    floors: [],
    armorTraining: new Set(),
    leftHandUse: "free",
    rightHandUse: "free",
  };
}

export function statBlockArmorClassState(value: number): ArmorClassState {
  return {
    ...defaultArmorClassState(),
    base: {
      kind: "stat_block",
      ac: armorClass(value),
    },
  };
}

function abilityModifierValue(
  armorClassState: ArmorClassState,
  ability: Ability,
): number {
  return Number(armorClassState.abilityModifiers[ability]);
}

function armorFormulaValue(
  armorClassState: ArmorClassState,
  formula: ArmorAcFormula,
): number {
  return Match.value(formula).pipe(
    Match.when(
      { kind: "light_dex" },
      ({ base }) => base + abilityModifierValue(armorClassState, "dex"),
    ),
    Match.when(
      { kind: "medium_dex_max_2" },
      ({ base }) =>
        base + Math.min(2, abilityModifierValue(armorClassState, "dex")),
    ),
    Match.when({ kind: "heavy_fixed" }, ({ ac }) => ac),
    Match.exhaustive,
  );
}

/** The value of the creature's base AC calculation. */
export function baseArmorClassValue(armorClassState: ArmorClassState): number {
  return Match.value(armorClassState.base).pipe(
    Match.when({ kind: "stat_block" }, ({ ac }) => Number(ac)),
    Match.when({ kind: "ability_sum" }, ({ base, abilityModifiers }) =>
      abilityModifiers.reduce(
        (total, ability) =>
          total + abilityModifierValue(armorClassState, ability),
        Number(base),
      ),
    ),
    Match.when({ kind: "armor" }, ({ formula }) =>
      armorFormulaValue(armorClassState, formula),
    ),
    Match.exhaustive,
  );
}

function wieldingShield(armorClassState: ArmorClassState): boolean {
  return (
    armorClassState.leftHandUse === "shield" ||
    armorClassState.rightHandUse === "shield"
  );
}

function wearingArmor(
  armorClassState: ArmorClassState,
  categories?: ReadonlyArray<ArmorCategory>,
): boolean {
  return (
    armorClassState.base.kind === "armor" &&
    (categories == null || categories.includes(armorClassState.base.category))
  );
}

function bonusApplies(
  armorClassState: ArmorClassState,
  bonus: ArmorClassBonusSource,
): boolean {
  return Match.value(bonus).pipe(
    Match.when({ kind: "flat" }, () => true),
    Match.when(
      { kind: "shield" },
      ({ trainingRequired }) =>
        wieldingShield(armorClassState) &&
        armorClassState.armorTraining.has(trainingRequired),
    ),
    Match.when(
      { kind: "unarmored_no_shield" },
      () => !wearingArmor(armorClassState) && !wieldingShield(armorClassState),
    ),
    Match.when({ kind: "wearing_armor" }, ({ categories }) =>
      wearingArmor(armorClassState, categories),
    ),
    Match.exhaustive,
  );
}

/** The creature's AC bonuses that apply to its current base and loadout. */
export function applyingArmorClassBonuses(
  armorClassState: ArmorClassState,
): ReadonlyArray<ArmorClassBonusSource> {
  return armorClassState.bonuses.filter((bonus) =>
    bonusApplies(armorClassState, bonus),
  );
}

export function currentArmorClass(
  armorClassState: ArmorClassState,
): ArmorClass {
  const withBonuses = applyingArmorClassBonuses(armorClassState).reduce(
    (total, bonus) => total + Number(bonus.bonus),
    baseArmorClassValue(armorClassState),
  );
  const withFloors = armorClassState.floors.reduce(
    (total, floor) => Math.max(total, Number(floor.floor)),
    withBonuses,
  );
  return armorClass(withFloors);
}

export function currentCreatureArmorClass(creature: {
  readonly armorClass: ArmorClassState;
}): ArmorClass {
  return currentArmorClass(creature.armorClass);
}
