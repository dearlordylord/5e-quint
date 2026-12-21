// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.weapon-mastery-nick
module weaponMasteryNickCoreExamples {
  import weaponMasteryNickCore.* from "./weapon-mastery-nick-core"

  pure val afterLightAttack: LightExtraAttackTurn = {
    lightAttackMadeWithAttackAction: true,
    extraAttackWeaponIsDifferentLightWeapon: true,
    extraAttackWeaponMasteryIsNick: true,
    masteryUnlocked: true,
    extraAttackMade: false,
    bonusActionAvailable: true,
  }

  run nickMakesTheExtraAttackPartOfTheAttackAction = all {
    assert(routeAllowed(afterLightAttack, AttackAction)),
    assert(afterExtraAttack(afterLightAttack, AttackAction).bonusActionAvailable),
    assert(afterExtraAttack(afterLightAttack, AttackAction).extraAttackMade),
    assert(routeAllowed({ ...afterLightAttack, bonusActionAvailable: false }, AttackAction)),
  }

  run nickNeedsTheUnlockedMasteryOnTheExtraAttackWeapon = all {
    assert(not(routeAllowed({ ...afterLightAttack, extraAttackWeaponMasteryIsNick: false }, AttackAction))),
    assert(not(routeAllowed({ ...afterLightAttack, masteryUnlocked: false }, AttackAction))),
    assert(routeAllowed({ ...afterLightAttack, masteryUnlocked: false }, BonusAction)),
  }

  run theLightPropertyStillGatesTheExtraAttack = all {
    assert(not(routeAllowed({ ...afterLightAttack, lightAttackMadeWithAttackAction: false }, AttackAction))),
    assert(not(routeAllowed({ ...afterLightAttack, extraAttackWeaponIsDifferentLightWeapon: false }, AttackAction))),
  }

  run oneLightExtraAttackPerTurnByEitherRoute = all {
    assert(not(routeAllowed(afterExtraAttack(afterLightAttack, AttackAction), AttackAction))),
    assert(not(routeAllowed(afterExtraAttack(afterLightAttack, AttackAction), BonusAction))),
    assert(not(routeAllowed(afterExtraAttack(afterLightAttack, BonusAction), AttackAction))),
    assert(not(afterExtraAttack(afterLightAttack, BonusAction).bonusActionAvailable)),
    assert(afterExtraAttack({ ...afterLightAttack, extraAttackMade: true }, AttackAction) == { ...afterLightAttack, extraAttackMade: true }),
  }
}
