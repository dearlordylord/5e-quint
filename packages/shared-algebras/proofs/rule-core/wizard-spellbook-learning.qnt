// KERNEL-COVERAGE: qnt-owner CREATION.WIZARD_SPELLBOOK_LEARNING.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.wizard-spellbook-learning-choice
module wizard_spellbook_learning {
  import granted_choice_selection.* from "./granted-choice-selection"

  // SRD 5.2.1 classes.md:10219: the spellbook "starts with six level 1 Wizard
  // spells of your choice".
  // classes.md:10221: "Whenever you gain a Wizard level after 1, add two Wizard
  // spells of your choice to your spellbook. Each of these spells must be of a
  // level for which you have spell slots".
  // classes.md:11524 (Evocation Savant): "Choose two Wizard spells from the
  // Evocation school, each of which must be no higher than level 2, and add them to
  // your spellbook for free."
  // classes.md:11526: "whenever you gain access to a new level of spell slots in
  // this class, you can add one Wizard spell from the Evocation school to your
  // spellbook for free. The chosen spell must be of a level for which you have
  // spell slots."
  type SpellbookGrant =
    | StartingSpellbook
    | WizardLevelGain
    | EvocationSavant
    | EvocationSavantNewSlotLevel

  type WizardSpell = { id: int, level: int, evocation: bool }

  type SpellbookFacts = {
    spellList: Set[WizardSpell],
    spellbook: Set[int],
    highestSlotLevel: int,
  }

  type SpellbookResult =
    | SpellsLearned(Set[int])
    | SpellsRejected

  // Only the spell of a new slot level is optional ("you can add").
  pure def learnedSpellCounts(grant: SpellbookGrant): Set[int] =
    match grant {
      | StartingSpellbook => Set(6)
      | WizardLevelGain => Set(2)
      | EvocationSavant => Set(2)
      | EvocationSavantNewSlotLevel => Set(0, 1)
    }

  pure def grantAdmits(grant: SpellbookGrant, highestSlotLevel: int, spell: WizardSpell): bool =
    match grant {
      | StartingSpellbook => spell.level == 1
      | WizardLevelGain => spell.level <= highestSlotLevel
      | EvocationSavant => spell.evocation and spell.level <= 2
      | EvocationSavantNewSlotLevel => spell.evocation and spell.level <= highestSlotLevel
    }

  // The book contains level 1+ spells (classes.md:10219), and a spell that is in
  // the book can't be added again.
  pure def learnableSpells(facts: SpellbookFacts, grant: SpellbookGrant): Set[int] =
    facts.spellList
      .filter(spell => spell.level >= 1 and grantAdmits(grant, facts.highestSlotLevel, spell))
      .map(spell => spell.id)
      .exclude(facts.spellbook)

  pure def learnSpells(facts: SpellbookFacts, grant: SpellbookGrant, selected: List[int]): SpellbookResult =
    if (learnedSpellCounts(grant).contains(selected.length()) and
        validSelection(selected, learnableSpells(facts, grant), selected.length()))
      SpellsLearned(selected.foldl(facts.spellbook, (book, spell) => book.union(Set(spell))))
    else
      SpellsRejected
}
