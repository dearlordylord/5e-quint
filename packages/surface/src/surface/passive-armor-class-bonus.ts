import type { UnitRecord } from "./types.ts";

const ARMOR_CATEGORIES = ["light", "medium", "heavy"] as const;

export type PassiveArmorClassBonusProfile = {
  readonly bonus: 1;
  readonly condition: {
    readonly kind: "wearingArmor";
    readonly categories: typeof ARMOR_CATEGORIES;
  };
};

/** The Armor Class bonus a feat gives while its owner wears any armor. */
export function passiveArmorClassBonusProfileForUnit(
  unit: UnitRecord,
): PassiveArmorClassBonusProfile | null {
  if (unit.kind !== "feat" || unit.mechanics.family !== "passive") return null;
  const { condition, grants } = unit.mechanics;
  const [grant, ...otherGrants] = grants;
  if (
    grant?.kind !== "modify_ac" ||
    otherGrants.length > 0 ||
    condition?.kind !== "wearing_armor" ||
    condition.categories.length !== ARMOR_CATEGORIES.length ||
    !ARMOR_CATEGORIES.every((category) =>
      condition.categories.includes(category),
    )
  ) {
    return null;
  }
  const { delta } = grant;
  return delta.kind === "fixed_dice" &&
    delta.sign === "+" &&
    delta.dice * delta.dieSize === 1
    ? {
        bonus: 1,
        condition: { kind: "wearingArmor", categories: ARMOR_CATEGORIES },
      }
    : null;
}
