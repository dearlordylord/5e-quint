// KERNEL-COVERAGE: qnt-owner CREATION.WEAPON_MASTERY.CHOICE_FINALIZATION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.weapon-mastery-choice
module weapon_mastery_choice {
  import weaponMasteryReselection.* from "./weapon-mastery-reselection"

  // SRD 5.2.1 classes.md:264 (Barbarian): "the mastery properties of two kinds of
  // Simple or Martial Melee weapons of your choice".
  // classes.md:4804 (Fighter): "three kinds of Simple or Martial weapons of your
  // choice".
  // classes.md:5647 (Paladin), 6422 (Ranger), 7051 (Rogue): "two kinds of weapons
  // of your choice with which you have proficiency".
  // classes.md:266 and 4806: Barbarians and Fighters gain more kinds "as shown in
  // the Weapon Mastery column" of their tables (classes.md:71-223, 4645-4778).
  type WeaponMasteryFeature =
    | BarbarianWeaponMastery
    | FighterWeaponMastery
    | ProficientWeaponMastery

  type WeaponKind = { ref: str, melee: bool, proficient: bool }

  type WeaponMasteryChoiceResult =
    | WeaponMasteryChosen(Set[str])
    | WeaponMasteryChoiceRejected

  pure def weaponMasteryCount(feature: WeaponMasteryFeature, classLevel: int): int =
    match feature {
      | BarbarianWeaponMastery => if (classLevel >= 10) 4 else if (classLevel >= 4) 3 else 2
      | FighterWeaponMastery => if (classLevel >= 16) 6 else if (classLevel >= 10) 5 else if (classLevel >= 4) 4 else 3
      | ProficientWeaponMastery => 2
    }

  pure def eligibleWeaponRefs(feature: WeaponMasteryFeature, weapons: Set[WeaponKind]): Set[str] =
    weapons.filter(weapon =>
      match feature {
        | BarbarianWeaponMastery => weapon.melee
        | FighterWeaponMastery => true
        | ProficientWeaponMastery => weapon.proficient
      }).map(weapon => weapon.ref)

  pure def chooseWeaponMastery(
    feature: WeaponMasteryFeature,
    classLevel: int,
    weapons: Set[WeaponKind],
    selected: List[str],
  ): WeaponMasteryChoiceResult =
    if (all {
      selected.length() == weaponMasteryCount(feature, classLevel),
      not(weaponMasteryWeaponRefsHaveDuplicates(selected)),
      allWeaponMasteryWeaponRefsIn(selected, eligibleWeaponRefs(feature, weapons)),
    })
      WeaponMasteryChosen(weaponMasteryWeaponRefSet(selected))
    else
      WeaponMasteryChoiceRejected
}
