// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.worn-saving-throw-bonus
module wornItemCoreExamples {
  import wornItemCore.* from "./worn-item-core"

  pure val cloakOfProtection: WornItem = {
    armorClassBonus: 1,
    needsNoArmorOrShield: false,
    savingThrowBonus: 1,
    requiresAttunement: true,
  }
  pure val bracersOfDefense: WornItem = {
    armorClassBonus: 2,
    needsNoArmorOrShield: true,
    savingThrowBonus: 0,
    requiresAttunement: true,
  }
  pure val plainCloak: WornItem =
    { ...cloakOfProtection, requiresAttunement: false }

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
}
