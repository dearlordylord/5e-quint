// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.giant-ancestry-damage-taken

module stonesEnduranceCoreExamples {
  import stonesEnduranceCore.* from "./stones-endurance-core"

  run test_uses_equal_the_proficiency_bonus = {
    all {
      assert(ready(2).usesRemaining == 2),
      assert(not(offered(newRound(taken(newRound(taken(ready(2))))), 8))),
      assert(longRest(taken(newRound(taken(ready(2))))).usesRemaining == 2),
    }
  }

  run test_one_reaction_a_round = {
    all {
      assert(offered(ready(2), 8)),
      assert(not(offered(taken(ready(2)), 8))),
      assert(offered(newRound(taken(ready(2))), 8)),
      assert(not(offered(ready(2), 0))),
    }
  }

  run test_the_roll_and_constitution_reduce_the_damage = {
    all {
      assert(damageAfter(8, 1, 2) == 5),
      assert(damageAfter(8, 12, 2) == 0),
      assert(damageAfter(8, 1, -3) == 8),
      assert(validRoll(1) and validRoll(12)),
      assert(not(validRoll(13)) and not(validRoll(0))),
    }
  }
}
