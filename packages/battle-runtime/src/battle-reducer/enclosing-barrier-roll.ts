// UNIT-PROFILE-COVERAGE: runtime-owner spell.invocation-enclosing-barrier
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.ENCLOSING_BARRIER
//
// The action with which an enclosed creature moves its barrier.
// RAW: .references/srd-5.2.1/spells.md, "Resilient Sphere" ("An enclosed
// creature can take an action to push against the sphere's walls and thus roll
// the sphere at up to half the creature's Speed.").
import { spendUnlistedAction } from "@dnd/shared-algebras/action-economy-algebra";
import { Result } from "effect";
import type {
  BattleFill,
  BattleResolutionResult,
  RollEnclosingBarrierBattleResolutionInput,
} from "../battle-state-execution.ts";
import { MOVEMENT_HOLE_ID } from "./battle-runtime-protocol.ts";
import { rollEnclosingBarrierMovementHole } from "./movement-holes.ts";
import { battleMovementPathDragsGrappledCreature } from "./movement-path.ts";
import { parseBattleMovement } from "./movement-procedures.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { invalidResult, resolvedResult } from "./result-helpers.ts";

type MovementFill = Extract<BattleFill, { readonly kind: "movement" }>;

/** The one fill that a roll takes, or null if these are others. */
function rollFill(fills: readonly BattleFill[]): MovementFill | null {
  const [fill, ...otherFills] = fills;
  return otherFills.length === 0 &&
    fill?.kind === "movement" &&
    fill.holeId === MOVEMENT_HOLE_ID &&
    isRollAlongTheGround(fill.value)
    ? fill
    : null;
}

/** A roll drags nobody and can't change the altitude of a suspended creature. */
function isRollAlongTheGround(movement: MovementFill["value"]): boolean {
  return (
    movement.speedKind === "walk" &&
    movement.provokedOpportunityAttacks.length === 0 &&
    !battleMovementPathDragsGrappledCreature(movement) &&
    movement.controlledVerticalSuspensionMovement?.altitudeChange === undefined
  );
}

/**
 * The barrier rolls with the creature in it. That isn't the creature's own
 * movement: it spends none, what slows that movement (being Prone, Difficult
 * Terrain) doesn't shorten it, and nobody outside can make an Opportunity Attack
 * through the barrier.
 */
export function resolveRollEnclosingBarrier(
  input: RollEnclosingBarrierBattleResolutionInput,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const { actorId } = subject;
  const hole = rollEnclosingBarrierMovementHole(state, actorId);
  const spent = spendUnlistedAction(state.currentTurnResources);
  if (hole === null || Result.isFailure(spent)) {
    return invalidResult(
      state,
      "staleSubject",
      "Rolling the barrier is no longer available.",
    );
  }
  if (fills.length === 0) return needsHolesResult(state, subject, [hole]);
  const fill = rollFill(fills);
  if (fill === null) {
    return invalidResult(
      state,
      "invalidFill",
      "Rolling the barrier takes one movement with the creature's Speed, which provokes no Opportunity Attacks, drags nobody and changes no altitude.",
    );
  }
  const movement = parseBattleMovement(state, actorId, fill, {
    kind: "rollOfBarrier",
    movementBudgetFeet: hole.movementBudgetFeet,
  });
  return movement.tag === "invalid"
    ? invalidResult(state, "invalidFill", movement.message)
    : resolvedResult({ ...state, currentTurnResources: spent.success });
}
