// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import type { AttackWeaponProperty } from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type { WeaponExecutionFacts } from "./character-weapon-execution-schema.ts";

/** A weapon property as a weapon's execution facts carry it. */
type WeaponExecutionProperty =
  WeaponExecutionFacts["properties"][number]["kind"];

/**
 * How each weapon property reads in the Attack Outcome Trigger's vocabulary,
 * for a trigger's facet and for the weapon an attack is made with.
 */
export const ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY = {
  ammunition: "ammunition",
  finesse: "finesse",
  heavy: "heavy",
  light: "light",
  loading: "loading",
  reach: "reach",
  thrown: "thrown",
  two_handed: "twoHanded",
  versatile: "versatile",
} as const satisfies Record<WeaponExecutionProperty, AttackWeaponProperty>;
