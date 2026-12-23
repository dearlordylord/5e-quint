// KERNEL-COVERAGE: qnt-owner CREATION.MULTICLASS.SPELL_SLOTS
module multiclassSpellSlotsCore {
  // .references/srd-5.2.1/character-creation.md "Multiclassing > Spellcasting":
  // the rules apply "once you have the Spellcasting feature from more than one
  // class". "If you multiclass but have the Spellcasting feature from only one
  // class, follow the rules for that class."
  //
  // Slots are listed from spell level 1 up.

  type SpellcasterLevels = AllLevels | HalfLevelsRoundedUp

  // A class with the Spellcasting feature. Pact Magic is not that feature.
  type SpellcastingClass = {
    levels: SpellcasterLevels,
    classLevel: int,
    ownSlots: List[int],
  }

  pure def spellcasterLevelOf(cls: SpellcastingClass): int = match cls.levels {
    | AllLevels => cls.classLevel
    | HalfLevelsRoundedUp => (cls.classLevel + 1) / 2
  }

  // Each Paladin and Ranger class rounds up on its own (ASSUMPTIONS.md A114).
  pure def multiclassSpellcasterLevel(classes: List[SpellcastingClass]): int =
    classes.foldl(0, (total, cls) => total + spellcasterLevelOf(cls))

  pure val MULTICLASS_SPELLCASTER_TABLE: List[List[int]] = [
    [2],
    [3],
    [4, 2],
    [4, 3],
    [4, 3, 2],
    [4, 3, 3],
    [4, 3, 3, 1],
    [4, 3, 3, 2],
    [4, 3, 3, 3, 1],
    [4, 3, 3, 3, 2],
    [4, 3, 3, 3, 2, 1],
    [4, 3, 3, 3, 2, 1],
    [4, 3, 3, 3, 2, 1, 1],
    [4, 3, 3, 3, 2, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 2, 1, 1, 1, 1],
    [4, 3, 3, 3, 3, 1, 1, 1, 1],
    [4, 3, 3, 3, 3, 2, 1, 1, 1],
    [4, 3, 3, 3, 3, 2, 2, 1, 1],
  ]

  pure def spellSlotsFor(classes: List[SpellcastingClass]): List[int] =
    if (classes.length() == 0) []
    else if (classes.length() == 1) classes[0].ownSlots
    else MULTICLASS_SPELLCASTER_TABLE[multiclassSpellcasterLevel(classes) - 1]
}
