// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.giant-ancestry-teleport

module cloudsJauntCoreExamples {
  import cloudsJauntCore.* from "./clouds-jaunt-core"

  run test_uses_equal_the_proficiency_bonus = {
    all {
      assert(ready(3, 30).usesRemaining == 3),
      assert(not(offered(nextTurn(taken(nextTurn(taken(nextTurn(taken(ready(3, 30)), 30)), 30)), 30), FREE))),
      assert(longRest(taken(nextTurn(taken(ready(3, 30)), 30))).usesRemaining == 3),
    }
  }

  run test_one_bonus_action_a_turn_that_spends_no_movement = {
    all {
      assert(offered(ready(2, 30), FREE)),
      assert(not(offered(taken(ready(2, 30)), FREE))),
      assert(offered(nextTurn(taken(ready(2, 30)), 30), FREE)),
      assert(taken(ready(2, 30)).movementRemaining == 30),
      assert(not(provokesOpportunityAttack)),
      assert(not(taken({ ...ready(2, 30), riding: true }).riding)),
    }
  }

  run test_an_unoccupied_space_it_sees_within_30_feet = {
    all {
      assert(validDestination(30, true, false)),
      assert(validDestination(5, true, false)),
      assert(not(validDestination(35, true, false))),
      assert(not(validDestination(0, true, false))),
      assert(not(validDestination(30, false, false))),
      assert(not(validDestination(30, true, true))),
    }
  }

  run test_magic_suppression_grapples_and_wild_shape_keep_it_in = {
    all {
      assert(not(offered(ready(2, 30), { ...FREE, inAntimagicField: true }))),
      assert(not(offered(ready(2, 30), { ...FREE, teleportGrappled: true }))),
      assert(not(offered(ready(2, 30), { ...FREE, inWildShape: true }))),
    }
  }
}
