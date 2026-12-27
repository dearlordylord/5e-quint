// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-sheet.class-feature-prepared-spell-access character-sheet.druid-circle-land-spell-access
module class_feature_prepared_spells_tests {
  import class_feature_prepared_spells.* from "./class-feature-prepared-spells"

  // Levels 3 and 5 of the Life Domain Spells table: four spells, then two.
  pure val lifeDomain: PreparedSpellFeature = SpellTable(Set(
    { classLevel: 3, spells: 1.to(4) },
    { classLevel: 5, spells: Set(5, 6) },
  ))
  pure val temperate = 1
  pure val polar = 2
  pure val circleOfTheLand: PreparedSpellFeature = LandSpellTables(Map(
    temperate -> Set({ classLevel: 3, spells: Set(11, 12, 13) }, { classLevel: 5, spells: Set(14) }),
    polar -> Set({ classLevel: 3, spells: Set(21, 22, 13) }, { classLevel: 5, spells: Set(24) }),
  ))
  pure val paladinsSmite: PreparedSpellFeature = SpellTable(Set({ classLevel: 2, spells: Set(31) }))

  pure def at(classLevel: int): FeatureAccess = FeatureHeld({ classLevel: classLevel, chosenLand: temperate })

  run preparesTheRowsReached_test = all {
    assert(alwaysPreparedSpells(lifeDomain, at(3)) == Set(1, 2, 3, 4)),
    assert(alwaysPreparedSpells(lifeDomain, at(4)) == Set(1, 2, 3, 4)),
    assert(alwaysPreparedSpells(lifeDomain, at(5)) == Set(1, 2, 3, 4, 5, 6)),
    assert(alwaysPreparedSpells(paladinsSmite, at(2)) == Set(31)),
  }

  run preparesTheSpellsOfTheChosenLandOnly_test = all {
    assert(alwaysPreparedSpells(circleOfTheLand, at(3)) == Set(11, 12, 13)),
    assert(alwaysPreparedSpells(circleOfTheLand, at(5)) == Set(11, 12, 13, 14)),
    assert(alwaysPreparedSpells(circleOfTheLand, FeatureHeld({ classLevel: 3, chosenLand: polar })) == Set(21, 22, 13)),
  }

  run preparesNothingWithoutTheFeature_test = all {
    assert(alwaysPreparedSpells(lifeDomain, FeatureNotHeld) == Set()),
    assert(alwaysPreparedSpells(paladinsSmite, at(1)) == Set()),
  }

  run doesNotCountAgainstThePreparedList_test = all {
    // Two spells fit on the list. Spell 1 is always prepared as well.
    assert(withinPreparedNumber(Set(1, 40, 41), Set(1, 2, 3, 4), 2)),
    assert(not(withinPreparedNumber(Set(40, 41, 42), Set(1, 2, 3, 4), 2))),
    assert(preparedSpells(Set(1, 40, 41), Set(1, 2, 3, 4)) == Set(1, 2, 3, 4, 40, 41)),
  }
}
