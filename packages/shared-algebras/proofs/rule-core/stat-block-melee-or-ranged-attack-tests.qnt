// -*- mode: Bluespec; -*-
module statBlockMeleeOrRangedAttackTests {
  import statBlockMeleeOrRangedAttack.* from "./stat-block-melee-or-ranged-attack"

  run aMeleeOrRangedAttackOffersBothTypes = all {
    assert(offeredAttackTypes(PrintedMeleeOrRanged, NothingThrown) == Set(MeleeAttack, RangedAttack)),
    assert(offeredAttackTypes(PrintedMelee, NothingThrown) == Set(MeleeAttack)),
    assert(offeredAttackTypes(PrintedRanged, NothingThrown) == Set(RangedAttack)),
  }

  run aThrowUsesUpOneGearWeapon = all {
    assert(thrownWeaponAfterAttack(GearWeaponsLeft(3), RangedAttack, AttackRollAccepted) == GearWeaponsLeft(2)),
    assert(thrownWeaponAfterAttack(GearWeaponsLeft(3), MeleeAttack, AttackRollAccepted) == GearWeaponsLeft(3)),
    assert(thrownWeaponAfterAttack(GearWeaponsLeft(3), RangedAttack, AttackPreventedBeforeRoll) == GearWeaponsLeft(3)),
    assert(thrownWeaponAfterAttack(GearWeaponsLeft(0), RangedAttack, AttackRollAccepted) == GearWeaponsLeft(0)),
  }

  run throwingTheLastWeaponEndsTheMeleeAttackToo = all {
    assert(offeredAttackTypes(PrintedMeleeOrRanged, GearWeaponsLeft(1)) == Set(MeleeAttack, RangedAttack)),
    assert(
      offeredAttackTypes(
        PrintedMeleeOrRanged,
        thrownWeaponAfterAttack(GearWeaponsLeft(1), RangedAttack, AttackRollAccepted),
      ) == Set()
    ),
  }

  run aReturningWeaponAndAnUnthrownAttackNeverRunOut = all {
    assert(thrownWeaponAfterAttack(ThrownWeaponReturns, RangedAttack, AttackRollAccepted) == ThrownWeaponReturns),
    assert(thrownWeaponAfterAttack(NothingThrown, RangedAttack, AttackRollAccepted) == NothingThrown),
    assert(thrownWeaponReady(ThrownWeaponReturns)),
    assert(thrownWeaponReady(NothingThrown)),
  }
}
