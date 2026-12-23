// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.MELEE_OR_RANGED_ATTACK

// RAW anchors:
// - monsters.md, Attack Notation: a Stat Block attack is a melee or a ranged
//   attack, with a reach or a range; "Melee or Ranged" prints both.
// - monsters.md, Gear: the Stat Block lists the equipment the monster has.
// - equipment.md, Thrown: throwing the weapon makes a ranged attack.
// - ASSUMPTIONS.md A109: a throw uses up one weapon from the Gear entry.
module statBlockMeleeOrRangedAttack {
  type PrintedAttackType =
    | PrintedMelee
    | PrintedRanged
    | PrintedMeleeOrRanged

  type AttackType = MeleeAttack | RangedAttack

  /// What the attack throws when it is made at range.
  type ThrownWeapon =
    | NothingThrown
    | ThrownWeaponReturns
    | GearWeaponsLeft(int)

  type AttackRollOutcome = AttackRollAccepted | AttackPreventedBeforeRoll

  pure def printedAttackTypes(printed: PrintedAttackType): Set[AttackType] =
    match printed {
      | PrintedMelee => Set(MeleeAttack)
      | PrintedRanged => Set(RangedAttack)
      | PrintedMeleeOrRanged => Set(MeleeAttack, RangedAttack)
    }

  /// The monster needs the weapon in hand whichever way it attacks.
  pure def thrownWeaponReady(weapon: ThrownWeapon): bool =
    match weapon {
      | NothingThrown => true
      | ThrownWeaponReturns => true
      | GearWeaponsLeft(left) => left > 0
    }

  pure def offeredAttackTypes(
    printed: PrintedAttackType,
    weapon: ThrownWeapon,
  ): Set[AttackType] =
    if (thrownWeaponReady(weapon)) printedAttackTypes(printed) else Set()

  /// Only an accepted ranged attack, hit or miss, sends a Gear weapon away.
  pure def thrownWeaponAfterAttack(
    weapon: ThrownWeapon,
    attackType: AttackType,
    outcome: AttackRollOutcome,
  ): ThrownWeapon =
    match weapon {
      | NothingThrown => weapon
      | ThrownWeaponReturns => weapon
      | GearWeaponsLeft(left) =>
          if (outcome == AttackRollAccepted and attackType == RangedAttack and left > 0) {
            GearWeaponsLeft(left - 1)
          } else {
            weapon
          }
    }
}
