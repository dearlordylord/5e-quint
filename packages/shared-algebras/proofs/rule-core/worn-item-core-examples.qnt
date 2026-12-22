// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-ability-score
module wornItemCoreExamples {
  import wornItemCore.* from "./worn-item-core"

  pure val itemWithoutBenefits: WornItem = {
    armorClassBonus: 0,
    needsNoArmorOrShield: false,
    savingThrowBonus: 0,
    abilityCheckBonus: 0,
    resistedDamage: Set(),
    preventedDamage: Set(),
    preventsMagicMissile: false,
    preventsPoisoned: false,
    setsAbilityScoreTo: 0,
    requiresAttunement: true,
  }
  pure val cloakOfProtection: WornItem =
    { ...itemWithoutBenefits, armorClassBonus: 1, savingThrowBonus: 1 }
  pure val bracersOfDefense: WornItem =
    { ...itemWithoutBenefits, armorClassBonus: 2, needsNoArmorOrShield: true }
  pure val plainCloak: WornItem =
    { ...cloakOfProtection, requiresAttunement: false }
  pure val ringOfFireResistance: WornItem = {
    ...itemWithoutBenefits,
    resistedDamage: Set(Fire),
    requiresAttunement: false,
  }
  pure val periaptOfProofAgainstPoison: WornItem = {
    ...itemWithoutBenefits,
    preventedDamage: Set(Poison),
    preventsPoisoned: true,
  }
  pure val broochOfShielding: WornItem = {
    ...itemWithoutBenefits,
    resistedDamage: Set(Force),
    preventsMagicMissile: true,
  }
  pure val amuletOfHealth: WornItem =
    { ...itemWithoutBenefits, setsAbilityScoreTo: 19 }

  pure val stoneOfGoodLuck: WornItem =
    { ...itemWithoutBenefits, abilityCheckBonus: 1, savingThrowBonus: 1 }

  pure val unarmored: Wearer =
    { attuned: true, wearsArmor: false, usesShield: false }
  pure val armored: Wearer = { ...unarmored, wearsArmor: true }
  pure val shielded: Wearer = { ...unarmored, usesShield: true }
  pure val unattuned: Wearer = { ...unarmored, attuned: false }

  run aWornCloakAddsToArmorClassAndSaves = all {
    assert(armorClassBonusInEffect(cloakOfProtection, Worn, unarmored) == 1),
    assert(armorClassBonusInEffect(cloakOfProtection, Worn, armored) == 1),
    assert(armorClassBonusInEffect(cloakOfProtection, Worn, shielded) == 1),
    assert(savingThrowBonusInEffect(cloakOfProtection, Worn, armored) == 1),
  }

  run bracersAskForNoArmorAndNoShield = all {
    assert(armorClassBonusInEffect(bracersOfDefense, Worn, unarmored) == 2),
    assert(armorClassBonusInEffect(bracersOfDefense, Worn, armored) == 0),
    assert(armorClassBonusInEffect(bracersOfDefense, Worn, shielded) == 0),
    assert(savingThrowBonusInEffect(bracersOfDefense, Worn, unarmored) == 0),
  }

  run anItemThatAsksForAttunementNeedsIt = all {
    assert(armorClassBonusInEffect(cloakOfProtection, Worn, unattuned) == 0),
    assert(savingThrowBonusInEffect(cloakOfProtection, Worn, unattuned) == 0),
    assert(armorClassBonusInEffect(plainCloak, Worn, unattuned) == 1),
    assert(savingThrowBonusInEffect(plainCloak, Worn, unattuned) == 1),
  }

  run anItemThatIsNotWornDoesNothing = all {
    assert(armorClassBonusInEffect(cloakOfProtection, Merged, unarmored) == 0),
    assert(savingThrowBonusInEffect(cloakOfProtection, Merged, unarmored) == 0),
    assert(armorClassBonusInEffect(cloakOfProtection, OnGround, unarmored) == 0),
    assert(savingThrowBonusInEffect(cloakOfProtection, OnGround, unarmored) == 0),
  }

  run aStoneOnTheirPersonAddsToChecksAndSaves = all {
    assert(abilityCheckBonusInEffect(stoneOfGoodLuck, Worn, armored) == 1),
    assert(savingThrowBonusInEffect(stoneOfGoodLuck, Worn, armored) == 1),
    assert(armorClassBonusInEffect(stoneOfGoodLuck, Worn, unarmored) == 0),
    assert(abilityCheckBonusInEffect(cloakOfProtection, Worn, unarmored) == 0),
  }

  run theStoneNeedsAttunementAndToBeOnTheirPerson = all {
    assert(abilityCheckBonusInEffect(stoneOfGoodLuck, Worn, unattuned) == 0),
    assert(abilityCheckBonusInEffect(stoneOfGoodLuck, Merged, unarmored) == 0),
    assert(abilityCheckBonusInEffect(stoneOfGoodLuck, OnGround, unarmored) == 0),
  }

  // What the wearer of this one item takes from 9 damage.
  pure def takenOfNine(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer,
    damageType: DamageType,
    fromMagicMissile: bool
  ): int =
    damageTaken(
      9,
      resistsDamageInEffect(magicItem, place, wearer, damageType),
      preventsDamageInEffect(magicItem, place, wearer, damageType, fromMagicMissile)
    )

  run aWornItemDefendsAgainstItsOwnDamage = all {
    assert(takenOfNine(ringOfFireResistance, Worn, unattuned, Fire, false) == 4),
    assert(takenOfNine(ringOfFireResistance, Worn, unattuned, Poison, false) == 9),
    assert(takenOfNine(periaptOfProofAgainstPoison, Worn, armored, Poison, false) == 0),
    assert(takenOfNine(periaptOfProofAgainstPoison, Worn, armored, Fire, false) == 9),
  }

  run resistanceFromTwoItemsHalvesOnce =
    assert(
      damageTaken(
        9,
        resistsDamageInEffect(ringOfFireResistance, Worn, unarmored, Fire) or
          resistsDamageInEffect(
            { ...ringOfFireResistance, requiresAttunement: true },
            Worn,
            unarmored,
            Fire
          ),
        false
      ) == 4
    )

  run theBroochStopsMagicMissileAndHalvesOtherForceDamage = all {
    assert(takenOfNine(broochOfShielding, Worn, unarmored, Force, true) == 0),
    assert(takenOfNine(broochOfShielding, Worn, unarmored, Force, false) == 4),
    assert(takenOfNine(broochOfShielding, Worn, unattuned, Force, true) == 9),
  }

  run anItemThatIsNotWornDefendsAgainstNothing = all {
    assert(takenOfNine(ringOfFireResistance, OnGround, unarmored, Fire, false) == 9),
    assert(takenOfNine(periaptOfProofAgainstPoison, Merged, unarmored, Poison, false) == 9),
    assert(takenOfNine(broochOfShielding, OnGround, unarmored, Force, true) == 9),
  }

  pure def periaptPreventsPoisoned(place: Place, wearer: Wearer): bool =
    preventsPoisonedInEffect(periaptOfProofAgainstPoison, place, wearer)

  run thePeriaptPreventsPoisoned = all {
    assert(not(hasPoisonedAfterEffect(false, periaptPreventsPoisoned(Worn, unarmored)))),
    assert(hasPoisonedAfterEffect(false, periaptPreventsPoisoned(Worn, unattuned))),
    assert(not(preventsPoisonedInEffect(broochOfShielding, Worn, unarmored))),
  }

  // The wearer was already Poisoned. The condition doesn't affect them while the
  // periapt is worn, and does again once it is off.
  run thePeriaptHoldsOffAnEarlierPoisoned = all {
    assert(not(affectedByPoisoned(true, periaptPreventsPoisoned(Worn, unarmored)))),
    assert(hasPoisonedAfterEffect(true, periaptPreventsPoisoned(Worn, unarmored))),
    assert(affectedByPoisoned(true, periaptPreventsPoisoned(OnGround, unarmored))),
    assert(affectedByPoisoned(true, periaptPreventsPoisoned(Merged, unarmored))),
  }

  run theAmuletSetsAScoreOnlyToRaiseIt = all {
    assert(abilityScoreInEffect(amuletOfHealth, Worn, armored, 8) == 19),
    assert(abilityScoreInEffect(amuletOfHealth, Worn, armored, 19) == 19),
    assert(abilityScoreInEffect(amuletOfHealth, Worn, armored, 20) == 20),
    assert(abilityScoreInEffect(cloakOfProtection, Worn, armored, 8) == 8),
  }

  run theScoreIsItsOwnWithoutTheAmulet = all {
    assert(abilityScoreInEffect(amuletOfHealth, Worn, unattuned, 8) == 8),
    assert(abilityScoreInEffect(amuletOfHealth, Merged, unarmored, 8) == 8),
    assert(abilityScoreInEffect(amuletOfHealth, OnGround, unarmored, 8) == 8),
  }

  // A Fighter of level 5 with Constitution 15 has 44 Hit Points, or 54 with the
  // amulet.
  run hitPointsFollowTheMaximumDownAndNotUp = all {
    assert(hitPointsUnderMaximum(44, 54) == 44),
    assert(hitPointsUnderMaximum(54, 44) == 44),
    assert(hitPointsUnderMaximum(30, 44) == 30),
  }
}
