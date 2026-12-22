// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof magic-item.weapon-bonus-template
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

  run magicWeaponTargetsOnlyANonmagicalWeapon = all {
    assert(magicWeaponCanTarget(plainWeapon)),
    assert(not(magicWeaponCanTarget(plusOneWeapon))),
    assert(attackRollBonus(5, { ...plainWeapon, magicWeaponBonus: 2 }) == 7),
  }
}
