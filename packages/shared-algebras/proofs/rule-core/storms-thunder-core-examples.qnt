// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.giant-ancestry-retaliatory-damage

module stormsThunderCoreExamples {
  import stormsThunderCore.* from "./storms-thunder-core"

  run test_uses_equal_the_proficiency_bonus = {
    all {
      assert(ready(3).usesRemaining == 3),
      assert(not(offered(newRound(taken(newRound(taken(newRound(taken(ready(3))))))), 8, 5))),
      assert(longRest(taken(newRound(taken(ready(3))))).usesRemaining == 3),
    }
  }

  run test_one_reaction_a_round_on_damage_from_within_60_feet = {
    all {
      assert(offered(ready(2), 8, 5)),
      assert(offered(ready(2), 8, 60)),
      assert(not(offered(ready(2), 8, 65))),
      assert(not(offered(ready(2), 0, 5))),
      assert(not(offered(taken(ready(2)), 8, 5))),
      assert(offered(newRound(taken(ready(2))), 8, 5)),
    }
  }

  run test_the_roll_is_the_thunder_damage = {
    all {
      assert(damageDealt(5, false) == 5),
      assert(damageDealt(5, true) == 2),
      assert(validRoll(1) and validRoll(8)),
      assert(not(validRoll(9)) and not(validRoll(0))),
    }
  }
}
