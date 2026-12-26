// KERNEL-COVERAGE: qnt-owner CREATION.ADVANCEMENT.CLASS_FEATURE_REPLACEMENT
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.class-feature-advancement-replacement character-creation.fighter-fighting-style-advancement-replacement
module class_feature_replacement {
  // SRD 5.2.1 classes.md:4792: "Whenever you gain a Fighter level, you can
  // replace the feat you chose with a different Fighting Style feat."
  // classes.md:7694: "Whenever you gain a Sorcerer level, you can replace one of
  // your Metamagic options with one you don't know."
  // A Champion has a second Fighting Style feat (classes.md:4878), and a feat
  // can be taken only once (feats.md:17), so for both features the new choice is
  // one that the character doesn't have.
  type ReplacementFacts = {
    featureClass: int,
    offered: Set[int],
    held: Set[int],
  }

  // One replacement at most per level.
  type ReplacementChoice =
    | KeepChoices
    | ReplaceChoice({ removed: int, added: int })

  // The held choices after the level gain.
  type ReplacementResult =
    | ReplacementAccepted(Set[int])
    | ReplacementRejected

  pure def replaceOnLevelGain(facts: ReplacementFacts, gainedClass: int, choice: ReplacementChoice): ReplacementResult =
    match choice {
      | KeepChoices => ReplacementAccepted(facts.held)
      | ReplaceChoice(replacement) =>
        if (all {
          gainedClass == facts.featureClass,
          facts.held.contains(replacement.removed),
          facts.offered.contains(replacement.added),
          not(facts.held.contains(replacement.added)),
        })
          ReplacementAccepted(facts.held.exclude(Set(replacement.removed)).union(Set(replacement.added)))
        else
          ReplacementRejected
    }
}
