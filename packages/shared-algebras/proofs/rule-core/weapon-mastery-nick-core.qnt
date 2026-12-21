// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.WEAPON_MASTERY_NICK
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.weapon-mastery-nick
module weaponMasteryNickCore {
  // .references/srd-5.2.1/equipment.md "Nick": "When you make the extra attack
  // of the Light property, you can make it as part of the Attack action
  // instead of as a Bonus Action. You can make this extra attack only once per
  // turn."
  //
  // .references/srd-5.2.1/equipment.md "Light": "When you take the Attack
  // action on your turn and attack with a Light weapon, you can make one extra
  // attack as a Bonus Action later on the same turn with a different Light
  // weapon."
  //
  // The Nick weapon is the one making the extra attack, and the turn has one
  // Light extra attack whichever route makes it.

  type LightExtraAttackTurn = {
    lightAttackMadeWithAttackAction: bool,
    extraAttackWeaponIsDifferentLightWeapon: bool,
    extraAttackWeaponMasteryIsNick: bool,
    masteryUnlocked: bool,
    extraAttackMade: bool,
    bonusActionAvailable: bool,
  }

  type ExtraAttackRoute = BonusAction | AttackAction

  pure def lightExtraAttackEligible(turn: LightExtraAttackTurn): bool = all {
    turn.lightAttackMadeWithAttackAction,
    turn.extraAttackWeaponIsDifferentLightWeapon,
    not(turn.extraAttackMade),
  }

  pure def nickApplies(turn: LightExtraAttackTurn): bool = all {
    turn.extraAttackWeaponMasteryIsNick,
    turn.masteryUnlocked,
  }

  pure def routeAllowed(
    turn: LightExtraAttackTurn,
    route: ExtraAttackRoute,
  ): bool =
    lightExtraAttackEligible(turn) and (match route {
      | BonusAction => turn.bonusActionAvailable
      | AttackAction => nickApplies(turn)
    })

  // Either route spends the turn's one extra attack; only the Bonus Action
  // route spends the Bonus Action.
  pure def afterExtraAttack(
    turn: LightExtraAttackTurn,
    route: ExtraAttackRoute,
  ): LightExtraAttackTurn =
    if (routeAllowed(turn, route))
      {
        ...turn,
        extraAttackMade: true,
        bonusActionAvailable: match route {
          | BonusAction => false
          | AttackAction => turn.bonusActionAvailable
        },
      }
    else
      turn
}
