// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-fly-speed-grant

module ongoingFeatureFlySpeedGrantCoreExamples {
  import ongoingFeatureFlySpeedGrantCore.* from "./ongoing-feature-fly-speed-grant-core"

  pure val draconicFlight: OngoingFlightFeature = {
    acquiredAtCharacterLevel: 5,
    durationRounds: TEN_MINUTES_IN_ROUNDS,
  }

  pure def grounded(level: int): OngoingFlightState = {
    characterLevel: level,
    usesRemaining: 1,
    hasBonusAction: true,
    incapacitated: false,
    inWildShape: false,
    roundsRemaining: 0,
    active: false,
  }

  run test_flight_needs_character_level_five = {
    all {
      assert(not(flightFeatureAvailable(draconicFlight, grounded(4)))),
      assert(flightFeatureAvailable(draconicFlight, grounded(5))),
      assert(flySpeedFeet(activateFlight(draconicFlight, grounded(4)), 30) == 0),
    }
  }

  run test_activation_spends_bonus_action_and_use_for_fly_speed_equal_to_speed = {
    val flying = activateFlight(draconicFlight, grounded(5))
    all {
      assert(flySpeedFeet(flying, 30) == 30),
      assert(not(flying.hasBonusAction)),
      assert(flying.usesRemaining == 0),
      assert(not(flightFeatureAvailable(draconicFlight, { ...flying, active: false, hasBonusAction: true }))),
    }
  }

  run test_dismissal_and_incapacitation_end_flight_and_ask_about_a_fall = {
    val flying = activateFlight(draconicFlight, grounded(5))
    val dismissed = dismissFlight(flying)
    val incapacitated = { ...flying, incapacitated: true }
    all {
      assert(flySpeedFeet(dismissed, 30) == 0),
      assert(dismissed.hasBonusAction == flying.hasBonusAction),
      assert(flightEnd(flying, dismissed) == FlightEndAsksFall),
      assert(flySpeedFeet(incapacitated, 30) == 0),
      assert(flightEnd(flying, incapacitated) == FlightEndAsksFall),
      assert(flightEnd(grounded(5), dismissFlight(grounded(5))) == NoFlightEnd),
    }
  }

  run test_flight_lasts_ten_minutes = {
    val flying = activateFlight(draconicFlight, grounded(5))
    val lastRound = { ...flying, roundsRemaining: 1 }
    all {
      assert(flightActive(elapseRound(flying))),
      assert(not(flightActive(elapseRound(lastRound)))),
      assert(flightEnd(lastRound, elapseRound(lastRound)) == FlightEndAsksFall),
    }
  }

  run test_wild_shape_ends_draconic_flight_and_asks_about_a_fall = {
    val flying = activateFlight(draconicFlight, grounded(5))
    val beast = enterWildShapeDuringFlight(flying)
    val freshBeast = enterWildShapeDuringFlight(grounded(5))
    all {
      assert(not(flightActive(beast))),
      assert(beast.usesRemaining == flying.usesRemaining),
      assert(flightEnd(flying, beast) == FlightEndAsksFall),
      assert(flightEnd(grounded(5), freshBeast) == NoFlightEnd),
      assert(not(flightActive(leaveWildShapeDuringFlight(beast)))),
      assert(not(flightFeatureAvailable(draconicFlight, freshBeast))),
      assert(flightFeatureAvailable(draconicFlight, leaveWildShapeDuringFlight(freshBeast))),
    }
  }
}
