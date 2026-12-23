// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-turn-start-poison-area

module spellTurnStartPoisonAreaExamples {
  import spellTurnStartPoisonArea.* from "./spell-turn-start-poison-area"

  pure val TURN: Turn = {
    saveSettled: false,
    poisonedByCloud: false,
    immuneToPoisoned: false,
    actionLeft: true,
    bonusActionLeft: true,
    movementLeft: 30,
  }

  run test_turn_start_poison_area_save_is_due_once_from_who_started_there =
    all {
      assert(saveIsDue(CloudPresent, true, TURN)),
      assert(not(saveIsDue(CloudPresent, false, TURN))),
      assert(not(saveIsDue(CloudGone, true, TURN))),
      assert(not(saveIsDue(CloudPresent, true, turnAfterSave(TURN, true)))),
      assert(not(saveIsDue(CloudPresent, true, turnAfterSave(TURN, false)))),
      assert(saveIsDue(CloudPresent, true, nextTurn(turnAfterSave(TURN, false), 30))),
    }

  run test_turn_start_poison_area_failed_save_leaves_only_movement = {
    val failed = turnAfterSave(TURN, false)
    all {
      assert(failed.poisonedByCloud),
      assert(not(canTakeAction(failed))),
      assert(not(canTakeBonusAction(failed))),
      assert(canMove(failed)),
      assert(canTakeAction(turnAfterSave(TURN, true))),
      assert(canTakeBonusAction(turnAfterSave(TURN, true))),
    }
  }

  run test_turn_start_poison_area_bar_needs_the_condition = {
    val immune = turnAfterSave({ ...TURN, immuneToPoisoned: true }, false)
    val failed = turnAfterSave(TURN, false)
    all {
      assert(not(immune.poisonedByCloud)),
      assert(canTakeAction(immune)),
      assert(canTakeBonusAction(immune)),
      assert(canTakeAction(turnAfterPoisonedEnds(failed))),
      assert(canTakeBonusAction(turnAfterPoisonedEnds(failed))),
      assert(canTakeAction({ ...failed, immuneToPoisoned: true })),
      assert(not(canTakeAction(turnAfterPoisonedEnds({ ...failed, actionLeft: false })))),
    }
  }

  run test_turn_start_poison_area_condition_ends_with_the_turn = {
    val following = nextTurn(turnAfterSave(TURN, false), 30)
    all {
      assert(not(following.poisonedByCloud)),
      assert(canTakeAction(following)),
      assert(canTakeBonusAction(following)),
    }
  }

  run test_turn_start_poison_area_every_end_clears_the_cloud =
    all {
      assert(heavilyObscured(CloudPresent)),
      assert(Set(ConcentrationEnds, DurationEnds, StrongWind).forall(end =>
        not(heavilyObscured(cloudAfter(end))) and
        not(saveIsDue(cloudAfter(end), true, TURN)))),
    }
}
