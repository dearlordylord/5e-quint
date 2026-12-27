// KERNEL-COVERAGE: qnt-owner CREATION.CLASS_FEATURE_OPTION.PROJECTION
// UNIT-PROFILE-COVERAGE: qnt-owner character-creation.class-feature-option-projection
module class_feature_option_choice {
  import granted_choice_selection.* from "./granted-choice-selection"

  // SRD 5.2.1 classes.md:2207 (Cleric) and 3523 (Druid): "one of the following
  // sacred roles of your choice".
  // classes.md:2209 (Protector): "proficiency with Martial weapons and training
  // with Heavy armor". classes.md:3527 (Warden): "proficiency with Martial weapons
  // and training with Medium armor".
  // classes.md:2211 (Thaumaturge): "You know one extra cantrip from the Cleric
  // spell list. [...] a bonus to your Intelligence (Arcana or Religion) checks. The
  // bonus equals your Wisdom modifier (minimum of +1)." classes.md:3525
  // (Magician): the same with the Druid list and Arcana or Nature.
  // classes.md:5655 (Blessed Warrior): "You learn two Cleric cantrips of your
  // choice". classes.md:6439 (Druidic Warrior): "You learn two Druid cantrips".
  // classes.md:7690 (Metamagic): "you gain two Metamagic options of your choice".
  type OptionFeature =
    | DivineOrder
    | PrimalOrder
    | PaladinFightingStyle
    | RangerFightingStyle

  type FeatureOption =
    | Protector
    | Thaumaturge
    | Magician
    | Warden
    | BlessedWarrior
    | DruidicWarrior

  type CheckSkill = Arcana | Religion | Nature

  type OptionGrant = {
    martialWeapons: bool,
    heavyArmor: bool,
    mediumArmor: bool,
    cantripCount: int,
    bonusSkills: Set[CheckSkill],
  }

  type OptionChoiceFacts = {
    feature: OptionFeature,
    wisdomModifier: int,
    // The cantrips on the list that the option names.
    listCantrips: Set[int],
    knownCantrips: Set[int],
  }

  type OptionChoiceResult =
    | OptionChosen({ grant: OptionGrant, knownCantrips: Set[int], checkBonus: int })
    | OptionChoiceRejected

  pure val noGrant: OptionGrant =
    { martialWeapons: false, heavyArmor: false, mediumArmor: false, cantripCount: 0, bonusSkills: Set() }

  pure def offeredOptions(feature: OptionFeature): Set[FeatureOption] =
    match feature {
      | DivineOrder => Set(Protector, Thaumaturge)
      | PrimalOrder => Set(Magician, Warden)
      | PaladinFightingStyle => Set(BlessedWarrior)
      | RangerFightingStyle => Set(DruidicWarrior)
    }

  pure def optionGrant(option: FeatureOption): OptionGrant =
    match option {
      | Protector => { ...noGrant, martialWeapons: true, heavyArmor: true }
      | Thaumaturge => { ...noGrant, cantripCount: 1, bonusSkills: Set(Arcana, Religion) }
      | Magician => { ...noGrant, cantripCount: 1, bonusSkills: Set(Arcana, Nature) }
      | Warden => { ...noGrant, martialWeapons: true, mediumArmor: true }
      | BlessedWarrior => { ...noGrant, cantripCount: 2 }
      | DruidicWarrior => { ...noGrant, cantripCount: 2 }
    }

  pure def optionCheckBonus(grant: OptionGrant, wisdomModifier: int): int =
    if (grant.bonusSkills == Set()) 0
    else if (wisdomModifier < 1) 1
    else wisdomModifier

  pure def chooseFeatureOption(facts: OptionChoiceFacts, option: FeatureOption, cantrips: List[int]): OptionChoiceResult = {
    val grant = optionGrant(option)
    if (offeredOptions(facts.feature).contains(option) and
        validSelection(cantrips, facts.listCantrips.exclude(facts.knownCantrips), grant.cantripCount))
      OptionChosen({
        grant: grant,
        knownCantrips: cantrips.foldl(facts.knownCantrips, (known, cantrip) => known.union(Set(cantrip))),
        checkBonus: optionCheckBonus(grant, facts.wisdomModifier),
      })
    else
      OptionChoiceRejected
  }

  pure def validMetamagicChoice(selected: List[int], offered: Set[int]): bool =
    validSelection(selected, offered, 2)
}
