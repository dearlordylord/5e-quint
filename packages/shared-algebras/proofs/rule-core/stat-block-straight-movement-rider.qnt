// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER

// RAW anchors:
// - animals.md, Elk, Ram: "If the target is a Large or smaller creature and
//   the elk moved 20+ feet straight toward it immediately before the hit, the
//   target takes an extra 3 (1d6) Bludgeoning damage and has the Prone
//   condition."
// - animals.md, Allosaurus, Claws: "the target has the Prone condition, and
//   the allosaurus can make one Bite attack against it."
// - playing-the-game.md, Critical Hits: roll the attack's damage dice twice.
// - ASSUMPTIONS.md A110: the table judges the straight move.
// - ASSUMPTIONS.md A145: the granted attack costs no action, on the attacker's
//   own turn only.
module statBlockStraightMovementRider {
  /// How far the table says the attacker moved straight toward the target
  /// immediately before the attack.
  type StraightMove =
    | NoStraightMove
    | MovedStraightTowardTarget(int)

  type AttackOutcome = AttackMissed | AttackHit | AttackCriticallyHit

  type AttackOccasion =
    | OnOwnTurn
    | OnOwnTurnWithOneAttackAtMost
    | AsReaction

  /// Sizes are ranks: Tiny is 0 and Gargantuan 5.
  type StraightMovementRider = {
    minimumFeet: int,
    maxTargetSize: int,
    extraDamageDice: int,
    grantsAttack: bool,
  }

  type RiderResult = {
    extraDamageDice: int,
    prone: bool,
    attackGranted: bool,
  }

  /// The one creature a granted attack can be made against.
  type GrantedAttack =
    | NoGrantedAttack
    | GrantedAttackAgainst(int)

  /// What the attacker can still attack with this turn.
  type AttacksLeft = {
    grantedAttack: GrantedAttack,
    actions: int,
  }

  pure def movedFarEnough(move: StraightMove, minimumFeet: int): bool =
    match move {
      | NoStraightMove => false
      | MovedStraightTowardTarget(feet) => feet >= minimumFeet
    }

  pure def riderApplies(
    rider: StraightMovementRider,
    move: StraightMove,
    targetSize: int,
  ): bool =
    targetSize <= rider.maxTargetSize and movedFarEnough(move, rider.minimumFeet)

  pure def occasionAllowsGrantedAttack(occasion: AttackOccasion): bool =
    match occasion {
      | OnOwnTurn => true
      | OnOwnTurnWithOneAttackAtMost => false
      | AsReaction => false
    }

  /// Immunity to Prone keeps the condition away, not the damage or the attack.
  pure def riderResult(
    rider: StraightMovementRider,
    move: StraightMove,
    targetSize: int,
    targetImmuneToProne: bool,
    outcome: AttackOutcome,
    occasion: AttackOccasion,
  ): RiderResult =
    if (riderApplies(rider, move, targetSize)) {
      match outcome {
        | AttackMissed => { extraDamageDice: 0, prone: false, attackGranted: false }
        | AttackHit => {
            extraDamageDice: rider.extraDamageDice,
            prone: not(targetImmuneToProne),
            attackGranted: rider.grantsAttack and occasionAllowsGrantedAttack(occasion),
          }
        | AttackCriticallyHit => {
            extraDamageDice: rider.extraDamageDice * 2,
            prone: not(targetImmuneToProne),
            attackGranted: rider.grantsAttack and occasionAllowsGrantedAttack(occasion),
          }
      }
    } else {
      { extraDamageDice: 0, prone: false, attackGranted: false }
    }

  pure def attackIsGranted(left: AttacksLeft, target: int): bool =
    match left.grantedAttack {
      | NoGrantedAttack => false
      | GrantedAttackAgainst(grantedTarget) => grantedTarget == target
    }

  pure def canAttack(left: AttacksLeft, target: int): bool =
    attackIsGranted(left, target) or left.actions > 0

  /// The granted attack goes first against its target, and costs no action.
  pure def attacksLeftAfter(left: AttacksLeft, target: int): AttacksLeft =
    if (attackIsGranted(left, target)) {
      { grantedAttack: NoGrantedAttack, actions: left.actions }
    } else if (left.actions > 0) {
      { grantedAttack: left.grantedAttack, actions: left.actions - 1 }
    } else {
      left
    }
}
