// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-source-turn-strike-save-damage

module spellSourceTurnStrikeSaveDamageExamples {
  import spellSourceTurnStrikeSaveDamage.* from "./spell-source-turn-strike-save-damage"

  pure val ONE_HOUND: Set[Hound] = appeared(Set(), 1, 1)
  pure val TWO_HOUNDS: Set[Hound] = appeared(ONE_HOUND, 2, 3)
  pure val NEAR: Prey = { creature: "goblin", isEnemy: true, feetFromHound: 5 }

  run test_hound_bites_an_enemy_within_reach_only =
    all {
      assert(canBite(ONE_HOUND, 1, NEAR)),
      assert(not(canBite(ONE_HOUND, 1, { ...NEAR, feetFromHound: 6 }))),
      assert(not(canBite(ONE_HOUND, 1, { ...NEAR, isEnemy: false }))),
      assert(not(canBite(Set(), 1, NEAR))),
    }

  run test_hound_bite_a_save_avoids_all_the_damage =
    all {
      assert(afterBite(ONE_HOUND, 1, "goblin", false, 18).damageTaken == 18),
      assert(afterBite(ONE_HOUND, 1, "goblin", true, 18).damageTaken == 0),
    }

  // The bite counts whether or not the creature saved.
  run test_two_hounds_never_bite_one_creature_on_a_turn = {
    val bitten = afterBite(TWO_HOUNDS, 1, "goblin", true, 18).hounds
    all {
      assert(canBite(TWO_HOUNDS, 2, NEAR)),
      assert(not(canBite(bitten, 2, NEAR))),
      assert(canBite(bitten, 2, { ...NEAR, creature: "ogre" })),
      assert(canBite(onNextTurn(bitten), 2, NEAR)),
    }
  }

  run test_hound_is_gone_beyond_300_feet =
    all {
      assert(afterSeparation(TWO_HOUNDS, 1, 300) == TWO_HOUNDS),
      assert(afterSeparation(TWO_HOUNDS, 1, 301) == appeared(Set(), 2, 3)),
    }

  run test_hound_moves_on_a_later_turn = {
    val hound = { id: 1, castOnTurn: 1, struckThisTurn: Set() }
    all {
      assert(not(isMovable(hound, 1, true))),
      assert(isMovable(hound, 4, true)),
      assert(not(isMovable(hound, 4, false))),
      assert(moveReaches(30)),
      assert(not(moveReaches(35))),
      assert(not(moveReaches(0))),
    }
  }
}
