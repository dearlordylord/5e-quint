// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-sense-grant

module ongoingFeatureSenseGrantCoreExamples {
  import ongoingFeatureSenseGrantCore.* from "./ongoing-feature-sense-grant-core"

  pure val stonecunning: OngoingSenseFeature = {
    rangeFeet: 60,
    durationRounds: TEN_MINUTES_IN_ROUNDS,
    requiresStone: true,
  }

  pure def ready(level: int): OngoingSenseState = {
    usesRemaining: proficiencyBonusUses(level),
    hasBonusAction: true,
    roundsRemaining: 0,
    active: false,
  }

  pure val onStoneAt30: SenseFacts = {
    distanceFeet: 30,
    sharedSurface: true,
    touchingStone: true,
  }

  run test_uses_equal_proficiency_bonus = {
    all {
      assert(ready(1).usesRemaining == 2),
      assert(ready(5).usesRemaining == 3),
      assert(ready(9).usesRemaining == 4),
    }
  }

  run test_activation_spends_bonus_action_and_one_use = {
    val sensing = activateSense(stonecunning, ready(5))
    all {
      assert(senseActive(sensing)),
      assert(not(sensing.hasBonusAction)),
      assert(sensing.usesRemaining == 2),
      assert(not(senseFeatureAvailable(sensing))),
      assert(not(senseActive(activateSense(stonecunning, { ...ready(5), usesRemaining: 0 })))),
    }
  }

  run test_tremorsense_locates_within_60_feet_on_stone_only = {
    val sensing = activateSense(stonecunning, ready(5))
    all {
      assert(not(senseLocates(stonecunning, ready(5), onStoneAt30))),
      assert(senseLocates(stonecunning, sensing, onStoneAt30)),
      assert(senseLocates(stonecunning, sensing, { ...onStoneAt30, distanceFeet: 60 })),
      assert(not(senseLocates(stonecunning, sensing, { ...onStoneAt30, distanceFeet: 65 }))),
      assert(not(senseLocates(stonecunning, sensing, { ...onStoneAt30, touchingStone: false }))),
      assert(not(senseLocates(stonecunning, sensing, { ...onStoneAt30, sharedSurface: false }))),
    }
  }

  run test_sense_lasts_ten_minutes_and_long_rest_restores_uses = {
    val sensing = activateSense(stonecunning, ready(5))
    val lastRound = { ...sensing, roundsRemaining: 1 }
    all {
      assert(senseActive(elapseRound(sensing))),
      assert(not(senseActive(elapseRound(lastRound)))),
      assert(finishLongRest(sensing, 5).usesRemaining == 3),
    }
  }
}
