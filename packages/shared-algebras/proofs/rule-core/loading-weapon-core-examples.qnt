// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.EQUIPMENT.LOADING_WEAPON

module loadingWeaponCoreExamples {
  import loadingWeaponCore.* from "./loading-weapon-core"
  import ammunitionLifecycle.* from "./ammunition-lifecycle"
  import attackActionAdditionalAttacks.* from "./attack-action-additional-attacks"
  import unitFeatureActionCountCore.* from "./unit-feature-action-count-core"

  pure val ordinary = {
    occurrence: ActionFiringOccurrence(1),
    weapon: "crossbow-copy-1",
  }

  run test_loading_uses_each_weapon_and_action_occurrence = {
    val acceptedFires = Set(ordinary)
    all {
      assert(loadingWeaponFireAllowed(ordinary, Set())),
      assert(not(loadingWeaponFireAllowed(ordinary, acceptedFires))),
      assert(loadingWeaponFireAllowed(
        ordinary.with("weapon", "crossbow-copy-2"), acceptedFires
      )),
      assert(loadingWeaponFireAllowed(
        ordinary.with("occurrence", ActionFiringOccurrence(2)), acceptedFires
      )),
      assert(loadingWeaponFireAllowed(
        ordinary.with("occurrence", BonusActionFiringOccurrence(1)), acceptedFires
      )),
      assert(loadingWeaponFireAllowed(
        ordinary.with("occurrence", ReactionFiringOccurrence(1)), acceptedFires
      )),
    }
  }

  run test_loading_denies_repeat_fires_in_each_bonus_action_and_reaction = {
    val bonus = ordinary.with("occurrence", BonusActionFiringOccurrence(1))
    val reaction = ordinary.with("occurrence", ReactionFiringOccurrence(1))
    all {
      assert(not(loadingWeaponFireAllowed(bonus, Set(bonus)))),
      assert(not(loadingWeaponFireAllowed(reaction, Set(reaction)))),
      assert(loadingWeaponFireAllowed(
        bonus.with("occurrence", BonusActionFiringOccurrence(2)), Set(bonus)
      )),
      assert(loadingWeaponFireAllowed(
        reaction.with("occurrence", ReactionFiringOccurrence(2)), Set(reaction)
      )),
    }
  }

  run test_loading_keeps_ammunition_and_other_extra_attack_availability_separate = {
    val first = takeAttackActionWithAttackCountScaling(
      initialAttackActionAttackCountState,
      { additionalAttacks: OneAdditionalAttack }
    )
    val bolt = nonmagicalAmmunition(BoltAmmunition)
    val stock = { piece: bolt, remaining: 2 }
    val hands = TwoHandedOperatingHands({
      left: AmmunitionHandHoldsAttackingWeapon,
      right: AmmunitionHandHoldsAttackingWeapon,
    })
    val remaining = ammunitionAfterAcceptedAttack(stock, bolt)
    val extraAttackWithAnotherWeapon = resolveExtraAttackSlot(first.state)
    all {
      assert(first.attackWasResolved),
      assert(ammunitionAttackReady(stock, bolt, hands)),
      assert(remaining.remaining == 1),
      assert(ammunitionAttackReady(remaining, bolt, hands)),
      assert(not(loadingWeaponFireAllowed(ordinary, Set(ordinary)))),
      assert(extraAttackWithAnotherWeapon.attackWasResolved),
      assert(not(extraAttackWithAnotherWeapon.actionWasSpent)),
    }
  }
}
