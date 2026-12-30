// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-spellcasting
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.held-charge-spellcasting
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-damage-resistance
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.held-damage-resistance
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_SPELLCASTING BATTLE.ITEM.HELD_ITEM_RESISTANCE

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
      not(turnCanEnd(spent)),
      castableLevels(spent, wandOfFireballs) == Set(),
      afterLastChargeRoll(spent, 1).charges == ItemDestroyed,
      2.to(20).forall(die => afterLastChargeRoll(spent, die).charges == ChargesLeft(0)),
      Set(0, 21).forall(die => afterLastChargeRoll(spent, die) == spent),
      turnCanEnd(survived),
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
      turnCanEnd(oneLeft),
      afterLastChargeRoll(oneLeft, 1) == oneLeft,
      neverRolls.charges == ChargesLeft(0),
      turnCanEnd(neverRolls),
    })
  }

  pure val commandFromWandOfFear: ItemCasting = {
    minimumLevel: 1, maximumLevel: 1, chargesAtMinimum: 1, chargesPerHigherLevel: 0,
  }
  pure val fearFromWandOfFear: ItemCasting = {
    minimumLevel: 3, maximumLevel: 3, chargesAtMinimum: 3, chargesPerHigherLevel: 0,
  }

  run severalSpellsShareOnePoolTest = {
    val afterFear = afterItemCasting(wandWith(4), fearFromWandOfFear, 3)
    assert(all {
      castableLevels(wandWith(4), commandFromWandOfFear) == Set(1),
      castableLevels(wandWith(4), fearFromWandOfFear) == Set(3),
      castableLevels(wandWith(2), fearFromWandOfFear) == Set(),
      afterFear.charges == ChargesLeft(1),
      castableLevels(afterFear, commandFromWandOfFear) == Set(1),
      castableLevels(afterFear, fearFromWandOfFear) == Set(),
      lastChargeRollOwed(afterItemCasting(afterFear, commandFromWandOfFear, 1)),
    })
  }

  run staffOfHealingChargesTest = {
    val cureWounds = {
      minimumLevel: 1, maximumLevel: 4, chargesAtMinimum: 1, chargesPerHigherLevel: 1,
    }
    val massCureWounds = {
      minimumLevel: 5, maximumLevel: 5, chargesAtMinimum: 5, chargesPerHigherLevel: 0,
    }
    assert(all {
      castableLevels(wandWith(10), cureWounds) == Set(1, 2, 3, 4),
      Set(1, 2, 3, 4).forall(level => castingCharges(cureWounds, level) == level),
      castableLevels(wandWith(5), massCureWounds) == Set(5),
      castableLevels(wandWith(4), massCureWounds) == Set(),
    })
  }

  run staffOfFireChargesTest = {
    val burningHands = {
      minimumLevel: 1, maximumLevel: 1, chargesAtMinimum: 1, chargesPerHigherLevel: 0,
    }
    val fireball = {
      minimumLevel: 3, maximumLevel: 3, chargesAtMinimum: 3, chargesPerHigherLevel: 0,
    }
    val wallOfFire = {
      minimumLevel: 4, maximumLevel: 4, chargesAtMinimum: 4, chargesPerHigherLevel: 0,
    }
    assert(all {
      castableLevels(wandWith(4), wallOfFire) == Set(4),
      castableLevels(wandWith(3), wallOfFire) == Set(),
      castableLevels(wandWith(3), fireball) == Set(3),
      castableLevels(wandWith(2), fireball) == Set(),
      castableLevels(wandWith(1), burningHands) == Set(1),
      chargesRemaining(afterItemCasting(wandWith(10), wallOfFire, 4)) == 6,
    })
  }

  run heldItemProtectsItsHolderTest = {
    val staff = wandWith(10)
    val awake = { unconscious: false, insideAntimagic: false }
    def taken(magicItem) = damageToHolder(magicItem, awake, true, false, 9)
    val rollOwed = { ...staff, charges: LastChargeRollOwed }
    assert(all {
      taken(staff) == 4,
      taken(wandWith(0)) == 4,
      taken(rollOwed) == 4,
      taken(afterLastChargeRoll(rollOwed, 2)) == 4,
      taken(afterLastChargeRoll(rollOwed, 1)) == 9,
      taken({ ...staff, held: false }) == 9,
      taken({ ...staff, attunementMet: false }) == 9,
      damageToHolder(staff, { ...awake, unconscious: true }, true, false, 9) == 9,
      damageToHolder(staff, { ...awake, insideAntimagic: true }, true, false, 9) == 9,
      damageToHolder(staff, awake, false, false, 9) == 9,
      damageToHolder(staff, awake, true, true, 9) == 4,
      damageToHolder({ ...staff, held: false }, awake, true, true, 9) == 4,
    })
  }

  run itemPrintReplacesTheSpellsOwnFactsTest = {
    val everyOption = Set(Approach, Drop, Flee, Grovel, Halt)
    val own = { saveDc: 13, coneFeet: 30, commandOptions: everyOption }
    val nothing = {
      saveDc: NumberNotPrinted, coneFeet: NumberNotPrinted, commandOptions: OptionsNotPrinted,
    }
    assert(all {
      castFromItem(nothing, own) == own,
      castFromItem({ ...nothing, saveDc: NumberPrinted(15), coneFeet: NumberPrinted(60) }, own)
        == { saveDc: 15, coneFeet: 60, commandOptions: everyOption },
      castFromItem({ ...nothing, commandOptions: OptionsPrinted(Set(Flee, Grovel)) }, own)
        == { ...own, commandOptions: Set(Flee, Grovel) },
    })
  }

  run bestSpellcastingModifierTest = assert(all {
    itemSpellcastingModifier(Set()) == 0,
    itemSpellcastingModifier(Set(-1)) == -1,
    itemSpellcastingModifier(Set(3, 4, -1)) == 4,
  })
}
