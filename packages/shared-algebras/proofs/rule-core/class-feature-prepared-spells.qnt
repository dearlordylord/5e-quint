// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.CLASS_FEATURE_PREPARED_PROJECTION
// UNIT-PROFILE-COVERAGE: qnt-owner character-sheet.class-feature-prepared-spell-access character-sheet.druid-circle-land-spell-access
module class_feature_prepared_spells {
  // SRD 5.2.1 classes.md:2970 (Life Domain; 6008, 8641 and 9751 say the same for
  // Devotion, Draconic and Fiend Spells): "When you reach a Cleric level specified
  // in the Life Domain Spells table, you thereafter always have the listed spells
  // prepared."
  // classes.md:4412 (Circle of the Land): "choose one type of land [...]. Consult
  // the table below that corresponds to the chosen type; you have the spells
  // listed for your Druid level and lower prepared."
  // classes.md:5659, 5692, 6416 (Paladin's Smite, Faithful Steed, Favored Enemy):
  // "You always have the _Divine Smite_ spell prepared." One spell, from the level
  // of the feature on.
  type SpellTableRow = { classLevel: int, spells: Set[int] }

  type PreparedSpellFeature =
    | SpellTable(Set[SpellTableRow])
    // One table per land.
    | LandSpellTables(int -> Set[SpellTableRow])

  type FeatureAccess =
    | FeatureNotHeld
    | FeatureHeld({ classLevel: int, chosenLand: int })

  pure def rowsReached(rows: Set[SpellTableRow], classLevel: int): Set[int] =
    rows.filter(row => row.classLevel <= classLevel).map(row => row.spells).flatten()

  pure def alwaysPreparedSpells(feature: PreparedSpellFeature, access: FeatureAccess): Set[int] =
    match access {
      | FeatureNotHeld => Set()
      | FeatureHeld(held) =>
        match feature {
          | SpellTable(rows) => rowsReached(rows, held.classLevel)
          | LandSpellTables(tables) =>
            if (tables.keys().contains(held.chosenLand)) rowsReached(tables.get(held.chosenLand), held.classLevel) else Set()
        }
    }

  // spells.md:69: "a spell that you always have prepared doesn't count against the
  // number of spells on that list."
  pure def withinPreparedNumber(preparedList: Set[int], alwaysPrepared: Set[int], preparedNumber: int): bool =
    preparedList.exclude(alwaysPrepared).size() <= preparedNumber

  pure def preparedSpells(preparedList: Set[int], alwaysPrepared: Set[int]): Set[int] =
    preparedList.union(alwaysPrepared)
}
