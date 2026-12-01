// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import type {
  WeaponCategory,
  WeaponPropertyDetail,
  WeaponUsage,
} from "@dnd/surface/surface/types";
import type { AttackOutcomeFacets } from "./attack-outcome-trigger-algebra.ts";

// RAW: .references/srd-5.2.1/classes.md "Martial Arts": Monk weapons are
// "Simple Melee weapons" and "Martial Melee weapons that have the Light
// property". isMonkWeapon and MONK_WEAPON_ATTACK_FACETS both read this list.

/** The attacks made with a Monk weapon, as Attack Outcome Trigger facets. */
export const MONK_WEAPON_ATTACK_FACETS = [
  { weaponCategory: "simple", weaponUsage: "melee" },
  {
    weaponCategory: "martial",
    weaponUsage: "melee",
    weaponProperties: ["light"],
  },
] as const satisfies readonly [AttackOutcomeFacets, ...AttackOutcomeFacets[]];

export function isMonkWeapon(weapon: {
  readonly usage: WeaponUsage;
  readonly category: WeaponCategory;
  readonly properties?: readonly WeaponPropertyDetail[];
}): boolean {
  return (
    weapon.usage === "melee" &&
    (weapon.category === "simple" ||
      (weapon.category === "martial" &&
        (weapon.properties ?? []).some(
          (property) => property.kind === "light",
        )))
  );
}
