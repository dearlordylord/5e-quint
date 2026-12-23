// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-drop-held-and-dash-away

module spellDropAndDashAwayExamples {
  import spellDropAndDashAway.* from "./spell-drop-and-dash-away"

  // The start of a turn at Speed 30 with an action to Dash with.
  pure val FRESH: Turn = {
    speed: 30,
    movementLeft: 30,
    canDash: true,
    fled: false,
  }

  run test_drop_and_dash_failed_save_drops_and_frightens =
    all {
      assert(castingSave(false, false) == { dropsHeld: true, frightened: true }),
      assert(castingSave(false, true) == { dropsHeld: true, frightened: false }),
      assert(castingSave(true, false) == { dropsHeld: false, frightened: false }),
    }

  run test_drop_and_dash_flight_is_pending_once_each_turn =
    all {
      assert(flightIsPending(true, FRESH)),
      assert(not(flightIsPending(false, FRESH))),
      assert(not(flightIsPending(true, flee(FRESH, Route(60))))),
      assert(not(flightIsPending(true, flee(FRESH, Route(25))))),
      assert(not(flightIsPending(true, flee(FRESH, NowhereToMove)))),
    }

  run test_drop_and_dash_route_fits_the_movement_with_a_dash =
    all {
      assert(flightIsLegal(FRESH, Route(60))),
      assert(not(flightIsLegal(FRESH, Route(65)))),
      assert(not(flightIsLegal(FRESH, Route(0)))),
      assert(flightIsLegal(FRESH, NowhereToMove)),
      assert(not(flightIsLegal({ ...FRESH, canDash: false }, Route(35)))),
      assert(flightIsLegal({ ...FRESH, canDash: false }, Route(30))),
    }

  run test_drop_and_dash_takes_the_dash_only_with_a_route =
    all {
      assert(not(flee(FRESH, Route(25)).canDash)),
      assert(flee(FRESH, Route(25)).movementLeft == 35),
      assert(flee(FRESH, NowhereToMove).canDash),
      assert(flee(FRESH, NowhereToMove).movementLeft == 30),
    }

  run test_drop_and_dash_creature_that_cannot_move_has_its_turn =
    assert(not(flightIsPending(true, { ...FRESH, speed: 0, movementLeft: 0 })))

  run test_drop_and_dash_saves_only_out_of_line_of_sight =
    all {
      assert(not(endTurnSaveIsDue(true, WithinLineOfSight))),
      assert(endTurnSaveIsDue(true, OutOfLineOfSight)),
      assert(not(endTurnSaveIsDue(false, OutOfLineOfSight))),
      assert(frightenedAfterTurn(true, WithinLineOfSight, true)),
      assert(frightenedAfterTurn(true, OutOfLineOfSight, false)),
      assert(not(frightenedAfterTurn(true, OutOfLineOfSight, true))),
    }
}
