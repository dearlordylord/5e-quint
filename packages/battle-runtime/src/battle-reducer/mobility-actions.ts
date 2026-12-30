import { movementFeet, type MovementFeet } from "@dnd/shared/types";
import type { BattleMovementSpeedKind } from "../battle-subjects.ts";
import type {
  BattleCreatureState,
  BattleState,
  BattleTurnResources,
} from "../battle-state-execution.ts";
import { effectiveMovementSpeed } from "./movement-speed-facts.ts";

/** Dash [Action]: "The increase equals your Speed after applying any modifiers." */
export const dashIncreaseFeet = (
  state: BattleState,
  creature: BattleCreatureState,
  speedKind: BattleMovementSpeedKind,
): MovementFeet => effectiveMovementSpeed(state, creature, speedKind);

export function applyDashToActor(
  state: BattleState,
  actor: BattleCreatureState,
  speedKind: BattleMovementSpeedKind,
  spentResources: BattleTurnResources,
): BattleState {
  const increase = dashIncreaseFeet(state, actor, speedKind);
  return {
    ...state,
    currentTurnResources: {
      ...spentResources,
      dashMovementBonusFeet: movementFeet(
        Number(spentResources.dashMovementBonusFeet) + Number(increase),
      ),
    },
  };
}

export function applyDisengage(
  state: BattleState,
  spentResources: BattleTurnResources,
): BattleState {
  return {
    ...state,
    currentTurnResources: { ...spentResources, disengaged: true },
  };
}
