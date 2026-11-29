// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-fly-speed-grant
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module ongoingFeatureFlySpeedGrantCore {
  // RAW anchors:
  // - character-origins.md: Draconic Flight (character level 5; a Bonus Action;
  //   10 minutes, or until retracted with no action, or until Incapacitated; a
  //   Fly Speed equal to your Speed; once per Long Rest).
  // - rules-glossary.md: Flying (you fall if your Fly Speed is reduced to 0
  //   unless you can hover) and Fly Speed.
  // - UBIQUITOUS_LANGUAGE.md: Speed and Long Rest.

  /** Ten minutes in rounds of six seconds. */
  pure val TEN_MINUTES_IN_ROUNDS = 100

  type OngoingFlightFeature = {
    acquiredAtCharacterLevel: int,
    durationRounds: int,
  }

  type OngoingFlightState = {
    characterLevel: int,
    usesRemaining: int,
    hasBonusAction: bool,
    incapacitated: bool,
    inWildShape: bool,
    roundsRemaining: int,
    active: bool,
  }

  type OngoingFlightEnd =
    | NoFlightEnd
    | FlightEndAsksFall

  pure def flightFeatureAvailable(
    feature: OngoingFlightFeature,
    state: OngoingFlightState
  ): bool = and {
    state.characterLevel >= feature.acquiredAtCharacterLevel,
    state.usesRemaining > 0,
    state.hasBonusAction,
    not(state.incapacitated),
    not(state.active),
    not(state.inWildShape),
  }

  /** Starting the feature spends the Bonus Action and its one use. */
  pure def activateFlight(
    feature: OngoingFlightFeature,
    state: OngoingFlightState
  ): OngoingFlightState =
    if (flightFeatureAvailable(feature, state))
      {
        ...state,
        usesRemaining: state.usesRemaining - 1,
        hasBonusAction: false,
        roundsRemaining: feature.durationRounds,
        active: true,
      }
    else state

  /** The feature lasts while it is active and its bearer is not Incapacitated. */
  pure def flightActive(state: OngoingFlightState): bool =
    state.active and not(state.incapacitated) and state.roundsRemaining > 0

  pure def flySpeedFeet(state: OngoingFlightState, speedFeet: int): int =
    if (flightActive(state)) speedFeet else 0

  /** Retracting the wings takes no action. */
  pure def dismissFlight(state: OngoingFlightState): OngoingFlightState =
    if (flightActive(state)) { ...state, active: false } else state

  /** Wild Shape ends the active species trait (ASSUMPTIONS.md A77). */
  pure def enterWildShapeDuringFlight(state: OngoingFlightState): OngoingFlightState =
    { ...dismissFlight(state), inWildShape: true }

  pure def leaveWildShapeDuringFlight(state: OngoingFlightState): OngoingFlightState =
    { ...state, inWildShape: false }

  pure def elapseRound(state: OngoingFlightState): OngoingFlightState =
    if (state.active)
      {
        ...state,
        roundsRemaining: state.roundsRemaining - 1,
        active: state.roundsRemaining - 1 > 0,
      }
    else state

  /** An active feature whose Fly Speed went away asks whether its creature falls. */
  pure def flightEnd(
    prior: OngoingFlightState,
    after: OngoingFlightState
  ): OngoingFlightEnd =
    if (flightActive(prior) and not(flightActive(after))) FlightEndAsksFall
    else NoFlightEnd
}
