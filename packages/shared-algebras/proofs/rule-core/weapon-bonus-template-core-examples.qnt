// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.weapon-bonus-template
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.ammunition-bonus-template
module weaponBonusTemplateCoreExamples {
  import weaponBonusTemplateCore.* from "./weapon-bonus-template-core"

  pure val plainWeapon: WeaponItem = { templateBonus: 0, magicWeaponBonus: 0 }
  pure val plusOneWeapon: WeaponItem = { templateBonus: 1, magicWeaponBonus: 0 }
  pure val plusThreeWeapon: WeaponItem = { templateBonus: 3, magicWeaponBonus: 0 }

  run theTemplateBonusAddsToAttackAndDamageRolls = all {
    assert(attackRollBonus(5, plusOneWeapon) == 6),
    assert(damageRollBonus(3, plusOneWeapon) == 4),
    assert(attackRollBonus(5, plusThreeWeapon) == 8),
    assert(damageRollBonus(3, plusThreeWeapon) == 6),
  }

  run aNonmagicalWeaponAddsNothing = all {
    assert(attackRollBonus(5, plainWeapon) == 5),
    assert(damageRollBonus(3, plainWeapon) == 3),
  }

  run aFiredPieceAddsItsBonusToTheWeapons = all {
    assert(firedAttackRollBonus(5, plainWeapon, 0) == 5),
    assert(firedAttackRollBonus(5, plainWeapon, 2) == 7),
    assert(firedDamageRollBonus(3, plainWeapon, 2) == 5),
    assert(firedAttackRollBonus(5, plusThreeWeapon, 2) == 10),
    assert(firedDamageRollBonus(3, plusThreeWeapon, 2) == 8),
    assert(firedAttackRollBonus(5, { ...plainWeapon, magicWeaponBonus: 1 }, 2) == 8),
  }

  run magicWeaponTargetsOnlyANonmagicalWeapon = all {
    assert(magicWeaponCanTarget(plainWeapon)),
    assert(not(magicWeaponCanTarget(plusOneWeapon))),
    assert(attackRollBonus(5, { ...plainWeapon, magicWeaponBonus: 2 }) == 7),
  }
}
