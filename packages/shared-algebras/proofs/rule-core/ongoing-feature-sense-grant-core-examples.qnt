// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-sense-grant

module ongoingFeatureSenseGrantCoreExamples {
  import ongoingFeatureSenseGrantCore.* from "./ongoing-feature-sense-grant-core"

  pure def ready(level: int): OngoingSenseState = {
    usesRemaining: proficiencyBonusUses(level),
    hasBonusAction: true,
    roundsRemaining: 0,
  }

  run test_uses_equal_proficiency_bonus = {
    all {
      assert(ready(1).usesRemaining == 2),
      assert(ready(5).usesRemaining == 3),
      assert(ready(9).usesRemaining == 4),
    }
  }

  run test_activation_spends_bonus_action_and_one_use = {
    val sensing = activateSense(ready(5))
    all {
      assert(senseActive(sensing)),
      assert(not(sensing.hasBonusAction)),
      assert(sensing.usesRemaining == 2),
      assert(not(senseFeatureAvailable({ ...sensing, hasBonusAction: true }))),
      assert(not(senseActive(activateSense({ ...ready(5), usesRemaining: 0 })))),
      assert(not(senseActive(activateSense({ ...ready(5), hasBonusAction: false })))),
    }
  }

  // 10 minutes are 100 rounds of 6 seconds: counted here on their own, so that
  // a wrong duration in the core fails.
  run test_sense_lasts_one_hundred_rounds = {
    val sensing = activateSense(ready(5))
    all {
      assert(senseActive(elapseRounds(sensing, 99))),
      assert(not(senseActive(elapseRounds(sensing, 100)))),
      assert(senseFeatureAvailable({ ...elapseRounds(sensing, 100), hasBonusAction: true })),
    }
  }

  run test_long_rest_restores_uses = {
    val spent = activateSense(ready(5))
    all {
      assert(spent.usesRemaining == 2),
      assert(finishLongRest(spent, 5).usesRemaining == 3),
    }
  }
}
