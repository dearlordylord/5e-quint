// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import type {
  WeaponCategory,
  WeaponPropertyDetail,
  WeaponUsage,
} from "@dnd/surface/surface/types";
import {
  attackWeaponFacetsHold,
  attackWeaponFacts,
  type AttackWeaponFacets,
} from "./attack-outcome-trigger-algebra.ts";

// RAW: .references/srd-5.2.1/classes.md "Martial Arts": Monk weapons are
// "Simple Melee weapons" and "Martial Melee weapons that have the Light
// property".

/**
 * The Monk weapons, as weapon facets. Martial Arts reads them through
 * isMonkWeapon, and Stunning Strike's trigger names them.
 */
export const MONK_WEAPON_ATTACK_FACETS = [
  { weaponCategory: "simple", weaponUsage: "melee" },
  {
    weaponCategory: "martial",
    weaponUsage: "melee",
    weaponProperties: ["light"],
  },
] as const satisfies readonly [AttackWeaponFacets, ...AttackWeaponFacets[]];

/** Whether the weapon is a Monk weapon. */
export function isMonkWeapon(weapon: {
  readonly usage: WeaponUsage;
  readonly category: WeaponCategory;
  readonly properties?: readonly WeaponPropertyDetail[];
}): boolean {
  const facts = attackWeaponFacts(weapon);
  return MONK_WEAPON_ATTACK_FACETS.some((facets) =>
    attackWeaponFacetsHold(facets, facts),
  );
}
