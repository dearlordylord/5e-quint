// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.skill-expertise-choice
module skill_expertise_choice_tests {
  import skill_expertise_choice.* from "./skill-expertise-choice"

  // Proficient in skills 1 to 6; no Expertise yet.
  pure val rogueOne: SkillExpertiseFacts = {
    source: AnyOwnedSkill,
    choiceCount: 2,
    proficientSkills: 1.to(6),
    expertiseSkills: Set(),
  }
  pure val rogueSix: SkillExpertiseFacts = { ...rogueOne, expertiseSkills: Set(3, 4) }
  // The feature lists skills 5 to 9; the character has 5 and 6 of them.
  pure val scholar: SkillExpertiseFacts = {
    source: ListedOwnedSkills(5.to(9)),
    choiceCount: 1,
    proficientSkills: 1.to(6),
    expertiseSkills: Set(6),
  }

  run gainsTheChosenSkills_test = all {
    assert(chooseSkillExpertise(rogueOne, [3, 4]) == SkillExpertiseGained(Set(3, 4))),
    assert(chooseSkillExpertise(rogueSix, [1, 2]) == SkillExpertiseGained(Set(1, 2, 3, 4))),
    assert(chooseSkillExpertise(scholar, [5]) == SkillExpertiseGained(Set(5, 6))),
  }

  run eligibleSkills_test = all {
    assert(eligibleExpertiseSkills(rogueOne) == 1.to(6)),
    assert(eligibleExpertiseSkills(rogueSix) == Set(1, 2, 5, 6)),
    assert(eligibleExpertiseSkills(scholar) == Set(5)),
  }

  run rejectsSkillWithoutProficiency_test =
    assert(chooseSkillExpertise(rogueOne, [3, 7]) == SkillExpertiseRejected)

  run rejectsSkillThatHasExpertise_test =
    assert(chooseSkillExpertise(rogueSix, [1, 3]) == SkillExpertiseRejected)

  run rejectsOwnedSkillOutsideTheList_test =
    assert(chooseSkillExpertise(scholar, [1]) == SkillExpertiseRejected)

  run rejectsListedSkillWithoutProficiency_test =
    assert(chooseSkillExpertise(scholar, [9]) == SkillExpertiseRejected)

  run rejectsWrongCountAndDuplicates_test = all {
    assert(chooseSkillExpertise(rogueOne, [3]) == SkillExpertiseRejected),
    assert(chooseSkillExpertise(rogueOne, [3, 4, 5]) == SkillExpertiseRejected),
    assert(chooseSkillExpertise(rogueOne, [3, 3]) == SkillExpertiseRejected),
  }
}
