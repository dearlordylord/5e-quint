// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.UNHINDERED_MOVEMENT
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-unhindered-movement
//
// The effect that keeps a creature's movement free (Freedom of Movement), and
// what it blocks. SRD 5.2.1, spells.md, "Freedom of Movement": "spells and
// other magical effects can neither reduce the target's Speed nor cause the
// target to have the Paralyzed or Restrained conditions".
// This module is a value leaf: it reads stored effects only.
import type { Condition } from "@dnd/shared/types";
import type {
  BattleActiveEffect,
  ConditionActiveEffect,
  UnhinderedMovementEffect,
} from "./types.ts";

/** The effect that keeps this creature's movement free, if it has one. */
export function unhinderedMovementEffect(creature: {
  readonly activeEffects: readonly BattleActiveEffect[];
}): UnhinderedMovementEffect | undefined {
  return creature.activeEffects.find(
    (effect) => effect.kind === "unhinderedMovement",
  );
}

/**
 * Whether a creature whose movement is kept free escapes this condition of a
 * condition effect. A nonmagical effect's conditions stay.
 */
export function unhinderedMovementBlocksCondition(
  effect: ConditionActiveEffect,
  condition: Condition,
): boolean {
  return (
    effect.magical === true &&
    (condition === "paralyzed" || condition === "restrained")
  );
}
