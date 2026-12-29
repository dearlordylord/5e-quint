import { rolledDiceTotal } from "@dnd/shared-algebras/runtime-dice-algebra";
import type { DiceExpr } from "@dnd/surface/surface/types";
import {
  validateRolledDiceFillForDiceExpr,
  type BattleFill,
  type BattleHoleId,
} from "../battle-state-execution.ts";
import { SPELL_CAST_REACTION_FACTS_HOLE_ID } from "./battle-runtime-protocol.ts";

export function fillsBelongToDeclaredHoles(
  fills: readonly BattleFill[],
  declaredHoleIds: readonly BattleHoleId[],
): boolean {
  const declaredHoles = new Set(declaredHoleIds);
  return fills.every((fill) => declaredHoles.has(fill.holeId));
}

export function savingThrowOutcomeFillForHole(
  fills: readonly Extract<
    BattleFill,
    { readonly kind: "savingThrowOutcome" }
  >[],
  hole: { readonly holeId: BattleHoleId },
): Extract<BattleFill, { readonly kind: "savingThrowOutcome" }> | undefined {
  return fills.find((fill) => fill.holeId === hole.holeId);
}

export function rolledDiceFillForHole(
  fills: readonly Extract<BattleFill, { readonly kind: "rolledDice" }>[],
  hole: { readonly holeId: BattleHoleId },
): Extract<BattleFill, { readonly kind: "rolledDice" }> | undefined {
  return fills.find((fill) => fill.holeId === hole.holeId);
}

/**
 * The total of the one roll a hole asks for, once the table has made it.
 * `rolledTwice` is what to say to a second roll for the hole.
 */
export function singleDiceRollForHole(
  fills: readonly BattleFill[],
  hole: { readonly holeId: BattleHoleId },
  expr: DiceExpr,
  rolledTwice: string,
):
  | { readonly tag: "missing" }
  | { readonly tag: "invalid"; readonly message: string }
  | { readonly tag: "rolled"; readonly total: number } {
  const [roll, ...extraRolls] = fills.flatMap((fill) =>
    fill.kind === "rolledDice" && fill.holeId === hole.holeId ? [fill] : [],
  );
  if (roll === undefined) return { tag: "missing" };
  const issue =
    extraRolls.length > 0
      ? rolledTwice
      : validateRolledDiceFillForDiceExpr(roll, expr);
  return issue === null
    ? { tag: "rolled", total: rolledDiceTotal(roll.value) + (expr.flat ?? 0) }
    : { tag: "invalid", message: issue };
}

export function everyFillUsesHoleId(
  fills: readonly { readonly holeId: BattleHoleId }[],
  expectedHoleId: BattleHoleId,
): boolean {
  return fills.every((fill) => fill.holeId === expectedHoleId);
}

export function fillsBelongToSpellCastHoles(
  fills: readonly BattleFill[],
  additionalHoleIds: readonly BattleHoleId[] = [],
): boolean {
  return fillsBelongToDeclaredHoles(fills, [
    SPELL_CAST_REACTION_FACTS_HOLE_ID,
    ...additionalHoleIds,
  ]);
}
