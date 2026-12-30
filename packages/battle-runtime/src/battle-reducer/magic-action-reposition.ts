// Moving with a Magic action what a spell put in a space: Moonbeam's cylinder and
// Faithful Hound's hound.
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE
import {
  canSpendAction,
  spendAction,
} from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";

import type {
  BattleMovableZoneRepositionMovementHole,
  BattleResolutionInputForSubject,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import { combatantCanTakeActions } from "./creature-state-leaves.ts";
import { combatantInsideActiveMagicSuppressionEmanation } from "./magic-suppression-membership.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import {
  repositionMovementFillIssue,
  type MovableZoneRepositionSubject,
} from "./reposition-movement-fill.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

/** Whether the creature can take a Magic action to move what its spell put there. */
export function canRepositionWithMagicAction(
  state: BattleState,
  actorId: CombatantId,
): boolean {
  return (
    canSpendAction(state.currentTurnResources, "magic") &&
    combatantCanTakeActions(state, state.combatants.get(actorId)) &&
    !combatantInsideActiveMagicSuppressionEmanation(state, actorId)
  );
}

/** The table's one answer of how far it moves, and the Magic action that costs. */
export function resolveMagicActionReposition(
  {
    state,
    subject,
    fills,
  }: BattleResolutionInputForSubject<MovableZoneRepositionSubject>,
  hole: BattleMovableZoneRepositionMovementHole,
): BattleResolutionResult {
  const [fill, ...otherFills] = fills;
  if (fill === undefined) return needsHolesResult(state, subject, [hole]);
  if (fill.kind !== "movableZoneRepositionMovement" || otherFills.length > 0) {
    return invalidResult(
      state,
      "invalidFill",
      "Movable zone reposition takes one movement fill.",
    );
  }
  const issue = repositionMovementFillIssue(fill, hole);
  if (issue !== null) return invalidResult(state, "invalidFill", issue);
  const spent = spendAction(state.currentTurnResources, "magic");
  return Result.isFailure(spent)
    ? invalidResult(
        state,
        "staleSubject",
        "Movable zone reposition requires an available Magic action.",
      )
    : resolvedResult({ ...state, currentTurnResources: spent.success });
}
