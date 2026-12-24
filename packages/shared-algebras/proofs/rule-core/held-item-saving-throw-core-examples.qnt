// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-saving-throw
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.held-charge-saving-throw
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_SAVING_THROW
module heldItemSavingThrowCoreExamples {
  import heldItemSavingThrowCore.* from "./held-item-saving-throw-core"

  pure val wandOfParalysis: ItemSave = {
    chargeCost: 1,
    saveDc: 15,
    rangeFeet: 60,
    conditionRounds: 10,
  }

  pure val wand: SavingThrowItem = {
    charges: 7,
    held: true,
    attunementMet: true,
    magicActionAvailable: true,
  }

  pure val lastCharge: SavingThrowItem = { ...wand, charges: 1 }

  pure val creature: SaveTarget = {
    dead: false,
    seenByHolder: true,
    behindTotalCover: false,
    distanceFeet: 60,
    insideAntimagic: false,
    immuneToCondition: false,
    concentrating: true,
    conditionRoundsLeft: 0,
  }

  pure val paralyzed: SaveTarget = { ...creature, conditionRoundsLeft: 10, concentrating: false }

  pure def ray(usedWand: SavingThrowItem, target: SaveTarget, saveTotal: int, roll: LastChargeRoll): ItemSaveResult =
    useItemSave(usedWand, wandOfParalysis, target, saveTotal, roll)

  pure def rayWithChargesLeft(target: SaveTarget, saveTotal: int): ItemSaveResult =
    ray(wand, target, saveTotal, NoLastChargeRoll)

  pure val used: SavingThrowItem = { ...wand, charges: 6, magicActionAvailable: false }

  run test_a_failed_save_paralyzes_and_either_save_costs_a_charge_and_the_action = all {
    assert(rayWithChargesLeft(creature, 14) == ResolvedItemSave({ usedItem: used, target: paralyzed })),
    assert(rayWithChargesLeft(creature, 15) == ResolvedItemSave({ usedItem: used, target: creature })),
  }

  run test_an_immune_creature_keeps_its_concentration = {
    val immune = { ...creature, immuneToCondition: true }
    assert(rayWithChargesLeft(immune, 1) == ResolvedItemSave({ usedItem: used, target: immune }))
  }

  run test_the_target_is_a_living_creature_in_sight_and_range = all {
    assert(rayWithChargesLeft({ ...creature, distanceFeet: 65 }, 1) == RejectedItemSave),
    assert(rayWithChargesLeft({ ...creature, seenByHolder: false }, 1) == RejectedItemSave),
    assert(rayWithChargesLeft({ ...creature, behindTotalCover: true }, 1) == RejectedItemSave),
    assert(rayWithChargesLeft({ ...creature, insideAntimagic: true }, 1) == RejectedItemSave),
    assert(rayWithChargesLeft({ ...creature, dead: true }, 1) == RejectedItemSave),
  }

  run test_an_item_that_cannot_be_used_forces_no_save = {
    pure def refused(usedWand: SavingThrowItem): bool =
      ray(usedWand, creature, 1, NoLastChargeRoll) == RejectedItemSave
    all {
      assert(refused({ ...wand, held: false })),
      assert(refused({ ...wand, attunementMet: false })),
      assert(refused({ ...wand, magicActionAvailable: false })),
      assert(refused({ ...wand, charges: 0 })),
    }
  }

  run test_only_the_last_charge_asks_for_a_d20 = all {
    assert(ray(lastCharge, creature, 1, NoLastChargeRoll) == RejectedItemSave),
    assert(ray(wand, creature, 1, LastChargeD20(1)) == RejectedItemSave),
    assert(ray(lastCharge, creature, 1, LastChargeD20(0)) == RejectedItemSave),
    assert(ray(lastCharge, creature, 1, LastChargeD20(21)) == RejectedItemSave),
  }

  run test_a_1_destroys_the_item_and_leaves_the_condition = {
    val spent = { ...lastCharge, charges: 0, magicActionAvailable: false }
    all {
      assert(ray(lastCharge, creature, 1, LastChargeD20(1))
        == ResolvedItemSave({ usedItem: { ...spent, held: false }, target: paralyzed })),
      assert(ray(lastCharge, creature, 1, LastChargeD20(2))
        == ResolvedItemSave({ usedItem: spent, target: paralyzed })),
    }
  }

  run test_a_later_failed_save_starts_the_minute_again = {
    val halfway = { ...paralyzed, conditionRoundsLeft: 5 }
    all {
      assert(afterItemSave(wandOfParalysis, halfway, 14) == paralyzed),
      assert(afterItemSave(wandOfParalysis, halfway, 15) == halfway),
    }
  }

  run test_the_condition_ends_on_a_repeated_save_or_after_a_minute = {
    val free = { ...paralyzed, conditionRoundsLeft: 0 }
    pure def afterRounds(rounds: int): SaveTarget =
      1.to(rounds).fold(paralyzed, (target, _) => afterConditionRound(target))
    all {
      assert(afterTargetsTurn(wandOfParalysis, paralyzed, 14) == paralyzed),
      assert(afterTargetsTurn(wandOfParalysis, paralyzed, 15) == free),
      assert(afterRounds(9).conditionRoundsLeft == 1),
      assert(afterRounds(10) == free),
      assert(afterRounds(11) == free),
    }
  }
}
