// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-enclosing-barrier

module spellEnclosingBarrierExamples {
  import creatureSizeOrder.* from "./creature-size-order"
  import spellEnclosingBarrier.* from "./spell-enclosing-barrier"

  pure val NOBODY: Barriers = Map()
  pure val OGRE: Barriers = afterCast(NOBODY, "wizard", "ogre", SaveFailed)

  run test_barrier_encloses_the_unwilling_on_a_failed_save =
    all {
      assert(isEnclosed(OGRE, "ogre")),
      assert(isConcentrating(OGRE, "wizard")),
      assert(isEnclosed(afterCast(NOBODY, "wizard", "wizard", Willing), "wizard")),
      assert(afterCast(NOBODY, "wizard", "ogre", SaveSucceeded) == NOBODY),
    }

  run test_barrier_encloses_large_or_smaller =
    all {
      assert(canTarget(NOBODY, "wizard", "ogre", LargeSize)),
      assert(canTarget(NOBODY, "wizard", "cat", TinySize)),
      assert(not(canTarget(NOBODY, "wizard", "giant", HugeSize))),
    }

  run test_nothing_passes_in_or_out =
    all {
      assert(reaches(NOBODY, "wizard", "ogre")),
      assert(not(reaches(OGRE, "wizard", "ogre"))),
      assert(not(reaches(OGRE, "ogre", "wizard"))),
      assert(reaches(OGRE, "ogre", "ogre")),
      assert(reaches(OGRE, "wizard", "fighter")),
      assert(not(canTarget(OGRE, "sorcerer", "ogre", LargeSize))),
    }

  run test_two_enclosed_creatures_cannot_reach_each_other = {
    val both = afterCast(OGRE, "sorcerer", "fighter", SaveFailed)
    all {
      assert(not(reaches(both, "ogre", "fighter"))),
      assert(reaches(both, "wizard", "sorcerer")),
    }
  }

  run test_only_a_caster_outside_places_an_area =
    all {
      assert(canPlaceArea(OGRE, "wizard")),
      assert(not(canPlaceArea(OGRE, "ogre"))),
    }

  run test_an_enclosed_creature_only_rolls =
    all {
      assert(movementFeet(OGRE, "ogre", OwnMovement, 40) == 0),
      assert(movementFeet(OGRE, "ogre", RollBarrier, 40) == 20),
      assert(movementFeet(OGRE, "ogre", RollBarrier, 25) == 12),
      assert(movementFeet(OGRE, "wizard", OwnMovement, 30) == 30),
      assert(movementFeet(OGRE, "wizard", RollBarrier, 30) == 0),
      assert(afterMovement(OGRE, "ogre", RollBarrier) == OGRE),
      assert(afterMovement(OGRE, "ogre", StandUp) == OGRE),
    }

  run test_teleportation_ends_the_spell = {
    val out = afterMovement(OGRE, "ogre", Teleportation)
    all {
      assert(out == NOBODY),
      assert(not(isConcentrating(out, "wizard"))),
      assert(afterMovement(OGRE, "wizard", Teleportation) == OGRE),
    }
  }

  run test_one_barrier_for_each_caster_and_creature = {
    val recast = afterCast(OGRE, "wizard", "fighter", SaveFailed)
    val own = afterCast(OGRE, "ogre", "ogre", Willing)
    all {
      assert(not(isEnclosed(recast, "ogre"))),
      assert(isEnclosed(recast, "fighter")),
      assert(isEnclosed(own, "ogre")),
      assert(not(isConcentrating(own, "wizard"))),
      assert(afterConcentrationEnds(OGRE, "wizard") == NOBODY),
      assert(afterConcentrationEnds(OGRE, "sorcerer") == OGRE),
    }
  }

  run test_a_resisted_recast_ends_the_first_barrier = {
    val resisted = afterCast(OGRE, "wizard", "fighter", SaveSucceeded)
    all {
      assert(resisted == NOBODY),
      assert(not(isConcentrating(resisted, "wizard"))),
      assert(afterCast(OGRE, "sorcerer", "fighter", SaveSucceeded) == OGRE),
    }
  }

  run test_dispel_the_barrier_but_nothing_behind_it =
    all {
      assert(canDispel(OGRE, "wizard", BarrierAround("ogre"))),
      assert(not(canDispel(OGRE, "wizard", EffectsOn("ogre")))),
      assert(canDispel(OGRE, "ogre", BarrierAround("ogre"))),
      assert(canDispel(OGRE, "ogre", EffectsOn("ogre"))),
      assert(not(canDispel(OGRE, "ogre", EffectsOn("wizard")))),
      assert(not(canDispel(OGRE, "wizard", BarrierAround("wizard")))),
    }
}
