// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MAXIMIZED_HEALING
// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-saving-throw-advantage-and-maximized-healing
import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { DiceExpr } from "@dnd/surface/surface/types";
import type {
  BattleCreatureState,
  BattleRolledDiceFill,
} from "../battle-state-execution.ts";

/** Whether an effect makes every healing die count as its highest number. */
export function healingIsMaximized(creature: BattleCreatureState): boolean {
  return creature.activeEffects.some(
    (effect) => effect.kind === "hitPointRegainMaximized",
  );
}

/**
 * What the dice of a roll for the Hit Points a creature regains add up to: the
 * highest number of each die while an effect maximizes the creature's healing
 * (Beacon of Hope, ASSUMPTIONS.md A108), or else the numbers rolled.
 */
export function healingDiceTotal(
  creature: BattleCreatureState,
  roll: BattleRolledDiceFill,
  dice: Pick<DiceExpr, "dice" | "dieSize">,
): number {
  return healingIsMaximized(creature)
    ? dice.dice * dice.dieSize
    : rolledDiceTotal(roll.value);
}
