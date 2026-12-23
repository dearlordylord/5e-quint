import { difficultyClass, movementFeet } from "@dnd/shared/types";

import type { UnhinderedMovementEffect } from "./active-effect/types.ts";
import {
  battleProcedureExecutionRefForTest,
  battleStateWithAllocatedEffectForTest,
  elapsedTimeTicks,
} from "./battle-runtime.test-support.ts";
import type { BattleState, CombatantId } from "./index.ts";

export const freedomOfMovementUnitId = "freedom_of_movement";

/** Frees a creature's movement in a battle where nobody can cast the spell. */
export function withUnhinderedMovement(
  state: BattleState,
  creatureId: CombatantId,
): BattleState {
  const effect: Omit<UnhinderedMovementEffect, "effectRef"> = {
    kind: "unhinderedMovement",
    sourceProcedureRef: battleProcedureExecutionRefForTest(
      "unhindered-movement",
    ),
    sourceCombatantId: creatureId,
    restraintEscapeCostFeet: movementFeet(5),
    expiresAt: { kind: "duration", durationTicks: elapsedTimeTicks(600) },
  };
  return battleStateWithAllocatedEffectForTest({
    state,
    ownerId: creatureId,
    effect,
  });
}

/** The battle with one creature Grappled by another. */
export function withGrapple(
  state: BattleState,
  grapplerId: CombatantId,
  targetId: CombatantId,
): BattleState {
  return {
    ...state,
    grapples: [
      ...state.grapples,
      {
        grapplerId,
        targetId,
        escapeDc: difficultyClass(12),
        reachFeet: movementFeet(5),
        hand: "left",
      },
    ],
  };
}
