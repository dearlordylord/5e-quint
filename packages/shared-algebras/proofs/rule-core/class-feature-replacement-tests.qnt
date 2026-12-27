// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.class-feature-advancement-replacement character-creation.fighter-fighting-style-advancement-replacement
module class_feature_replacement_tests {
  import class_feature_replacement.* from "./class-feature-replacement"

  pure val fighter = 1
  pure val sorcerer = 2
  pure val defense = 1
  pure val archery = 2
  pure val greatWeaponFighting = 3
  pure val twoWeaponFighting = 4

  pure def fighterWith(held: Set[int]): ReplacementFacts = {
    featureClass: fighter,
    offered: Set(defense, archery, greatWeaponFighting, twoWeaponFighting),
    held: held,
  }
  // Two of ten Metamagic options.
  pure val sorcererTwo: ReplacementFacts = {
    featureClass: sorcerer,
    offered: 1.to(10),
    held: Set(3, 4),
  }

  run fighterReplacesTheFeat_test = all {
    assert(replaceOnLevelGain(fighterWith(Set(archery)), fighter, ReplaceChoice({ removed: archery, added: defense })) == ReplacementAccepted(Set(defense))),
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: defense, added: archery })) == ReplacementAccepted(Set(archery))),
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: defense, added: greatWeaponFighting })) == ReplacementAccepted(Set(greatWeaponFighting))),
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: defense, added: twoWeaponFighting })) == ReplacementAccepted(Set(twoWeaponFighting))),
  }

  run sorcererReplacesOneOptionAndKeepsTheOther_test =
    assert(replaceOnLevelGain(sorcererTwo, sorcerer, ReplaceChoice({ removed: 3, added: 7 })) == ReplacementAccepted(Set(4, 7)))

  run replacementIsOptional_test =
    assert(replaceOnLevelGain(sorcererTwo, sorcerer, KeepChoices) == ReplacementAccepted(Set(3, 4)))

  run rejectsALevelInAnotherClass_test =
    assert(replaceOnLevelGain(fighterWith(Set(defense)), sorcerer, ReplaceChoice({ removed: defense, added: archery })) == ReplacementRejected)

  run rejectsRemovingAChoiceThatIsNotHeld_test =
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: archery, added: twoWeaponFighting })) == ReplacementRejected)

  run rejectsAChoiceTheFeatureDoesNotOffer_test =
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: defense, added: 9 })) == ReplacementRejected)

  run rejectsAChoiceThatIsAlreadyHeld_test = all {
    assert(replaceOnLevelGain(fighterWith(Set(defense)), fighter, ReplaceChoice({ removed: defense, added: defense })) == ReplacementRejected),
    assert(replaceOnLevelGain(fighterWith(Set(defense, archery)), fighter, ReplaceChoice({ removed: defense, added: archery })) == ReplacementRejected),
    assert(replaceOnLevelGain(sorcererTwo, sorcerer, ReplaceChoice({ removed: 3, added: 4 })) == ReplacementRejected),
  }
}
