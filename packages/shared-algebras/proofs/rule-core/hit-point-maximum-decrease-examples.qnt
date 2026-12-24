// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-failed-save-hit-point-maximum-decrease

module hitPointMaximumDecreaseExamples {
  import hitPointMaximumDecrease.* from "./hit-point-maximum-decrease"

  pure def creature(hitPoints: int, hitPointMaximum: int): DrainedCreature =
    { hitPoints: hitPoints, hitPointMaximum: hitPointMaximum, reduction: 0 }

  pure def drainOf(damageTaken: int, floor: int): Drain =
    { damageTaken: damageTaken, floor: floor, maximumProtected: false }

  // Harm's failed save: 30 Necrotic damage leaves 70 of 100 Hit Points and a
  // maximum of 70.
  run test_drain_reduces_the_maximum_by_the_damage_taken = {
    val outcome = drained(creature(70, 100), drainOf(30, 1))
    all {
      assert(outcome.creature == { hitPoints: 70, hitPointMaximum: 70, reduction: 30 }),
      assert(not(outcome.dies)),
    }
  }

  // Temporary Hit Points took 20 of the 30: the 90 Hit Points left drop to
  // the new maximum.
  run test_hit_points_drop_to_the_new_maximum = {
    val outcome = drained(creature(90, 100), drainOf(30, 1))
    assert(outcome.creature == { hitPoints: 70, hitPointMaximum: 70, reduction: 30 })
  }

  // "This spell can't reduce a target's Hit Point maximum below 1."
  run test_drain_stops_at_its_floor = {
    val outcome = drained(creature(0, 30), drainOf(40, 1))
    all {
      assert(outcome.creature == { hitPoints: 0, hitPointMaximum: 1, reduction: 29 }),
      assert(not(outcome.dies)),
    }
  }

  // "A creature dies if its Hit Point maximum reaches 0."
  run test_creature_dies_when_its_maximum_reaches_0 = {
    val outcome = drained(creature(0, 30), drainOf(30, 0))
    all {
      assert(outcome.creature.hitPointMaximum == 0),
      assert(outcome.dies),
    }
  }

  // "your Hit Point maximums can't be reduced" (Aura of Life).
  run test_protected_creature_keeps_its_maximum = {
    val outcome = drained(
      creature(85, 100),
      { damageTaken: 15, floor: 1, maximumProtected: true },
    )
    assert(outcome.creature == { hitPoints: 85, hitPointMaximum: 100, reduction: 0 })
  }

  run test_drains_add_up = {
    val first = drained(creature(80, 100), drainOf(20, 0))
    val second = drained(first.creature, drainOf(10, 0))
    assert(second.creature == { hitPoints: 70, hitPointMaximum: 70, reduction: 30 })
  }

  // The Clay Golem's Slam: 10 Bludgeoning and 6 Acid damage. Life Drain counts
  // all of it, and Slam the Acid damage only.
  pure val SLAM: DamageTaken = { total: 16, ofDrainType: 6 }

  run test_drain_of_one_type_counts_that_damage_only = {
    val outcome = drained(
      creature(84, 100),
      drainOf(measuredDamage(SLAM, DamageTakenOfOneType), 0),
    )
    all {
      assert(outcome.creature == { hitPoints: 84, hitPointMaximum: 94, reduction: 6 }),
      assert(measuredDamage(SLAM, AllDamageTaken) == 16),
    }
  }

  run test_drain_of_one_type_does_nothing_without_that_damage = {
    val immune = { total: 10, ofDrainType: 0 }
    val outcome = drained(
      creature(90, 100),
      drainOf(measuredDamage(immune, DamageTakenOfOneType), 0),
    )
    assert(outcome.creature == creature(90, 100))
  }
}
