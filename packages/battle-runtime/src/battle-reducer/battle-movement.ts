import { markMovementSpentForMovementActionBonusActionExclusion } from "@dnd/shared-algebras/action-economy-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleCreatureState,
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import {
  currentActorId,
  normalizeBattleGrapples,
} from "./creature-state-leaves.ts";
import {
  selfAltitudeMovementStillValid,
  applyControlledVerticalSuspensionMovement,
} from "./controlled-vertical-suspension.ts";
import { readiedMovementBudgetForActor } from "./movement-holes.ts";
import { plainStepMovementActivity } from "./movement-path.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
} from "./movement-speed.ts";

/**
 * Whether the battle, as it is now, still lets the creature make a movement that
 * it declared: what the movement costs has to fit what is left to move.
 */
export function battleMovementCanStillBeMade(
  state: BattleState,
  movement: BattleResolvedMovement,
): boolean {
  const mover = state.combatants.get(movement.moverId);
  return mover !== undefined && moverCanStillMove(state, mover, movement);
}

function moverCanStillMove(
  state: BattleState,
  mover: BattleCreatureState,
  movement: BattleResolvedMovement,
): boolean {
  const { moverId, speedKind, movementCostFeet, spendsTurnMovement, crawled } =
    movement;
  const budgetFeet = spendsTurnMovement
    ? battleMovementBudgetForActor(state, moverId, speedKind).remainingFeet
    : readiedMovementBudgetForActor(state, moverId, speedKind);
  return (
    combatantCanMoveWithBudget(state, moverId, budgetFeet) &&
    Number(movementCostFeet) <= Number(budgetFeet) &&
    suspensionMoveCanStillComplete(state, mover, movement) &&
    // Prone since it declared a walk: its only movement is now to crawl.
    (crawled === true || plainStepMovementActivity(state, mover) !== "crawling")
  );
}

function suspensionMoveCanStillComplete(
  state: BattleState,
  mover: BattleCreatureState,
  movement: BattleResolvedMovement,
): boolean {
  const suspension = movement.controlledVerticalSuspensionMovement;
  if (suspension?.movementMode !== "selfAltitude") return true;
  return selfAltitudeMovementStillValid(
    state,
    mover,
    suspension,
    movement.spendsTurnMovement,
  );
}

/**
 * The battle once the movement is made. A mover that can't make it any more,
 * because a hit since it was declared left it too little Speed or knocked it
 * Prone, stays, and spends no movement (ASSUMPTIONS A160, A190).
 */
export function applyBattleMovement(
  state: BattleState,
  movement: BattleResolvedMovement,
): BattleState {
  const mover = state.combatants.get(movement.moverId);
  if (mover === undefined || !moverCanStillMove(state, mover, movement)) {
    return state;
  }
  const nextMover = movement.spendsTurnMovement
    ? {
        ...mover,
        movementSpentFeet: movementFeet(
          Number(mover.movementSpentFeet) + Number(movement.movementCostFeet),
        ),
      }
    : mover;
  const landedMover =
    movement.fixedCostMovementReplacement?.landing
      .difficultTerrainAcrobatics === "failed"
      ? battleCreatureStateWithKnockOutPreservedConditions(
          nextMover,
          applyCondition(nextMover.standaloneConditions, "prone"),
        )
      : nextMover;
  const combatants = new Map(state.combatants).set(
    movement.moverId,
    landedMover,
  );
  const movedState = normalizeBattleGrapples({
    ...state,
    currentTurnResources:
      movement.spendsTurnMovement && movement.moverId === currentActorId(state)
        ? markMovementSpentForMovementActionBonusActionExclusion(
            state.currentTurnResources,
          )
        : state.currentTurnResources,
    combatants,
  });
  return applyControlledVerticalSuspensionMovement(movedState, movement);
}
