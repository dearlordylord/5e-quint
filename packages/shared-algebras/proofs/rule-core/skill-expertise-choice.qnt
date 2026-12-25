// KERNEL-COVERAGE: qnt-owner CREATION.SKILL_EXPERTISE.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.skill-expertise-choice
module skill_expertise_choice {
  import granted_choice_selection.* from "./granted-choice-selection"

  // SRD 5.2.1 rules-glossary.md:794: "If you gain Expertise, you gain it in one
  // skill in which you have proficiency. You can't have Expertise in the same
  // skill proficiency more than once."
  // classes.md:7035 (Rogue), 890 (Bard): "in two of your skill proficiencies of
  // your choice".
  // classes.md:6431 (Ranger): "one of your skill proficiencies with which you
  // lack Expertise".
  // classes.md:10249 (Wizard): "Choose one of the following skills in which you
  // have proficiency: Arcana, History, Investigation, Medicine, Nature, or
  // Religion."
  type ExpertiseSkillSource =
    | AnyOwnedSkill
    | ListedOwnedSkills(Set[int])

  type SkillExpertiseFacts = {
    source: ExpertiseSkillSource,
    choiceCount: int,
    proficientSkills: Set[int],
    expertiseSkills: Set[int],
  }

  type SkillExpertiseResult =
    | SkillExpertiseGained(Set[int])
    | SkillExpertiseRejected

  pure def eligibleExpertiseSkills(facts: SkillExpertiseFacts): Set[int] = {
    val lacking = facts.proficientSkills.exclude(facts.expertiseSkills)
    match facts.source {
      | AnyOwnedSkill => lacking
      | ListedOwnedSkills(listed) => lacking.intersect(listed)
    }
  }

  // Expertise after the choice. The skill proficiencies stay as they were.
  pure def chooseSkillExpertise(facts: SkillExpertiseFacts, selected: List[int]): SkillExpertiseResult =
    if (validSelection(selected, eligibleExpertiseSkills(facts), facts.choiceCount))
      SkillExpertiseGained(selected.foldl(facts.expertiseSkills, (skills, skill) => skills.union(Set(skill))))
    else
      SkillExpertiseRejected
}
