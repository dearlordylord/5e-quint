// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.armor-class-bonus-template
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.armor-burden-relief-template
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.critical-hit-suppression-template
module armorMagicTemplateCoreExamples {
  import armorMagicTemplateCore.* from "./armor-magic-template-core"

  pure val chainMail: ArmorItem = {
    magic: Nonmagical,
    strengthRequirement: 13,
    stealthDisadvantage: true,
  }
  pure val plusTwo: ArmorItem = { ...chainMail, magic: ArmorClassBonus(2) }
  pure val mithral: ArmorItem = { ...chainMail, magic: BurdenRelief }
  pure val adamantine: ArmorItem = { ...chainMail, magic: CriticalHitSuppression }

  run onlyWornBonusArmorRaisesArmorClass = all {
    assert(armorMagicBonus(plusTwo, true) == 2),
    assert(armorMagicBonus(plusTwo, false) == 0),
    assert(armorMagicBonus(chainMail, true) == 0),
    assert(armorMagicBonus(mithral, true) == 0),
  }

  run aMagicShieldAddsToItsNormalBonus = all {
    assert(shieldBonus({ magicBonus: 0 }, true, true) == 2),
    assert(shieldBonus({ magicBonus: 3 }, true, true) == 5),
    assert(shieldBonus({ magicBonus: 3 }, false, true) == 0),
    assert(shieldBonus({ magicBonus: 3 }, true, false) == 0),
  }

  run mithralLiftsBothBurdens = all {
    assert(stealthCheckHasDisadvantage(chainMail, true)),
    assert(not(stealthCheckHasDisadvantage(mithral, true))),
    assert(strengthPenaltyFeet(chainMail, true, 10) == 10),
    assert(strengthPenaltyFeet(chainMail, true, 13) == 0),
    assert(strengthPenaltyFeet(mithral, true, 10) == 0),
  }

  run otherMagicKeepsTheBurdensAndUnwornArmorHasNone = all {
    assert(stealthCheckHasDisadvantage(plusTwo, true)),
    assert(strengthPenaltyFeet(adamantine, true, 10) == 10),
    assert(not(stealthCheckHasDisadvantage(chainMail, false))),
    assert(strengthPenaltyFeet(chainMail, false, 10) == 0),
  }

  run adamantineTurnsACriticalHitIntoANormalHit = all {
    assert(hitOnWearer(adamantine, true, CriticalHit) == NormalHit),
    assert(hitOnWearer(adamantine, true, NormalHit) == NormalHit),
    assert(hitOnWearer(adamantine, true, Miss) == Miss),
    assert(hitOnWearer(adamantine, false, CriticalHit) == CriticalHit),
    assert(hitOnWearer(plusTwo, true, CriticalHit) == CriticalHit),
  }
}
