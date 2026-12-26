// KERNEL-COVERAGE: qnt-owner CREATION.SPELL_ACCESS.PACT_MAGIC_PROGRESSION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.warlock-pact-magic-advancement
module pact_magic_progression {
  import granted_choice_selection.* from "./granted-choice-selection"

  type PactMagicRow = { cantrips: int, preparedSpells: int, slots: int, slotLevel: int }

  // SRD 5.2.1 classes.md:8759-8949, Warlock Features table: Cantrips, Prepared
  // Spells, Spell Slots and Slot Level.
  pure val preparedSpellsByLevel: List[int] =
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15]

  pure def pactMagicRow(warlockLevel: int): PactMagicRow = {
    cantrips: if (warlockLevel >= 10) 4 else if (warlockLevel >= 4) 3 else 2,
    preparedSpells: preparedSpellsByLevel.nth(warlockLevel - 1),
    slots: if (warlockLevel >= 17) 4 else if (warlockLevel >= 11) 3 else if (warlockLevel >= 2) 2 else 1,
    slotLevel: if (warlockLevel >= 9) 5 else (warlockLevel + 1) / 2,
  }

  // The Warlock spell list, with the level of each spell.
  type WarlockSpell = { id: int, level: int }

  type PactMagicSpells = { cantrips: Set[int], preparedSpells: Set[int] }

  type SpellReplacement =
    | KeepSpells
    | ReplaceSpell({ removed: int, added: int })

  type PactMagicLevelGain = {
    gainedCantrips: List[int],
    gainedPreparedSpells: List[int],
    cantripReplacement: SpellReplacement,
    preparedSpellReplacement: SpellReplacement,
  }

  type PactMagicResult =
    | PactMagicGained({ row: PactMagicRow, spells: PactMagicSpells })
    | PactMagicRejected

  // classes.md:8978: "You know two Warlock cantrips of your choice."
  pure def eligibleCantrips(spellList: Set[WarlockSpell]): Set[int] =
    spellList.filter(spell => spell.level == 0).map(spell => spell.id)

  // classes.md:8988: "The chosen spells must be of a level no higher than what's
  // shown in the table's Slot Level column for your level."
  pure def eligiblePreparedSpells(spellList: Set[WarlockSpell], warlockLevel: int): Set[int] =
    spellList
      .filter(spell => spell.level >= 1 and spell.level <= pactMagicRow(warlockLevel).slotLevel)
      .map(spell => spell.id)

  // classes.md:8978: "Whenever you gain a Warlock level, you can replace one of
  // your cantrips from this feature with another Warlock cantrip of your choice."
  // classes.md:8992 says the same of one prepared spell.
  pure def validReplacement(held: Set[int], eligible: Set[int], replacement: SpellReplacement): bool =
    match replacement {
      | KeepSpells => true
      | ReplaceSpell(change) =>
        held.contains(change.removed) and eligible.exclude(held).contains(change.added)
    }

  pure def replaceSpell(held: Set[int], replacement: SpellReplacement): Set[int] =
    match replacement {
      | KeepSpells => held
      | ReplaceSpell(change) => held.exclude(Set(change.removed)).union(Set(change.added))
    }

  // classes.md:8980 and 8988: the gained cantrips and spells bring both lists to
  // the numbers in the table.
  pure def gainPactMagicLevel(
    held: PactMagicSpells,
    warlockLevel: int,
    spellList: Set[WarlockSpell],
    gain: PactMagicLevelGain,
  ): PactMagicResult = {
    val row = pactMagicRow(warlockLevel)
    val cantrips = eligibleCantrips(spellList)
    val preparedSpells = eligiblePreparedSpells(spellList, warlockLevel)
    val keptCantrips = replaceSpell(held.cantrips, gain.cantripReplacement)
    val keptPreparedSpells = replaceSpell(held.preparedSpells, gain.preparedSpellReplacement)
    if (all {
      validReplacement(held.cantrips, cantrips, gain.cantripReplacement),
      validReplacement(held.preparedSpells, preparedSpells, gain.preparedSpellReplacement),
      validSelection(gain.gainedCantrips, cantrips.exclude(keptCantrips), row.cantrips - held.cantrips.size()),
      validSelection(gain.gainedPreparedSpells, preparedSpells.exclude(keptPreparedSpells), row.preparedSpells - held.preparedSpells.size()),
    })
      PactMagicGained({
        row: row,
        spells: {
          cantrips: gain.gainedCantrips.foldl(keptCantrips, (spells, spell) => spells.union(Set(spell))),
          preparedSpells: gain.gainedPreparedSpells.foldl(keptPreparedSpells, (spells, spell) => spells.union(Set(spell))),
        },
      })
    else
      PactMagicRejected
  }
}
