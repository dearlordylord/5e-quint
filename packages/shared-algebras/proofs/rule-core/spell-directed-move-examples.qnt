// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-directed-movement

module spellDirectedMoveExamples {
  import spellDirectedMove.* from "./spell-directed-move"

  // The target's turn in round 2, at Speed 30.
  pure val TURN: Turn = {
    round: 2,
    canMove: true,
    movementLeft: 30,
  }

  // Failed the save, then was directed in round 2 before its turn.
  pure val DIRECTED: SpellOnTarget = designate(castingSave(false), 2, false)

  run test_directed_move_failed_save_charms_without_a_direction =
    all {
      assert(castingSave(false) == CharmedByCaster(NoDirection)),
      assert(castingSave(true) == NotAffected),
      assert(not(moveIsPending(castingSave(false), TURN))),
    }

  run test_directed_move_direction_is_for_the_next_turn =
    all {
      assert(DIRECTED == CharmedByCaster(MoveInRound(2))),
      assert(moveIsPending(DIRECTED, TURN)),
      assert(not(moveIsPending(DIRECTED, { ...TURN, round: 3 }))),
      assert(not(moveIsPending(designate(DIRECTED, 2, true), TURN))),
      assert(moveIsPending(designate(DIRECTED, 2, true), { ...TURN, round: 3 })),
      assert(designate(NotAffected, 2, false) == NotAffected),
    }

  run test_directed_move_route_fits_the_movement_left =
    all {
      assert(moveIsLegal(TURN, Route(30))),
      assert(moveIsLegal(TURN, Route(10))),
      assert(not(moveIsLegal(TURN, Route(35)))),
      assert(not(moveIsLegal(TURN, Route(0)))),
      assert(moveIsLegal(TURN, NowhereToGo)),
    }

  run test_directed_move_leaves_what_the_route_did_not_use =
    all {
      assert(turnAfterMove(TURN, Route(10)).movementLeft == 20),
      assert(turnAfterMove(TURN, NowhereToGo) == TURN),
    }

  run test_directed_move_is_made_once =
    all {
      assert(not(moveIsPending(spellAfterMove(DIRECTED, Route(10), false), TURN))),
      assert(not(moveIsPending(spellAfterMove(DIRECTED, NowhereToGo, false), TURN))),
    }

  run test_directed_move_save_follows_the_move =
    all {
      assert(saveIsDueAfter(Route(5))),
      assert(not(saveIsDueAfter(NowhereToGo))),
      assert(spellAfterMove(DIRECTED, Route(5), true) == NotAffected),
      assert(spellAfterMove(DIRECTED, Route(5), false) == CharmedByCaster(NoDirection)),
      assert(spellAfterMove(DIRECTED, NowhereToGo, true) == CharmedByCaster(NoDirection)),
      assert(spellAfterMove(NotAffected, Route(5), true) == NotAffected),
    }

  run test_directed_move_creature_that_cannot_move_has_its_turn =
    all {
      assert(not(moveIsPending(DIRECTED, { ...TURN, canMove: false }))),
      assert(not(moveIsPending(DIRECTED, { ...TURN, movementLeft: 0 }))),
    }
}
