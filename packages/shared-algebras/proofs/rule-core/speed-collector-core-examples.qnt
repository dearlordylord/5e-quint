// -*- mode: Bluespec; -*-

module speedCollectorCoreExamples {
  import speedCollectorCore.* from "./speed-collector-core"

  pure val walker: SpeedCircumstances = {
    ordinarySpeed: 30,
    deltas: [],
    modifiers: [],
    wearingArmor: false,
    strengthScore: 10,
    armorStrengthRequirement: 0,
    ratios: [],
    speedZero: false,
    exhaustionLevel: 0,
  }

  pure val slow: SpeedModifier = {
    change: Delta(-WeaponMasterySlowReduction),
    overlap: ReductionCap({ feature: "weaponMasterySlow", capFeet: WeaponMasterySlowReduction }),
  }

  pure def hamstring(feet: int): SpeedModifier =
    { change: Delta(-feet), overlap: MostRecentOnly("hamstringBlow") }

  pure def spellDelta(spell: str, feet: int): SpeedModifier =
    { change: Delta(feet), overlap: SameSpell(spell) }

  pure def spellRatio(spell: str, numerator: int, denominator: int): SpeedModifier =
    { change: RatioChange({ numerator: numerator, denominator: denominator }), overlap: SameSpell(spell) }

  run twoSlowsReduceSpeedByTenFeet = all {
    assert(creatureSpeed({ ...walker, modifiers: [slow] }) == 20),
    assert(creatureSpeed({ ...walker, modifiers: [slow, slow] }) == 20),
  }

  run onlyTheMostRecentHamstringBlowApplies = all {
    assert(creatureSpeed({ ...walker, modifiers: [hamstring(15), hamstring(5)] }) == 25),
    assert(creatureSpeed({ ...walker, modifiers: [hamstring(5), hamstring(15)] }) == 15),
  }

  run twoStunningStrikesHalveSpeedTwice = all {
    val stunningStrike = { change: RatioChange({ numerator: 1, denominator: 2 }), overlap: EachApplies("stunningStrike") }
    all {
      assert(creatureSpeed({ ...walker, ordinarySpeed: 40, modifiers: [stunningStrike] }) == 20),
      assert(creatureSpeed({ ...walker, ordinarySpeed: 40, modifiers: [stunningStrike, stunningStrike] }) == 10),
    }
  }

  run castingsOfOneSpellDontCombine = all {
    val longstriders = [spellDelta("longstrider", 10), spellDelta("longstrider", 10)]
    all {
      assert(creatureSpeed({ ...walker, modifiers: longstriders }) == 40),
      assert(creatureSpeed({ ...walker, modifiers: longstriders.append(spellDelta("rayOfFrost", -10)) }) == 30),
      assert(creatureSpeed({ ...walker, modifiers: [spellRatio("haste", 2, 1), spellRatio("haste", 2, 1)] }) == 60),
    }
  }

  run doublingAndHalvingFromOneSpellAreEquallyPotent = all {
    assert(creatureSpeed({ ...walker, modifiers: [spellRatio("s", 2, 1), spellRatio("s", 1, 2)] }) == 15),
    assert(creatureSpeed({ ...walker, modifiers: [spellRatio("s", 1, 2), spellRatio("s", 2, 1)] }) == 60),
  }

  run aZeroModifierHoldsEverySpeed = all {
    val aimed = { ...walker, modifiers: [{ change: Zero, overlap: MostRecentOnly("steadyAim") }] }
    all {
      assert(creatureSpeed(aimed) == 0),
      assert(fixedSpecialSpeed(aimed, 60) == 0),
    }
  }

  run heavyArmorSlowsAWearerBelowItsStrength = all {
    val plate = { ...walker, wearingArmor: true, armorStrengthRequirement: 15 }
    all {
      assert(creatureSpeed({ ...plate, strengthScore: 13 }) == 20),
      assert(creatureSpeed({ ...plate, strengthScore: 15 }) == 30),
      assert(creatureSpeed({ ...plate, strengthScore: 13, wearingArmor: false }) == 30),
      assert(creatureSpeed({ ...walker, wearingArmor: true }) == 30),
    }
  }

  run deltasAddThenRatiosApply = all {
    val hamstrung = { ...walker, modifiers: [hamstring(15)] }
    val hasted = { ...walker, deltas: [10], modifiers: [spellRatio("haste", 2, 1)] }
    val halved = { ...walker, modifiers: [slow, spellRatio("slow", 1, 2)] }
    all {
      assert(creatureSpeed(hamstrung) == 15),
      assert(creatureSpeed(hasted) == 80),
      assert(creatureSpeed(halved) == 10),
    }
  }

  run speedZeroHoldsEverySpeed = all {
    val grappled = { ...walker, deltas: [10], speedZero: true }
    all {
      assert(creatureSpeed(grappled) == 0),
      assert(fixedSpecialSpeed(grappled, 60) == 0),
    }
  }

  run aReductionNeverTakesSpeedBelowZero = all {
    val slowArmored = {
      ...walker,
      ordinarySpeed: 15,
      modifiers: [slow],
      wearingArmor: true,
      armorStrengthRequirement: 13,
    }
    assert(creatureSpeed(slowArmored) == 0)
  }

  run eachExhaustionLevelReducesSpeedByFiveFeet = all {
    val exhausted = { ...walker, exhaustionLevel: 3 }
    all {
      assert(creatureSpeed({ ...walker, exhaustionLevel: 1 }) == 25),
      assert(creatureSpeed(exhausted) == 15),
      assert(fixedSpecialSpeed(exhausted, 60) == 45),
      assert(creatureSpeed({ ...exhausted, ratios: [{ numerator: 1, denominator: 2 }] }) == 7),
      assert(creatureSpeed({ ...walker, ordinarySpeed: 20, exhaustionLevel: 5 }) == 0),
    }
  }

  run aSpecialSpeedChangesByTheSameAmount = all {
    val slowed = { ...walker, modifiers: [slow] }
    assert(fixedSpecialSpeed(slowed, 60) == 50)
  }
}
