// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-sheet.weapon-mastery-reselection character-sheet.weapon-mastery-class-level-reselection character-creation.weapon-mastery-level-gain
// SRD 5.2.1 classes.md:264, 4804: Barbarians and Fighters "change one of those
// weapon choices" after a Long Rest. classes.md:5649, 6425, 7053: Paladins,
// Rangers and Rogues "can change the kinds of weapons you chose". classes.md:95,
// 4666: level 4 gives a Barbarian three kinds and a Fighter four.
module weapon_mastery_reselection_tests {
  import weaponMasteryReselection.* from "./weapon-mastery-reselection"

  pure def reselected(weaponRefs: List[str]): WeaponMasteryReselectionResult =
    WeaponMasteryReselectionAccepted({ selectedWeaponRefs: weaponRefs })
  pure def gained(weaponRefs: List[str]): WeaponMasteryLevelGainResult =
    WeaponMasteryLevelGainAccepted({ selectedWeaponRefs: weaponRefs })

  pure def bothChoicesFree(current: List[str], requested: List[str]): WeaponMasteryReselectionFacts = {
    choiceCount: 2,
    longRestChangeCount: 2,
    currentWeaponRefs: current,
    requestedWeaponRefs: requested,
    eligibleWeaponRefs: Set("longsword", "dagger", "spear", "flail", "shortbow", "shortsword"),
  }
  pure def oneChoiceFree(requested: List[str]): WeaponMasteryReselectionFacts =
    { ...bothChoicesFree(["longsword", "dagger"], requested), longRestChangeCount: 1 }
  pure def fighterFourRest(requested: List[str]): WeaponMasteryReselectionFacts = {
    ...bothChoicesFree(["longsword", "dagger", "spear", "shortbow"], requested),
    choiceCount: 4,
    longRestChangeCount: 1,
  }
  pure def barbarianFourRest(requested: List[str]): WeaponMasteryReselectionFacts = {
    ...bothChoicesFree(["longsword", "dagger", "spear"], requested),
    choiceCount: 3,
    longRestChangeCount: 1,
    eligibleWeaponRefs: Set("longsword", "dagger", "spear", "flail"),
  }
  pure def fighterFourGain(requested: List[str]): WeaponMasteryLevelGainFacts = {
    currentChoiceCount: 3,
    nextChoiceCount: 4,
    currentWeaponRefs: ["longsword", "spear", "flail"],
    requestedWeaponRefs: requested,
    eligibleWeaponRefs: Set("longsword", "spear", "flail", "shortsword", "shortbow"),
  }

  run changesBothWeapons_test = all {
    assert(applyWeaponMasteryLongRestReselection(bothChoicesFree(["longsword", "dagger"], ["spear", "flail"])) == reselected(["spear", "flail"])),
    assert(applyWeaponMasteryLongRestReselection(bothChoicesFree(["dagger", "shortbow"], ["spear", "shortsword"])) == reselected(["spear", "shortsword"])),
  }

  run changesOneWeaponOfTwo_test =
    assert(applyWeaponMasteryLongRestReselection(oneChoiceFree(["longsword", "flail"])) == reselected(["longsword", "flail"]))

  run rejectsTwoChangesWhenOneIsAllowed_test =
    assert(applyWeaponMasteryLongRestReselection(oneChoiceFree(["spear", "flail"])) == WeaponMasteryReselectionRejected)

  run levelFourChangesOneWeapon_test = all {
    assert(applyWeaponMasteryLongRestReselection(fighterFourRest(["longsword", "dagger", "spear", "flail"])) == reselected(["longsword", "dagger", "spear", "flail"])),
    assert(applyWeaponMasteryLongRestReselection(barbarianFourRest(["longsword", "dagger", "flail"])) == reselected(["longsword", "dagger", "flail"])),
  }

  run keepsAnUnchangedSelection_test =
    assert(applyWeaponMasteryLongRestReselection(fighterFourRest(["longsword", "dagger", "spear", "shortbow"])) == reselected(["longsword", "dagger", "spear", "shortbow"]))

  run rejectsTwoChangesAtLevelFour_test =
    assert(applyWeaponMasteryLongRestReselection(fighterFourRest(["longsword", "dagger", "shortsword", "flail"])) == WeaponMasteryReselectionRejected)

  run levelFourAddsOneWeapon_test = all {
    assert(applyWeaponMasteryLevelGain(fighterFourGain(["longsword", "spear", "flail", "shortsword"])) == gained(["longsword", "spear", "flail", "shortsword"])),
    assert(applyWeaponMasteryLevelGain({
      currentChoiceCount: 2,
      nextChoiceCount: 3,
      currentWeaponRefs: ["longsword", "quarterstaff"],
      requestedWeaponRefs: ["longsword", "quarterstaff", "spear"],
      eligibleWeaponRefs: Set("longsword", "quarterstaff", "spear"),
    }) == gained(["longsword", "quarterstaff", "spear"])),
  }

  run rejectsTwoWeaponsForOneNewChoice_test = {
    val facts = fighterFourGain(["longsword", "spear", "flail", "shortsword", "shortbow"])
    all {
      assert(applyWeaponMasteryLevelGain(facts) == WeaponMasteryLevelGainRejected),
      assert(not(requestedWeaponMasteryLevelGainSelectionMatchesChoiceCount(facts))),
    }
  }

  run rejectsAHeldWeaponAsTheNewChoice_test = {
    val facts = fighterFourGain(["longsword", "spear", "flail", "longsword"])
    all {
      assert(applyWeaponMasteryLevelGain(facts) == WeaponMasteryLevelGainRejected),
      assert(not(requestedWeaponMasteryLevelGainChoicesDistinct(facts))),
    }
  }
}
