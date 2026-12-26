// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.wizard-spellbook-learning-choice
module wizard_spellbook_learning_tests {
  import wizard_spellbook_learning.* from "./wizard-spellbook-learning"

  // Nine level 1 spells, five each of levels 2 and 3, and two cantrips. The ids
  // 15, 24, 25, 34, 35 and the cantrip 2 are Evocation spells.
  pure val wizardList: Set[WizardSpell] = {
    val evocation = Set(2, 15, 24, 25, 34, 35)
    1.to(2).map(id => { id: id, level: 0, evocation: evocation.contains(id) })
      .union(11.to(19).map(id => { id: id, level: 1, evocation: evocation.contains(id) }))
      .union(21.to(25).map(id => { id: id, level: 2, evocation: evocation.contains(id) }))
      .union(31.to(35).map(id => { id: id, level: 3, evocation: evocation.contains(id) }))
  }
  pure val levelOne: SpellbookFacts = { spellList: wizardList, spellbook: Set(), highestSlotLevel: 1 }
  // Level 3: level 1 and 2 slots; ten spells from the Wizard levels.
  pure val levelThree: SpellbookFacts = {
    spellList: wizardList,
    spellbook: 11.to(18).union(Set(21, 22)),
    highestSlotLevel: 2,
  }
  pure val levelFive: SpellbookFacts = { ...levelThree, highestSlotLevel: 3 }

  run learnsBaseClassSpells_test = all {
    assert(learnSpells(levelOne, StartingSpellbook, [11, 12, 13, 14, 15, 16]) == SpellsLearned(11.to(16))),
    assert(learnSpells({ ...levelOne, spellbook: 11.to(16) }, WizardLevelGain, [17, 18]) == SpellsLearned(11.to(18))),
  }

  run savantAddsTwoEvocationSpells_test =
    assert(learnSpells(levelThree, EvocationSavant, [24, 25]) == SpellsLearned(11.to(18).union(Set(21, 22, 24, 25))))

  run savantAddsOneSpellAtANewSlotLevel_test =
    assert(learnSpells(levelFive, EvocationSavantNewSlotLevel, [34]) == SpellsLearned(11.to(18).union(Set(21, 22, 34))))

  run savantMaySkipTheSpellOfANewSlotLevel_test =
    assert(learnSpells(levelFive, EvocationSavantNewSlotLevel, []) == SpellsLearned(11.to(18).union(Set(21, 22))))

  run learnsSpellsBelowTheHighestAllowedLevel_test = all {
    assert(learnSpells(levelThree, WizardLevelGain, [19, 23]) == SpellsLearned(11.to(19).union(Set(21, 22, 23)))),
    assert(learnSpells({ ...levelThree, spellbook: Set() }, EvocationSavant, [15, 24]) == SpellsLearned(Set(15, 24))),
    assert(learnSpells(levelFive, EvocationSavantNewSlotLevel, [24]) == SpellsLearned(11.to(18).union(Set(21, 22, 24)))),
  }

  run rejectsAnotherSchoolForTheSavant_test = all {
    assert(learnSpells(levelThree, EvocationSavant, [24, 23]) == SpellsRejected),
    assert(learnSpells(levelFive, EvocationSavantNewSlotLevel, [33]) == SpellsRejected),
  }

  run rejectsASpellAboveTheAllowedLevel_test = all {
    // Evocation Savant stops at level 2, whatever slots the Wizard has.
    assert(learnSpells(levelFive, EvocationSavant, [24, 34]) == SpellsRejected),
    assert(learnSpells(levelThree, EvocationSavantNewSlotLevel, [34]) == SpellsRejected),
    assert(learnSpells(levelThree, WizardLevelGain, [23, 31]) == SpellsRejected),
    assert(learnSpells({ ...levelOne, highestSlotLevel: 2 }, StartingSpellbook, [11, 12, 13, 14, 15, 21]) == SpellsRejected),
  }

  run rejectsACantrip_test =
    assert(learnSpells(levelThree, EvocationSavant, [24, 2]) == SpellsRejected)

  run rejectsASpellThatIsInTheBook_test =
    assert(learnSpells(levelThree, EvocationSavant, [24, 15]) == SpellsRejected)

  run rejectsWrongCountAndDuplicates_test = all {
    assert(learnSpells(levelThree, EvocationSavant, [24]) == SpellsRejected),
    assert(learnSpells(levelThree, EvocationSavant, [24, 24]) == SpellsRejected),
    assert(learnSpells(levelFive, EvocationSavantNewSlotLevel, [34, 35]) == SpellsRejected),
    assert(learnSpells(levelThree, WizardLevelGain, [19]) == SpellsRejected),
    assert(learnSpells(levelOne, StartingSpellbook, [11, 12, 13, 14, 15]) == SpellsRejected),
  }
}
