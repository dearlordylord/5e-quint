// -*- mode: Bluespec; -*-

module statBlockFailedSavingThrowSuccessCoreExamples {
  import statBlockFailedSavingThrowSuccessCore.* from "./stat-block-failed-saving-throw-success-core"

  // Lich: "Legendary Resistance (4/Day, or 5/Day in Lair)".
  pure val lichUses = LairBonusUses({ usesOutsideLair: 4, additionalUsesInLair: 1 })

  pure val failedSave: FailedSavingThrowSuccessFacts = {
    usesRemaining: 3,
    earlierDecisionsMade: true,
    succeeded: false,
    decision: FailedSavingThrowSuccessUndecided,
  }

  run test_the_lair_gives_one_more_use = all {
    assert(startingUses(lichUses, OutsideLair) == StartingUsesKnown(4)),
    assert(startingUses(lichUses, InLair) == StartingUsesKnown(5)),
    assert(startingUses(lichUses, LairPresenceUnknown) == StartingUsesNeedLairPresence),
  }

  // Balor: "Legendary Resistance (3/Day)".
  run test_fixed_uses_ignore_the_lair = all {
    assert(startingUses(FixedUses(3), InLair) == StartingUsesKnown(3)),
    assert(startingUses(FixedUses(3), OutsideLair) == StartingUsesKnown(3)),
    assert(startingUses(FixedUses(3), LairPresenceUnknown) == StartingUsesKnown(3)),
  }

  run test_a_failed_save_waits_for_the_choice = {
    val result = resolveFailedSavingThrowSuccess(failedSave)
    all {
      assert(result.offered),
      assert(result.pending),
      assert(not(result.invalid)),
      assert(result.usesRemainingAfter == 3),
    }
  }

  run test_choosing_to_succeed_spends_a_use = {
    val result = resolveFailedSavingThrowSuccess({
      ...failedSave,
      decision: FailedSavingThrowSuccessChosen,
    })
    all {
      assert(result.succeeded),
      assert(not(result.pending)),
      assert(not(result.invalid)),
      assert(result.usesRemainingAfter == 2),
    }
  }

  run test_declining_keeps_the_failure_and_the_use = {
    val result = resolveFailedSavingThrowSuccess({
      ...failedSave,
      decision: FailedSavingThrowSuccessDeclined,
    })
    all {
      assert(not(result.succeeded)),
      assert(not(result.pending)),
      assert(not(result.invalid)),
      assert(result.usesRemainingAfter == 3),
    }
  }

  run test_a_successful_save_is_not_offered_and_refuses_a_decision = {
    val success = { ...failedSave, succeeded: true }
    val undecided = resolveFailedSavingThrowSuccess(success)
    val chosen = resolveFailedSavingThrowSuccess({
      ...success,
      decision: FailedSavingThrowSuccessChosen,
    })
    all {
      assert(not(undecided.offered)),
      assert(not(undecided.pending)),
      assert(not(undecided.invalid)),
      assert(chosen.invalid),
      assert(chosen.usesRemainingAfter == 3),
    }
  }

  run test_without_a_use_left_the_failure_stands = {
    val spent = { ...failedSave, usesRemaining: 0 }
    val undecided = resolveFailedSavingThrowSuccess(spent)
    val chosen = resolveFailedSavingThrowSuccess({
      ...spent,
      decision: FailedSavingThrowSuccessChosen,
    })
    all {
      assert(not(undecided.offered)),
      assert(not(undecided.pending)),
      assert(not(undecided.succeeded)),
      assert(chosen.invalid),
      assert(not(chosen.succeeded)),
      assert(chosen.usesRemainingAfter == 0),
    }
  }

  run test_the_choice_waits_for_rerolls_and_added_dice = {
    val early = { ...failedSave, earlierDecisionsMade: false }
    val undecided = resolveFailedSavingThrowSuccess(early)
    val chosen = resolveFailedSavingThrowSuccess({
      ...early,
      decision: FailedSavingThrowSuccessChosen,
    })
    all {
      assert(not(undecided.offered)),
      assert(chosen.invalid),
      assert(chosen.usesRemainingAfter == 3),
    }
  }
}
