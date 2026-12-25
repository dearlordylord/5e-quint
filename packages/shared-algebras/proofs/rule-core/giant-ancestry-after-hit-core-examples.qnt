// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.giant-ancestry-after-hit

module giantAncestryAfterHitCoreExamples {
  import giantAncestryAfterHitCore.* from "./giant-ancestry-after-hit-core"

  pure val ogreHit: Hit = { isAttackRoll: true, hits: true, damageDealt: 7, targetSize: 3 }
  pure val elephantHit: Hit = { ...ogreHit, targetSize: 4 }
  pure val miss: Hit = { ...ogreHit, hits: false, damageDealt: 0 }
  pure val noDamage: Hit = { ...ogreHit, damageDealt: 0 }
  pure val savingThrow: Hit = { ...ogreHit, isAttackRoll: false }

  run test_uses_equal_the_proficiency_bonus = {
    all {
      assert(ready(2).usesRemaining == 2),
      assert(taken(taken(ready(2))).usesRemaining == 0),
      assert(not(offered(FiresBurn, taken(taken(ready(2))), ogreHit))),
      assert(longRest(taken(taken(ready(2)))).usesRemaining == 2),
    }
  }

  run test_each_benefit_needs_a_hit_with_an_attack_roll = {
    all {
      assert(offered(FiresBurn, ready(2), ogreHit)),
      assert(offered(FrostsChill, ready(2), ogreHit)),
      assert(offered(HillsTumble, ready(2), ogreHit)),
      assert(not(offered(FiresBurn, ready(2), miss))),
      assert(not(offered(FrostsChill, ready(2), savingThrow))),
    }
  }

  run test_burn_and_chill_add_their_dice = {
    all {
      assert(extraDamageDie(FiresBurn) == 10),
      assert(extraDamageDie(FrostsChill) == 6),
    }
  }

  run test_each_chill_lowers_the_speed_and_only_with_damage = {
    all {
      assert(speedReductionAfter(FrostsChill, ogreHit, 0) == 10),
      assert(speedReductionAfter(FrostsChill, ogreHit, 10) == 20),
      assert(speedReductionAfter(FrostsChill, noDamage, 0) == 0),
    }
  }

  run test_tumble_needs_damage_and_a_large_or_smaller_target = {
    all {
      assert(proneAfter(HillsTumble, ogreHit, false)),
      assert(not(offered(HillsTumble, ready(2), elephantHit))),
      assert(not(offered(HillsTumble, ready(2), noDamage))),
      assert(not(proneAfter(FiresBurn, ogreHit, false))),
    }
  }
}
