// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-spellcasting
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.held-charge-spellcasting
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_SPELLCASTING

module heldItemSpellcastingCoreExamples {
  import heldItemSpellcastingCore.* from "./held-item-spellcasting-core"

  pure val wandOfMagicMissiles: ItemCasting = {
    minimumLevel: 1, maximumLevel: 3, chargesAtMinimum: 1, chargesPerHigherLevel: 1,
  }
  pure val wandOfFireballs: ItemCasting = {
    minimumLevel: 3, maximumLevel: 5, chargesAtMinimum: 1, chargesPerHigherLevel: 1,
  }

  pure def wandWith(charges: int): HeldCastingItem = {
    charges: ChargesLeft(charges),
    held: true,
    attunementMet: true,
    rollsForLastCharge: true,
  }

  run everyLevelAndItsChargesTest = assert(all {
    castableLevels(wandWith(7), wandOfMagicMissiles) == Set(1, 2, 3),
    Set(1, 2, 3).forall(level => castingCharges(wandOfMagicMissiles, level) == level),
    castableLevels(wandWith(7), wandOfFireballs) == Set(3, 4, 5),
    Set(3, 4, 5).forall(level => castingCharges(wandOfFireballs, level) == level - 2),
  })

  run onlyLevelsTheChargesPayForTest = assert(all {
    castableLevels(wandWith(2), wandOfFireballs) == Set(3, 4),
    castableLevels(wandWith(1), wandOfFireballs) == Set(3),
    castableLevels(wandWith(0), wandOfFireballs) == Set(),
  })

  run onlyAnItemInHandThatWorksForItsHolderTest = {
    val wand = wandWith(7)
    assert(all {
      castableLevels({ ...wand, held: false }, wandOfFireballs) == Set(),
      castableLevels({ ...wand, attunementMet: false }, wandOfFireballs) == Set(),
      afterItemCasting({ ...wand, attunementMet: false }, wandOfFireballs, 3).charges
        == ChargesLeft(7),
    })
  }

  run chargesPayOnceForTheLevelCastTest = assert(
    2.to(7).forall(charges => Set(3, 4, 5).forall(level => {
      val before = wandWith(charges)
      val after = afterItemCasting(before, wandOfFireballs, level)
      if (canCastFromItem(before, wandOfFireballs, level))
        chargesRemaining(after) == charges - (level - 2)
      else after == before
    }))
  )

  run nobodyPerceivesTheCastingTest = assert(all {
    not(castingIsPerceptible(itemCastingComponents)),
    castingIsPerceptible({ verbal: true, somatic: false, material: false }),
  })

  run lastChargeOwesOneRollTest = {
    val spent = afterItemCasting(wandWith(3), wandOfFireballs, 5)
    val survived = afterLastChargeRoll(spent, 2)
    assert(all {
      lastChargeRollOwed(spent),
      not(holderCanEndTurn(spent)),
      castableLevels(spent, wandOfFireballs) == Set(),
      afterLastChargeRoll(spent, 1).charges == ItemDestroyed,
      2.to(20).forall(die => afterLastChargeRoll(spent, die).charges == ChargesLeft(0)),
      Set(0, 21).forall(die => afterLastChargeRoll(spent, die) == spent),
      holderCanEndTurn(survived),
      afterLastChargeRoll(survived, 1) == survived,
    })
  }

  run otherChargesOweNoRollTest = {
    val oneLeft = afterItemCasting(wandWith(4), wandOfFireballs, 5)
    val neverRolls = afterItemCasting(
      { ...wandWith(1), rollsForLastCharge: false }, wandOfFireballs, 3
    )
    assert(all {
      oneLeft.charges == ChargesLeft(1),
      holderCanEndTurn(oneLeft),
      afterLastChargeRoll(oneLeft, 1) == oneLeft,
      neverRolls.charges == ChargesLeft(0),
      holderCanEndTurn(neverRolls),
    })
  }
}
