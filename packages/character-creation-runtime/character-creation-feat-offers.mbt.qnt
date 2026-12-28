// KERNEL-COVERAGE: qnt-owner CREATION.FEAT_GRANT_OCCURRENCE.CHOICE_LIFECYCLE
// RAW: feats.md "Repeatable" and "Epic Boon Feats" ("Prerequisite: Level 19+");
// classes.md "Ability Score Improvement" ("another feat of your choice for
// which you qualify").
// The rule is offersFeat of rule-core/feat-grant-occurrences.qnt. This module
// draws the questions: each once, in any order.
module characterCreationFeatOffers {
  import featGrantOccurrences.* from "../shared-algebras/proofs/rule-core/feat-grant-occurrences"

  // way: "creation" or "levelGain". held: the feat that another grant gave.
  type Question = { way: str, characterLevel: int, held: str }

  pure val styles = Set(
    "defense", "feat_archery", "feat_great_weapon_fighting", "feat_two_weapon_fighting",
  )
  pure val feats: Set[OfferedFeat] =
    styles.map(style => { feat: style, category: "fighting_style", repeatable: false }).union(Set(
      { feat: "feat_ability_score_improvement", category: "general", repeatable: true },
      { feat: "feat_grappler", category: "general", repeatable: false },
      { feat: "feat_boon_of_combat_prowess", category: "epic_boon", repeatable: false },
    ))
  pure val ways = Set("creation", "levelGain")
  // A Fighter's second Ability Score Improvement, at Fighter level 6.
  pure val improvements: Set[Question] =
    tuples(ways, Set(18, 19), Set("feat_ability_score_improvement", "feat_grappler"))
      .map(((way, characterLevel, held)) =>
        { way: way, characterLevel: characterLevel, held: held })
  // The Fighting Style of a Paladin who is a Fighter too.
  pure val secondStyles: Set[Question] = tuples(ways, styles).map(((way, held)) =>
    { way: way, characterLevel: 3, held: held })

  pure def offeredTo(question: Question, categories: Set[str], open: bool): Set[str] =
    feats
      .filter(feat =>
        offersFeat(feat, categories, open, question.characterLevel, Set(question.held)))
      .map(feat => feat.feat)

  var qImprovementsLeft: Set[Question]
  var qStylesLeft: Set[Question]
  var qOffered: Set[str]

  action init = all {
    qImprovementsLeft' = improvements,
    qStylesLeft' = secondStyles,
    qOffered' = Set(),
  }
  action doAskImprovement = {
    nondet question = qImprovementsLeft.oneOf()
    all {
      qImprovementsLeft' = qImprovementsLeft.exclude(Set(question)),
      qStylesLeft' = qStylesLeft,
      qOffered' = offeredTo(question, Set("general"), true),
    }
  }
  action doAskFightingStyle = {
    nondet question = qStylesLeft.oneOf()
    all {
      qImprovementsLeft' = qImprovementsLeft,
      qStylesLeft' = qStylesLeft.exclude(Set(question)),
      qOffered' = offeredTo(question, Set("fighting_style"), false),
    }
  }
  action step = any { doAskImprovement, doAskFightingStyle }
}
