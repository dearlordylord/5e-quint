// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.bardic-inspiration-failed-d20-test unit-feature.d20-test-feature-die

module d20TestFailedTestAddedDiceCoreExamples {
  import d20TestFailedTestAddedDiceCore.* from "./d20-test-failed-test-added-dice-core"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"

  pure val tacticalMind: FeatureDieFacts = {
    dieSize: 10,
    pool: "boost",
    onAbilityChecks: true,
    onSavingThrows: false,
    refundsStillFailed: true,
    onAnyRoll: false,
  }
  pure val ownLuck: FeatureDieFacts = {
    ...tacticalMind,
    onSavingThrows: true,
    refundsStillFailed: false,
    onAnyRoll: true,
  }
  pure val boostDie = D20TestFeatureDie("boost")
  pure val luckDie = D20TestFeatureDie("luck")

  // A Fighter's Stealth check of 13 against DC 15, holding a d8 Bardic
  // Inspiration die and with one use of Second Wind left for Tactical Mind,
  // a feature die on ability checks that refunds a check that still fails.
  pure val failedCheck: AddedDiceFacts = {
    test: AbilityCheckTest({ total: 13, dc: 15 }),
    bardicInspirationDieSize: 8,
    featureDice: Map("boost" -> tacticalMind),
    featureDiePools: Map("boost" -> 1),
    decisions: [],
  }

  // A failed saving throw by a creature holding a d6 Bardic Inspiration die,
  // whose feature die (Tactical Mind) names only ability checks.
  pure val failedSave: AddedDiceFacts = {
    test: RuledSavingThrow({ succeeded: false }),
    bardicInspirationDieSize: 6,
    featureDice: Map("boost" -> tacticalMind),
    featureDiePools: Map("boost" -> 1),
    decisions: [],
  }

  // Dark One's Own Luck: a feature die on any ability check or saving throw,
  // one that succeeds too, with no refund.
  pure def withOwnLuck(facts: AddedDiceFacts): AddedDiceFacts =
    { ...facts, featureDice: Map("boost" -> ownLuck) }

  pure def rolled(source: AddedDieSource, dieRoll: int): AddedDieDecision =
    { source: source, choice: AddedDieRolled({ dieRoll: dieRoll, ruledSucceeded: false }) }

  pure def declined(source: AddedDieSource): AddedDieDecision =
    { source: source, choice: AddedDieDeclined }

  run test_failed_check_offers_both_dice = {
    val result = resolveAddedDice(failedCheck)
    all {
      assert(not(result.invalid)),
      assert(result.bardicInspirationOffered),
      assert(result.featureDiceOffered.contains("boost")),
      assert(not(result.succeeded)),
    }
  }

  run test_boost_that_turns_the_check_spends_its_use = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [rolled(boostDie, 3)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.test == AbilityCheckTest({ total: 16, dc: 15 })),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
      assert(not(result.bardicInspirationOffered)),
    }
  }

  run test_boost_on_a_check_that_still_fails_keeps_its_use = {
    val result = resolveAddedDice({
      ...failedCheck,
      bardicInspirationDieSize: 0,
      decisions: [rolled(boostDie, 1)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.test == AbilityCheckTest({ total: 14, dc: 15 })),
      assert(result.featureDiePoolsAfter.get("boost") == 1),
    }
  }

  run test_bardic_die_after_a_boost_that_fell_short_spends_both = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [
        rolled(boostDie, 1),
        rolled(BardicInspirationDie, 2),
      ],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.bardicInspirationDieExpended),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
    }
  }

  run test_boost_after_a_bardic_die_that_fell_short_spends_both = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [
        rolled(BardicInspirationDie, 1),
        rolled(boostDie, 1),
      ],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.bardicInspirationDieExpended),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
    }
  }

  run test_bardic_die_is_expended_even_when_the_check_still_fails = {
    val result = resolveAddedDice({
      ...failedCheck,
      featureDiePools: Map("boost" -> 0),
      decisions: [rolled(BardicInspirationDie, 1)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.bardicInspirationDieExpended),
      assert(not(result.bardicInspirationOffered)),
    }
  }

  run test_decline_is_asked_again_after_another_die = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [
        declined(BardicInspirationDie),
        rolled(boostDie, 1),
      ],
    })
    all {
      assert(not(result.invalid)),
      assert(result.bardicInspirationOffered),
      assert(not(result.featureDiceOffered.contains("boost"))),
    }
  }

  run test_no_die_is_offered_on_a_check_that_succeeds = {
    val result = resolveAddedDice({
      ...failedCheck,
      test: AbilityCheckTest({ total: 15, dc: 15 }),
    })
    all {
      assert(not(result.bardicInspirationOffered)),
      assert(not(result.featureDiceOffered.contains("boost"))),
      assert(result.succeeded),
    }
  }

  run test_any_decision_on_a_check_that_succeeds_is_invalid = {
    val result = resolveAddedDice({
      ...failedCheck,
      test: AbilityCheckTest({ total: 15, dc: 15 }),
      decisions: [declined(BardicInspirationDie)],
    })
    assert(result.invalid)
  }

  run test_a_die_after_the_check_succeeded_is_invalid = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [
        rolled(boostDie, 5),
        rolled(BardicInspirationDie, 1),
      ],
    })
    all {
      assert(result.invalid),
      assert(not(result.bardicInspirationDieExpended)),
      assert(result.featureDiePoolsAfter.get("boost") == 1),
    }
  }

  run test_boost_without_a_use_is_not_offered_and_is_invalid = {
    val noUse = { ...failedCheck, featureDiePools: Map("boost" -> 0) }
    all {
      assert(not(resolveAddedDice(noUse).featureDiceOffered.contains("boost"))),
      assert(resolveAddedDice({
        ...noUse,
        decisions: [rolled(boostDie, 3)],
      }).invalid),
    }
  }

  run test_roll_outside_the_die_is_invalid = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [rolled(BardicInspirationDie, 9)],
    })
    assert(result.invalid)
  }

  run test_source_cannot_add_its_die_twice = {
    val result = resolveAddedDice({
      ...failedCheck,
      decisions: [
        rolled(BardicInspirationDie, 1),
        rolled(BardicInspirationDie, 1),
      ],
    })
    assert(result.invalid)
  }

  run test_save_takes_the_table_ruling_with_the_bardic_die = {
    val result = resolveAddedDice({
      ...failedSave,
      decisions: [{
        source: BardicInspirationDie,
        choice: AddedDieRolled({ dieRoll: 4, ruledSucceeded: true }),
      }],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_save_is_not_offered_an_ability_check_feature_die = {
    val result = resolveAddedDice(failedSave)
    all {
      assert(result.bardicInspirationOffered),
      assert(not(result.featureDiceOffered.contains("boost"))),
      assert(resolveAddedDice({
        ...failedSave,
        decisions: [rolled(boostDie, 3)],
      }).invalid),
    }
  }

  run test_without_a_bardic_die_nothing_is_offered_on_a_save = {
    val result = resolveAddedDice({ ...failedSave, bardicInspirationDieSize: 0 })
    all {
      assert(not(result.bardicInspirationOffered)),
      assert(resolveAddedDice({
        ...failedSave,
        bardicInspirationDieSize: 0,
        decisions: [declined(BardicInspirationDie)],
      }).invalid),
    }
  }

  // A failed Death Saving Throw of 6 by a creature holding a d6 Bardic
  // Inspiration die.
  pure val failedDeathSave: AddedDiceFacts = {
    ...failedSave,
    test: RolledDeathSavingThrow(unmodifiedDeathSavingThrowRoll(6)),
  }

  run test_failed_death_save_is_not_offered_an_ability_check_feature_die = {
    val result = resolveAddedDice(failedDeathSave)
    all {
      assert(result.bardicInspirationOffered),
      assert(not(result.featureDiceOffered.contains("boost"))),
      assert(not(result.succeeded)),
    }
  }

  run test_the_die_counts_toward_10_on_a_death_save = {
    val result = resolveAddedDice({
      ...failedDeathSave,
      decisions: [rolled(BardicInspirationDie, 4)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.test == RolledDeathSavingThrow({ naturalD20: 6, bonus: 4 })),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_a_die_short_of_10_leaves_the_death_save_failed = {
    val result = resolveAddedDice({
      ...failedDeathSave,
      decisions: [rolled(BardicInspirationDie, 3)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_a_1_on_the_d20_still_fails_whatever_the_die_adds = {
    val result = resolveAddedDice({
      ...failedDeathSave,
      test: RolledDeathSavingThrow(unmodifiedDeathSavingThrowRoll(1)),
      decisions: [rolled(BardicInspirationDie, 6)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_a_successful_death_save_refuses_the_die = {
    val result = resolveAddedDice({
      ...failedDeathSave,
      test: RolledDeathSavingThrow(unmodifiedDeathSavingThrowRoll(12)),
      decisions: [declined(BardicInspirationDie)],
    })
    all {
      assert(result.invalid),
      assert(not(result.bardicInspirationOffered)),
      assert(not(result.bardicInspirationDieExpended)),
    }
  }

  run test_an_ability_check_feature_die_is_refused_on_a_death_save = {
    val result = resolveAddedDice({
      ...failedDeathSave,
      decisions: [rolled(boostDie, 5)],
    })
    assert(result.invalid)
  }

  // An attack roll of 14 (a 10 on the d20) against Armor Class 15, by an
  // attacker holding a d6 Bardic Inspiration die.
  pure def missedAttack(naturalD20: int, total: int): AddedDiceFacts = {
    ...failedSave,
    test: RolledAttackRoll({
      naturalD20: naturalD20,
      total: total,
      armorClass: 15,
      criticalThreshold: 20,
    }),
  }

  run test_a_missed_attack_roll_offers_only_the_bardic_die = {
    val result = resolveAddedDice(missedAttack(10, 14))
    all {
      assert(result.bardicInspirationOffered),
      assert(not(result.featureDiceOffered.contains("boost"))),
      assert(not(result.succeeded)),
    }
  }

  run test_the_die_can_turn_the_miss_into_a_hit = {
    val result = resolveAddedDice({
      ...missedAttack(10, 14),
      decisions: [rolled(BardicInspirationDie, 2)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.test == missedAttack(10, 16).test),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_a_die_that_falls_short_is_expended_and_the_attack_misses = {
    val result = resolveAddedDice({
      ...missedAttack(6, 10),
      decisions: [rolled(BardicInspirationDie, 3)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_a_1_on_the_d20_still_misses_whatever_the_die_adds = {
    val result = resolveAddedDice({
      ...missedAttack(1, 15),
      decisions: [rolled(BardicInspirationDie, 6)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.bardicInspirationDieExpended),
    }
  }

  run test_the_die_does_not_make_a_critical_hit = {
    val result = resolveAddedDice({
      ...missedAttack(13, 14),
      decisions: [rolled(BardicInspirationDie, 6)],
    })
    match result.test {
      | RolledAttackRoll(roll) => all {
          assert(result.succeeded),
          assert(not(attackRollOutcomeIsCriticalHit(resolveAttackRoll(roll)))),
        }
      | _ => assert(false)
    }
  }

  run test_a_hit_refuses_the_die = {
    val result = resolveAddedDice({
      ...missedAttack(15, 20),
      decisions: [declined(BardicInspirationDie)],
    })
    all {
      assert(result.invalid),
      assert(not(result.bardicInspirationOffered)),
      assert(not(result.bardicInspirationDieExpended)),
    }
  }

  run test_a_feature_die_is_refused_on_an_attack_roll = {
    val result = resolveAddedDice({
      ...withOwnLuck(missedAttack(10, 14)),
      decisions: [rolled(boostDie, 5)],
    })
    all {
      assert(result.invalid),
      assert(not(resolveAddedDice(withOwnLuck(missedAttack(10, 14))).featureDiceOffered.contains("boost"))),
    }
  }

  run test_own_luck_is_offered_on_a_failed_save = {
    val result = resolveAddedDice(withOwnLuck(failedSave))
    all {
      assert(result.bardicInspirationOffered),
      assert(result.featureDiceOffered.contains("boost")),
    }
  }

  run test_own_luck_spends_its_use_on_a_save_that_still_fails = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedSave),
      decisions: [rolled(boostDie, 2), declined(BardicInspirationDie)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
    }
  }

  run test_own_luck_can_turn_a_save_into_a_success = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedSave),
      decisions: [{
        source: boostDie,
        choice: AddedDieRolled({ dieRoll: 7, ruledSucceeded: true }),
      }],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
      assert(not(result.bardicInspirationOffered)),
    }
  }

  run test_own_luck_counts_toward_10_on_a_death_save = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedDeathSave),
      decisions: [rolled(boostDie, 4)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
    }
  }

  run test_own_luck_adds_once_per_roll = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedCheck),
      featureDiePools: Map("boost" -> 3),
      decisions: [
        rolled(boostDie, 1),
        rolled(boostDie, 1),
      ],
    })
    assert(result.invalid)
  }

  // The Stealth check, now 16 against DC 15.
  pure val succeededCheck: AddedDiceFacts = {
    ...failedCheck,
    test: AbilityCheckTest({ total: 16, dc: 15 }),
  }

  run test_own_luck_is_offered_on_a_check_that_succeeds = {
    val result = resolveAddedDice(withOwnLuck(succeededCheck))
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.featureDiceOffered.contains("boost")),
      assert(not(result.bardicInspirationOffered)),
    }
  }

  run test_own_luck_added_to_a_check_that_succeeds_spends_its_use = {
    val result = resolveAddedDice({
      ...withOwnLuck(succeededCheck),
      decisions: [rolled(boostDie, 5)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.test == AbilityCheckTest({ total: 21, dc: 15 })),
      assert(result.featureDiePoolsAfter.get("boost") == 0),
    }
  }

  run test_own_luck_declined_on_a_check_that_succeeds_keeps_its_use = {
    val result = resolveAddedDice({
      ...withOwnLuck(succeededCheck),
      decisions: [declined(boostDie)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.featureDiceOffered.contains("boost"))),
      assert(result.featureDiePoolsAfter.get("boost") == 1),
    }
  }

  run test_own_luck_is_offered_on_a_save_that_succeeds = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedSave),
      test: RuledSavingThrow({ succeeded: true }),
    })
    all {
      assert(result.featureDiceOffered.contains("boost")),
      assert(not(result.bardicInspirationOffered)),
    }
  }

  run test_own_luck_is_still_offered_after_a_bardic_die_turns_the_check = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedCheck),
      decisions: [rolled(BardicInspirationDie, 4)],
    })
    all {
      assert(not(result.invalid)),
      assert(result.succeeded),
      assert(result.featureDiceOffered.contains("boost")),
    }
  }

  run test_own_luck_without_uses_is_not_offered = {
    val result = resolveAddedDice({
      ...withOwnLuck(failedSave),
      featureDiePools: Map("boost" -> 0),
    })
    assert(not(result.featureDiceOffered.contains("boost")))
  }
  pure val competingFeatures: AddedDiceFacts = {
    ...failedCheck,
    test: AbilityCheckTest({ total: 10, dc: 15 }),
    bardicInspirationDieSize: 0,
    featureDice: Map("boost" -> tacticalMind, "luck" -> { ...ownLuck, pool: "luck" }),
    featureDiePools: Map("boost" -> 1, "luck" -> 1),
  }

  run test_both_feature_dice_are_offered_on_a_failed_check =
    assert(resolveAddedDice(competingFeatures).featureDiceOffered == Set("boost", "luck"))

  run test_each_feature_can_follow_a_different_feature_that_fell_short = {
    val mindFirst = resolveAddedDice({
      ...competingFeatures,
      decisions: [rolled(boostDie, 2), rolled(luckDie, 3)],
    })
    val luckFirst = resolveAddedDice({
      ...competingFeatures,
      decisions: [rolled(luckDie, 2), rolled(boostDie, 3)],
    })
    all {
      assert(mindFirst == luckFirst),
      assert(mindFirst.succeeded),
      assert(mindFirst.featureDiePoolsAfter == Map("boost" -> 0, "luck" -> 0)),
    }
  }

  run test_only_tactical_mind_refunds_when_both_dice_leave_a_failure = {
    val result = resolveAddedDice({
      ...competingFeatures,
      decisions: [rolled(boostDie, 1), rolled(luckDie, 1)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.featureDiePoolsAfter == Map("boost" -> 1, "luck" -> 0)),
    }
  }

  run test_repeating_a_feature_after_a_different_one_is_invalid =
    assert(resolveAddedDice({
      ...competingFeatures,
      decisions: [rolled(boostDie, 1), rolled(luckDie, 1), rolled(boostDie, 1)],
    }).invalid)
  pure val sharedPoolFeatures: AddedDiceFacts = {
    ...competingFeatures,
    featureDice: Map("boost" -> tacticalMind, "luck" -> ownLuck),
    featureDiePools: Map("boost" -> 1),
  }

  run test_shared_pool_overdraw_rejects_the_success_and_preserves_the_use = {
    val result = resolveAddedDice({
      ...sharedPoolFeatures,
      decisions: [rolled(boostDie, 2), rolled(luckDie, 3)],
    })
    all {
      assert(result.invalid),
      assert(result.test == sharedPoolFeatures.test),
      assert(result.featureDiePoolsAfter == Map("boost" -> 1)),
    }
  }

  run test_shared_pool_pays_one_use_when_the_failed_check_refunds_the_other = {
    val result = resolveAddedDice({
      ...sharedPoolFeatures,
      decisions: [rolled(boostDie, 1), rolled(luckDie, 1)],
    })
    all {
      assert(not(result.invalid)),
      assert(not(result.succeeded)),
      assert(result.featureDiePoolsAfter == Map("boost" -> 0)),
    }
  }

}
