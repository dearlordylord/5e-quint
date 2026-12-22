// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.STRAIGHT_MOVEMENT_RIDER

// RAW anchors:
// - animals.md, Elk, Ram: "If the target is a Large or smaller creature and
//   the elk moved 20+ feet straight toward it immediately before the hit, the
//   target takes an extra 3 (1d6) Bludgeoning damage and has the Prone
//   condition."
// - playing-the-game.md, Critical Hits: roll the attack's damage dice twice.
// - ASSUMPTIONS.md A110: the table judges the straight move.
module statBlockStraightMovementRider {
  /// How far the table says the attacker moved straight toward the target
  /// immediately before the attack.
  type StraightMove =
    | NoStraightMove
    | MovedStraightTowardTarget(int)

  type AttackOutcome = AttackMissed | AttackHit | AttackCriticallyHit

  /// Sizes are ranks: Tiny is 0 and Gargantuan 5.
  type StraightMovementRider = {
    minimumFeet: int,
    maxTargetSize: int,
    extraDamageDice: int,
  }

  type RiderResult = {
    extraDamageDice: int,
    prone: bool,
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

  /// Immunity to Prone keeps the condition away, not the damage.
  pure def riderResult(
    rider: StraightMovementRider,
    move: StraightMove,
    targetSize: int,
    targetImmuneToProne: bool,
    outcome: AttackOutcome,
  ): RiderResult =
    if (riderApplies(rider, move, targetSize)) {
      match outcome {
        | AttackMissed => { extraDamageDice: 0, prone: false }
        | AttackHit => {
            extraDamageDice: rider.extraDamageDice,
            prone: not(targetImmuneToProne),
          }
        | AttackCriticallyHit => {
            extraDamageDice: rider.extraDamageDice * 2,
            prone: not(targetImmuneToProne),
          }
      }
    } else {
      { extraDamageDice: 0, prone: false }
    }
}
