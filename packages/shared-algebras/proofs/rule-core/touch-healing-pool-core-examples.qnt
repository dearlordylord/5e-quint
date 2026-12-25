// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.touch-healing-pool

module touchHealingPoolCoreExamples {
  import touchHealingPoolCore.* from "./touch-healing-pool-core"

  pure val R = LAY_ON_HANDS_REMOVALS

  pure def ready(level: int): TouchHealingPoolState = {
    pointsRemaining: poolSize(level),
    hasBonusAction: true,
  }

  pure val woundedAlly: TouchTarget = {
    isSelf: false,
    distanceFeet: 5,
    missingHitPoints: 20,
    canRegainHitPoints: true,
    conditions: Set("poisoned"),
  }

  pure def heal(hitPoints: int): TouchAnswer = { hitPoints: hitPoints, removeConditions: Set() }

  pure def healAndCure(hitPoints: int): TouchAnswer =
    { hitPoints: hitPoints, removeConditions: Set("poisoned") }

  run test_pool_is_five_times_the_paladin_level = {
    all {
      assert(ready(1).pointsRemaining == 5),
      assert(ready(3).pointsRemaining == 15),
    }
  }

  run test_touch_spends_the_bonus_action_and_the_points = {
    val after = touchState(R, ready(3), woundedAlly, heal(4))
    all {
      assert(after.pointsRemaining == 11),
      assert(not(after.hasBonusAction)),
      assert(hitPointsRegained(R, ready(3), woundedAlly, heal(4)) == 4),
      assert(not(touchAllowed(R, after, woundedAlly, heal(4)))),
    }
  }

  run test_touch_reaches_self_or_within_5_feet = {
    all {
      assert(touchAllowed(R, ready(3), woundedAlly, heal(1))),
      assert(not(touchAllowed(R, ready(3), { ...woundedAlly, distanceFeet: 10 }, heal(1)))),
      assert(touchAllowed(R, ready(3), { ...woundedAlly, isSelf: true, distanceFeet: 30 }, heal(1))),
    }
  }

  run test_poisoned_costs_5_and_restores_no_hit_points = {
    val cure = healAndCure(0)
    all {
      assert(touchState(R, ready(3), woundedAlly, cure).pointsRemaining == 10),
      assert(hitPointsRegained(R, ready(3), woundedAlly, cure) == 0),
      assert(conditionsAfterTouch(R, ready(3), woundedAlly, cure) == Set()),
      assert(not(touchAllowed(R, ready(3), { ...woundedAlly, conditions: Set() }, cure))),
      assert(not(touchAllowed(R, ready(3), { ...woundedAlly, conditions: Set("blinded") },
        { hitPoints: 0, removeConditions: Set("blinded") }))),
    }
  }

  run test_a_longer_list_of_conditions_adds_their_costs = {
    val removals = Map("poisoned" -> 5, "blinded" -> 5)
    val target = { ...woundedAlly, conditions: Set("poisoned", "blinded") }
    val both = { hitPoints: 1, removeConditions: Set("poisoned", "blinded") }
    all {
      assert(touchCost(removals, both) == 11),
      assert(touchState(removals, ready(3), target, both).pointsRemaining == 4),
      assert(conditionsAfterTouch(removals, ready(3), target, both) == Set()),
    }
  }

  run test_refuses_more_than_is_left_or_can_be_regained = {
    all {
      assert(not(touchAllowed(R, ready(3), woundedAlly, heal(16)))),
      assert(not(touchAllowed(R, ready(3), woundedAlly, healAndCure(11)))),
      assert(touchAllowed(R, ready(3), woundedAlly, healAndCure(10))),
      assert(not(touchAllowed(R, ready(3), { ...woundedAlly, missingHitPoints: 0 }, heal(1)))),
      assert(not(touchAllowed(R, ready(3), { ...woundedAlly, canRegainHitPoints: false }, heal(1)))),
      assert(touchAllowed(R, ready(3), { ...woundedAlly, canRegainHitPoints: false }, healAndCure(0))),
      assert(not(touchAllowed(R, ready(3), woundedAlly, heal(0)))),
      assert(touchState(R, ready(3), woundedAlly, heal(16)) == ready(3)),
    }
  }

  run test_long_rest_refills_the_pool = {
    val spent = touchState(R, ready(3), woundedAlly, heal(15))
    all {
      assert(spent.pointsRemaining == 0),
      assert(finishLongRest(spent, 3).pointsRemaining == 15),
    }
  }
}
