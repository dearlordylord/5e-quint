// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.class-feature-option-projection
module class_feature_option_choice_tests {
  import class_feature_option_choice.* from "./class-feature-option-choice"

  // The list has cantrips 1 to 6; the character knows 1 to 3.
  pure val clericOne: OptionChoiceFacts = {
    feature: DivineOrder,
    wisdomModifier: 3,
    listCantrips: 1.to(6),
    knownCantrips: 1.to(3),
  }
  pure val druidOne: OptionChoiceFacts = { ...clericOne, feature: PrimalOrder }
  pure val paladinTwo: OptionChoiceFacts = { ...clericOne, feature: PaladinFightingStyle, knownCantrips: Set() }
  pure val rangerTwo: OptionChoiceFacts = { ...paladinTwo, feature: RangerFightingStyle }

  run protectorAndWardenGainTraining_test = all {
    assert(chooseFeatureOption(clericOne, Protector, []) == OptionChosen({
      grant: { martialWeapons: true, heavyArmor: true, mediumArmor: false, cantripCount: 0, bonusSkills: Set() },
      knownCantrips: 1.to(3),
      checkBonus: 0,
    })),
    assert(chooseFeatureOption(druidOne, Warden, []) == OptionChosen({
      grant: { martialWeapons: true, heavyArmor: false, mediumArmor: true, cantripCount: 0, bonusSkills: Set() },
      knownCantrips: 1.to(3),
      checkBonus: 0,
    })),
  }

  run thaumaturgeAndMagicianGainACantripAndACheckBonus_test = all {
    assert(chooseFeatureOption(clericOne, Thaumaturge, [4]) == OptionChosen({
      grant: { martialWeapons: false, heavyArmor: false, mediumArmor: false, cantripCount: 1, bonusSkills: Set(Arcana, Religion) },
      knownCantrips: 1.to(4),
      checkBonus: 3,
    })),
    assert(chooseFeatureOption(druidOne, Magician, [5]) == OptionChosen({
      grant: { martialWeapons: false, heavyArmor: false, mediumArmor: false, cantripCount: 1, bonusSkills: Set(Arcana, Nature) },
      knownCantrips: Set(1, 2, 3, 5),
      checkBonus: 3,
    })),
  }

  run checkBonusIsAtLeastOne_test = all {
    assert(optionCheckBonus(optionGrant(Thaumaturge), -1) == 1),
    assert(optionCheckBonus(optionGrant(Magician), 0) == 1),
    assert(optionCheckBonus(optionGrant(Magician), 2) == 2),
  }

  run fightingStyleOptionsTeachTwoCantrips_test = all {
    assert(chooseFeatureOption(paladinTwo, BlessedWarrior, [1, 2]) == OptionChosen({
      grant: { martialWeapons: false, heavyArmor: false, mediumArmor: false, cantripCount: 2, bonusSkills: Set() },
      knownCantrips: Set(1, 2),
      checkBonus: 0,
    })),
    assert(chooseFeatureOption(rangerTwo, DruidicWarrior, [2, 6]) == OptionChosen({
      grant: { martialWeapons: false, heavyArmor: false, mediumArmor: false, cantripCount: 2, bonusSkills: Set() },
      knownCantrips: Set(2, 6),
      checkBonus: 0,
    })),
  }

  // Each option comes with the number of cantrips that it teaches, so that only
  // the feature can refuse it.
  pure def rejectsEach(facts: OptionChoiceFacts, options: Set[FeatureOption]): bool =
    options.forall(option =>
      chooseFeatureOption(facts, option, [4, 5].slice(0, optionGrant(option).cantripCount)) == OptionChoiceRejected)

  run rejectsAnOptionOfAnotherFeature_test = all {
    assert(rejectsEach(clericOne, Set(Magician, Warden, BlessedWarrior, DruidicWarrior))),
    assert(rejectsEach(druidOne, Set(Protector, Thaumaturge, BlessedWarrior, DruidicWarrior))),
    assert(rejectsEach(paladinTwo, Set(Protector, Thaumaturge, Magician, Warden, DruidicWarrior))),
    assert(rejectsEach(rangerTwo, Set(Protector, Thaumaturge, Magician, Warden, BlessedWarrior))),
  }

  run rejectsAWrongCantripChoice_test = all {
    // Protector teaches none, Thaumaturge one.
    assert(chooseFeatureOption(clericOne, Protector, [4]) == OptionChoiceRejected),
    assert(chooseFeatureOption(clericOne, Thaumaturge, []) == OptionChoiceRejected),
    assert(chooseFeatureOption(clericOne, Thaumaturge, [4, 5]) == OptionChoiceRejected),
    // Not on the list, already known, the same one twice.
    assert(chooseFeatureOption(clericOne, Thaumaturge, [7]) == OptionChoiceRejected),
    assert(chooseFeatureOption(clericOne, Thaumaturge, [3]) == OptionChoiceRejected),
    assert(chooseFeatureOption(paladinTwo, BlessedWarrior, [1, 1]) == OptionChoiceRejected),
  }

  run metamagicTakesTwoDifferentOptions_test = all {
    assert(validMetamagicChoice([3, 4], 1.to(10))),
    assert(not(validMetamagicChoice([3], 1.to(10)))),
    assert(not(validMetamagicChoice([3, 3], 1.to(10)))),
    assert(not(validMetamagicChoice([3, 11], 1.to(10)))),
  }
}
