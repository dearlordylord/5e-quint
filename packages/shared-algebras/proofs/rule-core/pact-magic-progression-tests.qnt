// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.warlock-pact-magic-advancement
module pact_magic_progression_tests {
  import pact_magic_progression.* from "./pact-magic-progression"
  import spellSlotTable.* from "./spell-slot-table"

  // Cantrips 1 to 5; level 1 spells 11 to 15; level 2 spells 21 to 23; level 3
  // spells 31 and 32.
  pure val warlockList: Set[WarlockSpell] =
    1.to(5).map(id => { id: id, level: 0 })
      .union(11.to(15).map(id => { id: id, level: 1 }))
      .union(21.to(23).map(id => { id: id, level: 2 }))
      .union(31.to(32).map(id => { id: id, level: 3 }))
  pure val noSpells: PactMagicSpells = { cantrips: Set(), preparedSpells: Set() }
  pure val levelOne: PactMagicSpells = { cantrips: Set(1, 2), preparedSpells: Set(11, 12) }
  pure val levelTwo: PactMagicSpells = { cantrips: Set(1, 2), preparedSpells: Set(11, 12, 13) }
  pure val levelThree: PactMagicSpells = { cantrips: Set(1, 2), preparedSpells: Set(11, 12, 13, 21) }

  pure def gains(cantrips: List[int], preparedSpells: List[int]): PactMagicLevelGain = {
    gainedCantrips: cantrips,
    gainedPreparedSpells: preparedSpells,
    cantripReplacement: KeepSpells,
    preparedSpellReplacement: KeepSpells,
  }

  run tableRows_test = all {
    assert(pactMagicRow(1) == { cantrips: 2, preparedSpells: 2, slots: 1, slotLevel: 1 }),
    assert(pactMagicRow(2) == { cantrips: 2, preparedSpells: 3, slots: 2, slotLevel: 1 }),
    assert(pactMagicRow(3) == { cantrips: 2, preparedSpells: 4, slots: 2, slotLevel: 2 }),
    assert(pactMagicRow(4) == { cantrips: 3, preparedSpells: 5, slots: 2, slotLevel: 2 }),
    assert(pactMagicRow(5) == { cantrips: 3, preparedSpells: 6, slots: 2, slotLevel: 3 }),
    assert(pactMagicRow(6) == { cantrips: 3, preparedSpells: 7, slots: 2, slotLevel: 3 }),
    assert(pactMagicRow(7) == { cantrips: 3, preparedSpells: 8, slots: 2, slotLevel: 4 }),
    assert(pactMagicRow(8) == { cantrips: 3, preparedSpells: 9, slots: 2, slotLevel: 4 }),
    assert(pactMagicRow(9) == { cantrips: 3, preparedSpells: 10, slots: 2, slotLevel: 5 }),
    assert(pactMagicRow(10) == { cantrips: 4, preparedSpells: 10, slots: 2, slotLevel: 5 }),
    assert(pactMagicRow(11) == { cantrips: 4, preparedSpells: 11, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(12) == { cantrips: 4, preparedSpells: 11, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(13) == { cantrips: 4, preparedSpells: 12, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(14) == { cantrips: 4, preparedSpells: 12, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(15) == { cantrips: 4, preparedSpells: 13, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(16) == { cantrips: 4, preparedSpells: 13, slots: 3, slotLevel: 5 }),
    assert(pactMagicRow(17) == { cantrips: 4, preparedSpells: 14, slots: 4, slotLevel: 5 }),
    assert(pactMagicRow(18) == { cantrips: 4, preparedSpells: 14, slots: 4, slotLevel: 5 }),
    assert(pactMagicRow(19) == { cantrips: 4, preparedSpells: 15, slots: 4, slotLevel: 5 }),
    assert(pactMagicRow(20) == { cantrips: 4, preparedSpells: 15, slots: 4, slotLevel: 5 }),
  }

  run slotsAgreeWithTheSheetTable_test = all {
    assert(pactMagicSpellSlotTable(PactMagicLevelOne) == { slotLevel: pactMagicRow(1).slotLevel, capacity: pactMagicRow(1).slots }),
    assert(pactMagicSpellSlotTable(PactMagicLevelTwo) == { slotLevel: pactMagicRow(2).slotLevel, capacity: pactMagicRow(2).slots }),
  }

  run gainsUpToTheTableNumbers_test = all {
    assert(gainPactMagicLevel(noSpells, 1, warlockList, gains([1, 2], [11, 12]))
      == PactMagicGained({ row: { cantrips: 2, preparedSpells: 2, slots: 1, slotLevel: 1 }, spells: levelOne })),
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [13]))
      == PactMagicGained({ row: { cantrips: 2, preparedSpells: 3, slots: 2, slotLevel: 1 }, spells: levelTwo })),
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, gains([], [21]))
      == PactMagicGained({ row: { cantrips: 2, preparedSpells: 4, slots: 2, slotLevel: 2 }, spells: { cantrips: Set(1, 2), preparedSpells: Set(11, 12, 13, 21) } })),
  }

  // A level 1 spell is still eligible once the slots are level 2.
  run gainsASpellBelowTheSlotLevel_test =
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, gains([], [14]))
      == PactMagicGained({ row: { cantrips: 2, preparedSpells: 4, slots: 2, slotLevel: 2 }, spells: { cantrips: Set(1, 2), preparedSpells: Set(11, 12, 13, 14) } }))

  run replacesOneCantripAndOneSpell_test =
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, {
      ...gains([], [21]),
      cantripReplacement: ReplaceSpell({ removed: 1, added: 3 }),
      preparedSpellReplacement: ReplaceSpell({ removed: 11, added: 22 }),
    }) == PactMagicGained({
      row: { cantrips: 2, preparedSpells: 4, slots: 2, slotLevel: 2 },
      spells: { cantrips: Set(2, 3), preparedSpells: Set(12, 13, 21, 22) },
    }))

  run rejectsWrongGainCounts_test = all {
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [])) == PactMagicRejected),
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [13, 14])) == PactMagicRejected),
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([3], [13])) == PactMagicRejected),
  }

  run rejectsASpellAboveTheSlotLevel_test = all {
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [21])) == PactMagicRejected),
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, gains([], [31])) == PactMagicRejected),
  }

  run rejectsACantripAsAPreparedSpell_test =
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [3])) == PactMagicRejected)

  run rejectsAPreparedSpellAsACantrip_test =
    assert(gainPactMagicLevel(noSpells, 1, warlockList, gains([1, 13], [11, 12])) == PactMagicRejected)

  run rejectsAHeldSpell_test =
    assert(gainPactMagicLevel(levelOne, 2, warlockList, gains([], [11])) == PactMagicRejected)

  run rejectsAHeldCantrip_test =
    assert(gainPactMagicLevel(levelThree, 4, warlockList, gains([1], [22])) == PactMagicRejected)

  // One pick can't be both the gained spell and the replacement.
  run rejectsAGainThatIsTheReplacement_test = all {
    assert(gainPactMagicLevel(levelThree, 4, warlockList, {
      ...gains([3], [22]),
      cantripReplacement: ReplaceSpell({ removed: 1, added: 3 }),
    }) == PactMagicRejected),
    assert(gainPactMagicLevel(levelThree, 4, warlockList, {
      ...gains([3], [22]),
      preparedSpellReplacement: ReplaceSpell({ removed: 11, added: 22 }),
    }) == PactMagicRejected),
  }

  run rejectsTheSameGainedSpellTwice_test =
    assert(gainPactMagicLevel(noSpells, 1, warlockList, gains([1, 2], [11, 11])) == PactMagicRejected)

  // Spell 31 is above the level 2 slots of level 3; 99 is not on the list.
  run rejectsAnIneligibleReplacement_test = all {
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, {
      ...gains([], [21]),
      preparedSpellReplacement: ReplaceSpell({ removed: 11, added: 31 }),
    }) == PactMagicRejected),
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, {
      ...gains([], [21]),
      preparedSpellReplacement: ReplaceSpell({ removed: 11, added: 99 }),
    }) == PactMagicRejected),
    assert(gainPactMagicLevel(levelTwo, 3, warlockList, {
      ...gains([], [21]),
      cantripReplacement: ReplaceSpell({ removed: 1, added: 99 }),
    }) == PactMagicRejected),
  }

  run rejectsAReplacementOfASpellThatIsNotHeld_test =
    assert(gainPactMagicLevel(levelOne, 2, warlockList, {
      ...gains([], [13]),
      preparedSpellReplacement: ReplaceSpell({ removed: 15, added: 14 }),
    }) == PactMagicRejected)

  run rejectsAReplacementWithAHeldSpell_test =
    assert(gainPactMagicLevel(levelOne, 2, warlockList, {
      ...gains([], [13]),
      cantripReplacement: ReplaceSpell({ removed: 1, added: 2 }),
    }) == PactMagicRejected)
}
