import type { DiceExpr } from "@dnd/surface/surface/types";

import {
  validateRolledDiceFillForDiceExpr,
  type BattleRolledDiceFill,
} from "../battle-state-execution.ts";

/** Why these dice don't answer a roll a held item asks for, or null. */
export function heldItemRollIssue(
  fill: BattleRolledDiceFill,
  expr: DiceExpr,
): string | null {
  return fill.weaponDamageDiceRollChoice === undefined
    ? validateRolledDiceFillForDiceExpr(fill, expr)
    : "Attack damage selections do not belong to this held item roll.";
}
