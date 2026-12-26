// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-creation.weapon-mastery-choice
module weapon_mastery_choice_tests {
  import weapon_mastery_choice.* from "./weapon-mastery-choice"

  // The Rogue's proficiencies: Simple weapons, and Martial weapons that have the
  // Finesse or Light property.
  pure val rogueWeapons: Set[WeaponKind] = Set(
    { ref: "longsword", melee: true, proficient: false },
    { ref: "flail", melee: true, proficient: false },
    { ref: "spear", melee: true, proficient: true },
    { ref: "quarterstaff", melee: true, proficient: true },
    { ref: "shortbow", melee: false, proficient: true },
    { ref: "longbow", melee: false, proficient: false },
  )
  // Proficient with all Simple and Martial weapons.
  pure val warriorWeapons: Set[WeaponKind] =
    rogueWeapons.map(weapon => { ...weapon, proficient: true })

  run choosesTheLevelOneWeapons_test = all {
    assert(chooseWeaponMastery(FighterWeaponMastery, 1, warriorWeapons, ["longsword", "spear", "flail"]) == WeaponMasteryChosen(Set("longsword", "spear", "flail"))),
    assert(chooseWeaponMastery(BarbarianWeaponMastery, 1, warriorWeapons, ["longsword", "spear"]) == WeaponMasteryChosen(Set("longsword", "spear"))),
    assert(chooseWeaponMastery(ProficientWeaponMastery, 1, warriorWeapons, ["longsword", "spear"]) == WeaponMasteryChosen(Set("longsword", "spear"))),
    assert(chooseWeaponMastery(ProficientWeaponMastery, 1, rogueWeapons, ["spear", "quarterstaff"]) == WeaponMasteryChosen(Set("spear", "quarterstaff"))),
  }

  run choosesTheNumberOfTheClassLevel_test = all {
    assert(chooseWeaponMastery(FighterWeaponMastery, 4, warriorWeapons, ["longsword", "spear", "flail", "longbow"]) == WeaponMasteryChosen(Set("longsword", "spear", "flail", "longbow"))),
    assert(chooseWeaponMastery(FighterWeaponMastery, 4, warriorWeapons, ["longsword", "spear", "flail"]) == WeaponMasteryChoiceRejected),
    assert(chooseWeaponMastery(BarbarianWeaponMastery, 10, warriorWeapons, ["longsword", "spear", "flail", "quarterstaff"]) == WeaponMasteryChosen(Set("longsword", "spear", "flail", "quarterstaff"))),
  }

  run countsFollowTheClassTables_test = all {
    assert([1, 3, 4, 9, 10, 20].foldl([], (counts, level) => counts.append(weaponMasteryCount(BarbarianWeaponMastery, level))) == [2, 2, 3, 3, 4, 4]),
    assert([1, 3, 4, 9, 10, 15, 16, 20].foldl([], (counts, level) => counts.append(weaponMasteryCount(FighterWeaponMastery, level))) == [3, 3, 4, 4, 5, 5, 6, 6]),
    assert([1, 20].foldl([], (counts, level) => counts.append(weaponMasteryCount(ProficientWeaponMastery, level))) == [2, 2]),
  }

  run rejectsARangedWeaponForTheBarbarianOnly_test = all {
    assert(chooseWeaponMastery(BarbarianWeaponMastery, 1, warriorWeapons, ["longsword", "longbow"]) == WeaponMasteryChoiceRejected),
    assert(chooseWeaponMastery(FighterWeaponMastery, 1, warriorWeapons, ["longsword", "spear", "longbow"]) == WeaponMasteryChosen(Set("longsword", "spear", "longbow"))),
  }

  // classes.md:7051 names Shortbows for the Rogue and 6422 Longbows for the
  // Ranger. The Paladin's text (5647) has the same wording, with no Melee limit.
  run choosesRangedWeaponsWithProficiency_test = all {
    assert(chooseWeaponMastery(ProficientWeaponMastery, 1, rogueWeapons, ["spear", "shortbow"]) == WeaponMasteryChosen(Set("spear", "shortbow"))),
    assert(chooseWeaponMastery(ProficientWeaponMastery, 1, warriorWeapons, ["longbow", "shortbow"]) == WeaponMasteryChosen(Set("longbow", "shortbow"))),
  }

  run rejectsAWeaponWithoutProficiency_test =
    assert(chooseWeaponMastery(ProficientWeaponMastery, 1, rogueWeapons, ["spear", "longsword"]) == WeaponMasteryChoiceRejected)

  run rejectsTheSameKindTwice_test =
    assert(chooseWeaponMastery(BarbarianWeaponMastery, 1, warriorWeapons, ["spear", "spear"]) == WeaponMasteryChoiceRejected)

  run rejectsWrongCount_test = all {
    assert(chooseWeaponMastery(FighterWeaponMastery, 1, warriorWeapons, ["longsword", "spear"]) == WeaponMasteryChoiceRejected),
    assert(chooseWeaponMastery(BarbarianWeaponMastery, 1, warriorWeapons, ["longsword", "spear", "flail"]) == WeaponMasteryChoiceRejected),
  }
}
