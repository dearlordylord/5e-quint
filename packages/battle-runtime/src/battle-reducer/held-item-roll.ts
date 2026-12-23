import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { DiceExpr } from "@dnd/surface/surface/types";
import { Result } from "effect";

import {
  validateRolledDiceFillForDiceExpr,
  type BattleFill,
  type BattleRolledDiceFill,
  type BattleUnitFeatureRollHole,
} from "../battle-state-execution.ts";
import type { HeldItemLastChargeDestruction } from "../held-item-charge-pool.ts";

export function answersHeldItemRoll(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
): fill is BattleRolledDiceFill {
  return fill.kind === "rolledDice" && fill.holeId === hole.holeId;
}

/** Why these dice don't answer a roll a held item asks for, or null. */
export function heldItemRollIssue(
  fill: BattleRolledDiceFill,
  expr: DiceExpr,
): string | null {
  return fill.weaponDamageDiceRollChoice === undefined
    ? validateRolledDiceFillForDiceExpr(fill, expr)
    : "Attack damage selections do not belong to this held item roll.";
}

/** Whether the roll for its last charge destroys the item, or why it can't answer. */
export function lastChargeRollDestroysItem(
  fill: BattleFill,
  hole: BattleUnitFeatureRollHole,
  { die, destroyOn }: HeldItemLastChargeDestruction,
): Result.Result<boolean, string> {
  if (!answersHeldItemRoll(fill, hole))
    return Result.fail(
      "The roll does not answer this last-charge destruction check.",
    );
  const issue = heldItemRollIssue(fill, { dice: 1, dieSize: die });
  return issue === null
    ? Result.succeed(rolledDiceTotal(fill.value) === destroyOn)
    : Result.fail(issue);
}
