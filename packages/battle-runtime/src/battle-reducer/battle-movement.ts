import { markMovementSpentForMovementActionBonusActionExclusion } from "@dnd/shared-algebras/action-economy-algebra";
import { applyCondition } from "@dnd/shared-algebras/conditions-algebra";
import { movementFeet } from "@dnd/shared/types";
import type {
  BattleResolvedMovement,
  BattleState,
} from "../battle-state-execution.ts";
import { battleCreatureStateWithKnockOutPreservedConditions } from "./creature-state-execution.ts";
import {
  currentActorId,
  normalizeBattleGrapples,
} from "./creature-state-leaves.ts";
import { updateControlledVerticalSuspensionAltitude } from "./controlled-vertical-suspension.ts";
import { readiedMovementBudgetForActor } from "./movement-holes.ts";
import { plainStepMovementActivity } from "./movement-path.ts";
import {
  battleMovementBudgetForActor,
  combatantCanMoveWithBudget,
} from "./movement-speed.ts";

/**
 * The battle once the movement is made. A mover that can't make it any more,
 * because a hit since it was declared took its Speed or knocked it Prone,
 * stays, and spends no movement (ASSUMPTIONS A160).
 */
export function applyBattleMovement(
  state: BattleState,
  movement: BattleResolvedMovement,
): BattleState {
  const mover = state.combatants.get(movement.moverId);
  if (
    mover === undefined ||
    !combatantCanMoveWithBudget(
      state,
      movement.moverId,
      movement.spendsTurnMovement
        ? battleMovementBudgetForActor(
            state,
            movement.moverId,
            movement.speedKind,
          ).remainingFeet
        : readiedMovementBudgetForActor(
            state,
            movement.moverId,
            movement.speedKind,
          ),
    ) ||
    // Prone since it declared a walk: its only movement is now to crawl.
    (movement.crawled !== true &&
      plainStepMovementActivity(state, mover) === "crawling")
  ) {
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
  const controlledVerticalSuspensionMovement =
    movement.controlledVerticalSuspensionMovement;
  return controlledVerticalSuspensionMovement?.altitudeChange === undefined
    ? movedState
    : updateControlledVerticalSuspensionAltitude({
        state: movedState,
        targetId: movement.moverId,
        effectRef: controlledVerticalSuspensionMovement.effectRef,
        sourceCombatantId:
          controlledVerticalSuspensionMovement.sourceCombatantId,
        sourceProcedureRef:
          controlledVerticalSuspensionMovement.sourceProcedureRef,
        change: controlledVerticalSuspensionMovement.altitudeChange,
      });
}
