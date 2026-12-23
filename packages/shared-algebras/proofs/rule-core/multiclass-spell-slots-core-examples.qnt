// KERNEL-COVERAGE: qnt-owner CREATION.MULTICLASS.SPELL_SLOTS
module multiclassSpellSlotsCoreExamples {
  import multiclassSpellSlotsCore.* from "./multiclass-spell-slots-core"

  pure def fullCaster(level: int, slots: List[int]): SpellcastingClass =
    { levels: AllLevels, classLevel: level, ownSlots: slots }

  pure def halfCaster(level: int, slots: List[int]): SpellcastingClass =
    { levels: HalfLevelsRoundedUp, classLevel: level, ownSlots: slots }

  run test_no_spellcasting_has_no_slots = assert(spellSlotsFor([]) == [])

  run test_one_spellcasting_class_follows_its_own_table = all {
    assert(spellSlotsFor([halfCaster(5, [4, 2])]) == [4, 2]),
    assert(spellSlotsFor([fullCaster(1, [2])]) == [2]),
  }

  // The SRD's example: level 4 Ranger / level 3 Sorcerer.
  run test_ranger_4_sorcerer_3_counts_as_level_5 = {
    val classes = [halfCaster(4, [3]), fullCaster(3, [4, 2])]
    all {
      assert(multiclassSpellcasterLevel(classes) == 5),
      assert(spellSlotsFor(classes) == [4, 3, 2]),
    }
  }

  run test_two_level_1_classes_share_the_level_2_row = all {
    assert(spellSlotsFor([fullCaster(1, [2]), fullCaster(1, [2])]) == [3]),
    assert(spellSlotsFor([halfCaster(1, [2]), fullCaster(1, [2])]) == [3]),
  }

  run test_half_levels_round_up_class_by_class = all {
    assert(multiclassSpellcasterLevel([halfCaster(1, [2]), halfCaster(1, [2])]) == 2),
    assert(multiclassSpellcasterLevel([halfCaster(3, [3]), halfCaster(5, [4, 2])]) == 5),
    assert(multiclassSpellcasterLevel([halfCaster(2, [2]), halfCaster(4, [3])]) == 3),
  }

  run test_the_table_ends_at_level_20 = all {
    assert(MULTICLASS_SPELLCASTER_TABLE.length() == 20),
    assert(spellSlotsFor([fullCaster(10, []), fullCaster(10, [])]) == [4, 3, 3, 3, 3, 2, 2, 1, 1]),
  }
}
