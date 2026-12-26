// KERNEL-COVERAGE: qnt-owner CREATION.CLASS_FEATURE_FEAT.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.class-feature-feat-choice
module class_feature_feat_choice {
  import granted_choice_selection.* from "./granted-choice-selection"

  // SRD 5.2.1 classes.md:4790 (Fighter): "gain a Fighting Style feat of your
  // choice". classes.md:5653 (Paladin) and 6437 (Ranger) say the same, and add:
  // "Instead of choosing one of those feats, you can choose the option below."
  // feats.md:11: "If you're instructed to choose a feat from a specific category,
  // [...] that category must appear under the feat's name."
  // feats.md:17: "A feat can be taken only once unless its description states
  // otherwise". No Fighting Style feat (feats.md:83-107) states otherwise.
  type FeatChoiceFeature =
    | FeatOnly
    | FeatOrOption

  type FeatChoiceAnswer =
    | ChooseFeats(List[int])
    | ChooseOption

  type FeatChoiceFacts = {
    feature: FeatChoiceFeature,
    categoryFeats: Set[int],
    heldFeats: Set[int],
  }

  // The feats that the character has after the choice.
  type FeatChoiceResult =
    | FeatChoiceAccepted(Set[int])
    | FeatChoiceRejected

  pure def eligibleFeats(facts: FeatChoiceFacts): Set[int] =
    facts.categoryFeats.exclude(facts.heldFeats)

  pure def chooseClassFeatureFeat(facts: FeatChoiceFacts, answer: FeatChoiceAnswer): FeatChoiceResult =
    match answer {
      | ChooseFeats(feats) =>
        if (validSelection(feats, eligibleFeats(facts), 1))
          FeatChoiceAccepted(facts.heldFeats.union(Set(feats.nth(0))))
        else
          FeatChoiceRejected
      | ChooseOption =>
        if (facts.feature == FeatOrOption) FeatChoiceAccepted(facts.heldFeats) else FeatChoiceRejected
    }
}
