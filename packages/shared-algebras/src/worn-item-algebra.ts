// KERNEL-COVERAGE: runtime-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-saving-throw-bonus
import type { UnitId } from "@dnd/shared/game-facts";
import type {
  OwnedItemInstanceId,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";

import {
  armorClassDelta,
  type ArmorClassBonusSource,
} from "./armor-class-algebra.ts";

export const WORN_ITEM_BONUSES = [1, 2] as const;
export type WornItemBonus = (typeof WORN_ITEM_BONUSES)[number];

/** One thing a magic item does for the creature that wears it. */
export type WornItemBenefit =
  | {
      /**
       * SRD 5.2.1 magic-items.md "Cloak of Protection": "You gain a +1 bonus
       * to Armor Class and saving throws while you wear this cloak."
       */
      readonly kind: "armorClassBonus";
      readonly bonus: WornItemBonus;
      /**
       * SRD 5.2.1 magic-items.md "Bracers of Defense": "if you are wearing no
       * armor and using no Shield."
       */
      readonly requires?: "noArmorOrShield";
    }
  | {
      readonly kind: "savingThrowBonus";
      readonly bonus: WornItemBonus;
    };

/**
 * A magic item its owner wears. Its benefits are the item's own property, kept
 * apart from what it does now.
 */
export type WornItem = {
  readonly instanceId: OwnedItemInstanceId;
  readonly unitId: UnitId;
  readonly benefits: ReadonlyNonEmptyArray<WornItemBenefit>;
  /** The item requires Attunement and its wearer lacks it. */
  readonly unattuned?: true;
};

/**
 * What a worn item does now. SRD 5.2.1 equipment.md "Attunement": "Without
 * becoming attuned to an item that requires Attunement, you gain only its
 * nonmagical benefits".
 */
function benefitsInEffect(item: WornItem): readonly WornItemBenefit[] {
  return item.unattuned === true ? [] : item.benefits;
}

/** The Armor Class bonuses a worn item gives, each naming the item. */
export function wornItemArmorClassBonuses(
  item: WornItem,
): readonly ArmorClassBonusSource[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "armorClassBonus"
      ? [
          {
            kind:
              benefit.requires === undefined ? "flat" : "unarmored_no_shield",
            bonus: armorClassDelta(benefit.bonus),
            sourceUnitId: item.unitId,
            wornItemInstanceId: item.instanceId,
          },
        ]
      : [],
  );
}

/** The bonuses a worn item gives its wearer's saving throws. */
export function wornItemSavingThrowBonuses(
  item: WornItem,
): readonly WornItemBonus[] {
  return benefitsInEffect(item).flatMap((benefit) =>
    benefit.kind === "savingThrowBonus" ? [benefit.bonus] : [],
  );
}
