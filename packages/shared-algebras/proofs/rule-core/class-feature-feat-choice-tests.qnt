// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.class-feature-feat-choice
module class_feature_feat_choice_tests {
  import class_feature_feat_choice.* from "./class-feature-feat-choice"

  // Feats 1 to 4 are Fighting Style feats. Feat 9 is an Origin feat.
  pure val fighterOne: FeatChoiceFacts = {
    feature: FeatOnly,
    categoryFeats: 1.to(4),
    heldFeats: Set(9),
  }
  pure val paladinTwo: FeatChoiceFacts = { ...fighterOne, feature: FeatOrOption }

  run gainsEachFightingStyleFeat_test =
    assert(1.to(4).forall(feat =>
      chooseClassFeatureFeat(fighterOne, ChooseFeats([feat])) == FeatChoiceAccepted(Set(feat, 9))))

  run paladinTakesAFeatOrTheOption_test = all {
    assert(chooseClassFeatureFeat(paladinTwo, ChooseFeats([1])) == FeatChoiceAccepted(Set(1, 9))),
    assert(chooseClassFeatureFeat(paladinTwo, ChooseOption) == FeatChoiceAccepted(Set(9))),
  }

  run rejectsTheOptionForAFeatOnlyFeature_test =
    assert(chooseClassFeatureFeat(fighterOne, ChooseOption) == FeatChoiceRejected)

  run rejectsAFeatOfAnotherCategory_test =
    assert(chooseClassFeatureFeat({ ...fighterOne, heldFeats: Set() }, ChooseFeats([9])) == FeatChoiceRejected)

  run rejectsAHeldFeat_test =
    assert(chooseClassFeatureFeat({ ...fighterOne, heldFeats: Set(2) }, ChooseFeats([2])) == FeatChoiceRejected)

  run rejectsWrongCount_test = all {
    assert(chooseClassFeatureFeat(fighterOne, ChooseFeats([])) == FeatChoiceRejected),
    assert(chooseClassFeatureFeat(fighterOne, ChooseFeats([1, 2])) == FeatChoiceRejected),
  }
}
