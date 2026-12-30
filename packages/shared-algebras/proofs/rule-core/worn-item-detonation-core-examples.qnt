// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-thrown-detonation
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-thrown-detonation
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WORN_THROWN_DETONATION
module wornItemDetonationCoreExamples {
  import wornItemDetonationCore.* from "./worn-item-detonation-core"

  pure val beads: Detonation = {
    throwRangeFeet: 60,
    saveDc: 15,
    dieSize: 6,
    dice: 8,
    dicePerFurtherCharge: 1,
    maximumDice: 12,
  }

  pure val necklace: ThrowingItem = {
    charges: 9,
    worn: true,
    wearerCanHandleObjects: true,
    wearerInsideAntimagic: false,
    magicActionAvailable: true,
  }

  pure val creature: AreaCreature = {
    hitPoints: 40,
    insideAntimagic: false,
    behindBarrier: false,
  }

  pure def throwing(item_: ThrowingItem, count: int): ThrowResult =
    throwCharges(item_, beads, { count: count, distanceFeet: 60, rolled: 30 })

  pure def left(charges: int): ThrowResult =
    ResolvedThrow({ ...necklace, charges: charges, magicActionAvailable: false })

  run test_each_further_bead_adds_a_die_up_to_twelve = all {
    assert(detonationDice(beads, 1) == 8),
    assert(detonationDice(beads, 2) == 9),
    assert(detonationDice(beads, 5) == 12),
    assert(detonationDice(beads, 9) == 12),
  }

  run test_a_throw_costs_its_beads_and_the_action = all {
    assert(throwing(necklace, 1) == left(8)),
    assert(throwing(necklace, 4) == left(5)),
    assert(throwing(necklace, 9) == left(0)),
  }

  run test_only_beads_on_the_necklace_can_be_thrown = all {
    assert(throwing(necklace, 0) == RejectedThrow),
    assert(throwing(necklace, 10) == RejectedThrow),
    assert(throwing({ ...necklace, charges: 0 }, 1) == RejectedThrow),
  }

  run test_a_throw_needs_a_worn_working_necklace_and_the_action = all {
    assert(throwing({ ...necklace, worn: false }, 1) == RejectedThrow),
    assert(throwing({ ...necklace, wearerCanHandleObjects: false }, 1) == RejectedThrow),
    assert(throwing({ ...necklace, wearerInsideAntimagic: true }, 1) == RejectedThrow),
    assert(throwing({ ...necklace, magicActionAvailable: false }, 1) == RejectedThrow),
  }

  run test_a_throw_stays_in_range_and_rolls_its_own_dice = {
    pure def thrown(count: int, distanceFeet: int, rolled: int): ThrowResult =
      throwCharges(necklace, beads, { count: count, distanceFeet: distanceFeet, rolled: rolled })
    all {
      assert(thrown(1, 65, 30) == RejectedThrow),
      assert(thrown(1, 60, 7) == RejectedThrow),
      assert(thrown(1, 60, 49) == RejectedThrow),
      assert(thrown(1, 60, 48) == left(8)),
      assert(thrown(2, 60, 49) == left(7)),
    }
  }

  run test_a_save_halves_the_one_roll_rounded_down = all {
    assert(afterDetonation(beads, 27, creature, 14) == { ...creature, hitPoints: 13 }),
    assert(afterDetonation(beads, 27, creature, 15) == { ...creature, hitPoints: 27 }),
    assert(afterDetonation(beads, 48, creature, 1) == { ...creature, hitPoints: 0 }),
  }

  run test_antimagic_and_a_barrier_keep_the_detonation_out = {
    val shielded = { ...creature, insideAntimagic: true }
    val enclosed = { ...creature, behindBarrier: true }
    all {
      assert(afterDetonation(beads, 48, shielded, 1) == shielded),
      assert(afterDetonation(beads, 48, enclosed, 1) == enclosed),
    }
  }

  run test_only_loose_flammable_objects_burn = {
    val curtain = { flammable: true, wornOrCarried: false, burning: false }
    val cloak = { ...curtain, wornOrCarried: true }
    val statue = { ...curtain, flammable: false }
    all {
      assert(objectAfterDetonation(curtain) == { ...curtain, burning: true }),
      assert(objectAfterDetonation(cloak) == cloak),
      assert(objectAfterDetonation(statue) == statue),
    }
  }
}
