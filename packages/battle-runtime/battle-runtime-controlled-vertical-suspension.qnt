// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.LEVITATED_CREATURE_LIFECYCLE

module battleRuntimeControlledVerticalSuspension {
  type SelfSuspensionMovement = {
    altitudeFeet: int,
    verticalPathFeet: int,
    ordinaryMovementFeet: int,
    speedFeet: int,
  }

  pure def selfSuspensionMovementInitial: SelfSuspensionMovement = {
    altitudeFeet: 20, verticalPathFeet: 0, ordinaryMovementFeet: 0, speedFeet: 30,
  }

  pure def selfSuspensionMovementIsLegal(
    state: SelfSuspensionMovement, directionUp: bool, distanceFeet: int,
  ): bool = and {
    distanceFeet > 0,
    state.verticalPathFeet + distanceFeet <= 20,
    state.ordinaryMovementFeet + distanceFeet <= state.speedFeet,
    directionUp or distanceFeet <= state.altitudeFeet,
  }

  pure def selfSuspensionMovementAfter(
    state: SelfSuspensionMovement, directionUp: bool, distanceFeet: int,
  ): SelfSuspensionMovement =
    if (selfSuspensionMovementIsLegal(state, directionUp, distanceFeet)) {
      ...state,
      altitudeFeet: state.altitudeFeet + (if (directionUp) distanceFeet else -distanceFeet),
      verticalPathFeet: state.verticalPathFeet + distanceFeet,
      ordinaryMovementFeet: state.ordinaryMovementFeet + distanceFeet,
    } else state

  pure def selfSuspensionClimbingAfter(
    state: SelfSuspensionMovement, distanceFeet: int,
  ): SelfSuspensionMovement =
    if (distanceFeet > 0 and state.ordinaryMovementFeet + distanceFeet * 2 <= state.speedFeet)
      { ...state, ordinaryMovementFeet: state.ordinaryMovementFeet + distanceFeet * 2 }
    else state

  pure def selfSuspensionNextTurn(state: SelfSuspensionMovement): SelfSuspensionMovement =
    { ...state, verticalPathFeet: 0, ordinaryMovementFeet: 0 }

  pure def selfSuspensionRecast(state: SelfSuspensionMovement): SelfSuspensionMovement =
    { ...state, altitudeFeet: 20 }

  pure def controlledVerticalSuspensionInitialRiseMaxFeet: int = 20
  pure def controlledVerticalSuspensionAltitudeChangeMaxFeet: int = 20
  pure def controlledVerticalSuspensionControlRangeFeet: int = 60
  pure def controlledVerticalSuspensionDurationTicks: int = 100

  pure def controlledVerticalSuspensionInitialRiseIsLegal(distanceFeet: int, maximumFeet: int): bool =
    distanceFeet >= 0 and distanceFeet <= maximumFeet

  pure def controlledVerticalSuspensionChangeIsLegal(distanceFeet: int, maximumFeet: int): bool =
    distanceFeet > 0 and distanceFeet <= maximumFeet

  pure def controlledVerticalSuspensionClimbingMovementCost(
    hasClimbSpeed: bool,
    distanceFeet: int,
  ): int =
    if (hasClimbSpeed) distanceFeet else distanceFeet * 2

  pure def controlledVerticalSuspensionShiftedAltitude(
    altitudeFeet: int,
    directionUp: bool,
    distanceFeet: int,
  ): int =
    if (directionUp)
      altitudeFeet + distanceFeet
    else if (distanceFeet > altitudeFeet)
      0
    else
      altitudeFeet - distanceFeet
}
