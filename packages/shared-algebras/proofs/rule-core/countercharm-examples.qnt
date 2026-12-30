// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.failed-saving-throw-reaction-reroll

module countercharmExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import countercharm.* from "./countercharm"
  import d20TestRollMode as mode from "./d20-test-roll-mode"
  import unitFeatureFailedSavingThrowRerollCore as save from "./unit-feature-failed-saving-throw-reroll-core"

  pure val charmFailedOnSelf = {
    earned: true,
    target: OwnSavingThrow,
    sourceConditions: Set(SourceAppliesCharmed),
    original: { naturalD20: 8, succeeded: false },
  }
  pure val noOtherModeSources = { advantage: false, disadvantage: false }

  run test_countercharm_admits_the_current_failed_save_with_its_source_and_range = {
    val turn = initialTurnProcedureState
    val frightenedOther = {
      ...charmFailedOnSelf,
      target: OtherCreatureSavingThrow(30),
      sourceConditions: Set(SourceAppliesFrightened, OtherSourceCondition),
    }
    all {
      assert(countercharmOffered(turn, charmFailedOnSelf)),
      assert(countercharmOffered(turn, frightenedOther)),
      assert(not(countercharmOffered(turn, frightenedOther.with("target", OtherCreatureSavingThrow(31))))),
      assert(not(countercharmOffered(turn, frightenedOther.with("target", OtherCreatureSavingThrow(-1))))),
      assert(not(countercharmOffered(turn, frightenedOther.with("sourceConditions", Set(OtherSourceCondition))))),
      assert(not(countercharmOffered(turn, charmFailedOnSelf.with("earned", false)))),
      assert(not(countercharmOffered(turn, charmFailedOnSelf.with("original", { naturalD20: 15, succeeded: true })))),
      assert(not(countercharmOffered(spendReaction(turn), charmFailedOnSelf))),
    }
  }

  run test_countercharm_replaces_the_save_and_spends_the_reaction_only_when_taken = {
    val turn = initialTurnProcedureState
    val unused = resolveCountercharm(turn, charmFailedOnSelf, noOtherModeSources, CountercharmUnused)
    val take = CountercharmSelected({ replacement: CountercharmTwoD20s({ first: 14, second: 2 }), succeeded: false })
    val resolved = resolveCountercharm(turn, charmFailedOnSelf, noOtherModeSources, take)
    val exhausted = resolveCountercharm(resolved.reactionTurn, charmFailedOnSelf, noOtherModeSources, take)
    all {
      assert(not(unused.invalid)),
      assert(unused.reactionTurn == turn),
      assert(unused.effective == charmFailedOnSelf.original),
      assert(not(resolved.invalid)),
      assert(resolved.reactionTurn == spendReaction(turn)),
      assert(resolved.effective == { naturalD20: 14, succeeded: false }),
      assert(exhausted.invalid),
      assert(exhausted.reactionTurn == resolved.reactionTurn),
      assert(exhausted.effective == charmFailedOnSelf.original),
    }
  }

  run test_countercharm_composes_new_roll_modes_without_reusing_original_dice = {
    val turn = initialTurnProcedureState
    val disadvantaged = { advantage: false, disadvantage: true }
    val cancellingRoll = CountercharmSelected({ replacement: CountercharmOneD20(17), succeeded: true })
    val resolved = resolveCountercharm(turn, charmFailedOnSelf, disadvantaged, cancellingRoll)
    val wrongDice = resolveCountercharm(turn, charmFailedOnSelf, noOtherModeSources, cancellingRoll)
    all {
      assert(countercharmReplacementMode(noOtherModeSources) == mode::AdvantageD20TestRoll),
      assert(countercharmReplacementMode({ advantage: true, disadvantage: false }) == mode::AdvantageD20TestRoll),
      assert(countercharmReplacementMode(disadvantaged) == mode::NormalD20TestRoll),
      assert(not(resolved.invalid)),
      assert(resolved.effective == { naturalD20: 17, succeeded: true }),
      assert(wrongDice.invalid),
      assert(wrongDice.reactionTurn == turn),
      assert(wrongDice.effective == charmFailedOnSelf.original),
    }
  }

  run test_countercharm_observes_the_outcome_that_stands_when_offered = {
    val earlierReroll = {
      hasFeature: true,
      usesRemaining: 1,
      classLevel: 9,
      original: charmFailedOnSelf.original,
      rolledD20s: save::FailedSavingThrowOneD20,
      decision: save::FailedSavingThrowRerollSelected({ replacement: { naturalD20: 16, succeeded: true } }),
    }
    val corrected = save::resolveFailedSavingThrowReroll(earlierReroll)
    val stillFailed = save::resolveFailedSavingThrowReroll({
      ...earlierReroll,
      decision: save::FailedSavingThrowRerollSelected({ replacement: { naturalD20: 2, succeeded: false } }),
    })
    all {
      assert(corrected.admitted),
      assert(stillFailed.admitted),
      assert(not(countercharmOffered(initialTurnProcedureState, charmFailedOnSelf.with("original", corrected.effective)))),
      assert(countercharmOffered(initialTurnProcedureState, charmFailedOnSelf.with("original", stillFailed.effective))),
    }
  }
}
