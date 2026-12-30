import { ARMOR_CATEGORIES } from "@dnd/shared/types";

import type {
  DiceDelta,
  EquipmentPredicate,
  AuthoredUnitFacts,
} from "./types.ts";

export type PassiveArmorClassBonusProfile = {
  readonly bonus: 1;
  readonly condition: {
    readonly kind: "wearingArmor";
    readonly categories: typeof ARMOR_CATEGORIES;
  };
};

/** The Armor Class bonus a feat gives while its owner wears any armor. */
export function passiveArmorClassBonusProfileForUnit(
  unit: AuthoredUnitFacts,
): PassiveArmorClassBonusProfile | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") return null;
  const { condition, grants } = unit.mechanics;
  const [grant] = grants;
  if (grants.length !== 1 || grant?.kind !== "modify_ac") return null;
  return isPlusOne(grant.delta) && isAnyArmorWorn(condition)
    ? {
        bonus: 1,
        condition: { kind: "wearingArmor", categories: ARMOR_CATEGORIES },
      }
    : null;
}

function isPlusOne(delta: DiceDelta): boolean {
  return (
    delta.kind === "fixed_dice" &&
    delta.sign === "+" &&
    delta.dice * delta.dieSize === 1
  );
}

function isAnyArmorWorn(condition: EquipmentPredicate | undefined): boolean {
  return (
    condition?.kind === "wearing_armor" &&
    condition.categories.length === ARMOR_CATEGORIES.length &&
    ARMOR_CATEGORIES.every((category) =>
      condition.categories.includes(category),
    )
  );
}
