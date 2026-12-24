// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.FORCED_MOVEMENT_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Satyr, Hooves: "If the target is a Medium or smaller
//   creature, the satyr pushes the target up to 10 feet straight away from
//   itself." Merrow, Harpoon: "the merrow pulls the target up to 15 feet
//   straight toward itself." Shambling Mound, Charged Tendril: "pulls the
//   target 5 feet straight toward itself."
// - monsters-A-Z.md, Fire Giant, Hammer Throw: "is pushed up to 15 feet
//   straight away from the giant and has Disadvantage on the next attack roll
//   it makes before the end of its next turn."
// - ASSUMPTIONS.md A115: the table says where the target ends up.
module statBlockForcedMovementOnHit {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"

  type MovementDirection = AwayFromAttacker | TowardAttacker

  type MovementDistance = UpToFeet(int) | ExactlyFeet(int)

  /// Sizes are ranks: Tiny is 0 and Gargantuan 5.
  type TargetSizeLimit = AnySize | SizeAtMost(int)

  type ForcedMovementRider = {
    direction: MovementDirection,
    distance: MovementDistance,
    sizeLimit: TargetSizeLimit,
    disadvantageOnNextAttackRoll: bool,
  }

  /// Where the table says the target ends up.
  type StatedMovement =
    | NoMovementStated
    | TargetPushed(int)
    | TargetPulled(int)
    | TargetBlocked(int)

  type TargetMovement =
    | TargetStays
    | TargetMovedAway(int)
    | TargetMovedToward(int)
    | StatementRefused

  type ForcedMovementResult = {
    movement: TargetMovement,
    disadvantageOnNextAttackRoll: bool,
  }

  pure def riderMovesSize(limit: TargetSizeLimit, targetSize: int): bool =
    match limit {
      | AnySize => true
      | SizeAtMost(maximum) => targetSize <= maximum
    }

  pure def canMoveThatFar(distance: MovementDistance, feet: int): bool =
    match distance {
      | UpToFeet(maximum) => feet <= maximum
      | ExactlyFeet(printed) => feet == printed
    }

  /// Something can stop the target anywhere along the way.
  pure def canBeStoppedAt(distance: MovementDistance, feet: int): bool =
    match distance {
      | UpToFeet(maximum) => feet <= maximum
      | ExactlyFeet(printed) => feet <= printed
    }

  pure def pushedMovement(rider: ForcedMovementRider, feet: int): TargetMovement =
    match rider.direction {
      | AwayFromAttacker =>
          if (canMoveThatFar(rider.distance, feet)) TargetMovedAway(feet) else StatementRefused
      | TowardAttacker => StatementRefused
    }

  pure def pulledMovement(rider: ForcedMovementRider, feet: int): TargetMovement =
    match rider.direction {
      | AwayFromAttacker => StatementRefused
      | TowardAttacker =>
          if (canMoveThatFar(rider.distance, feet)) TargetMovedToward(feet) else StatementRefused
    }

  pure def statedTargetMovement(
    rider: ForcedMovementRider,
    stated: StatedMovement,
  ): TargetMovement =
    match stated {
      | NoMovementStated => TargetStays
      | TargetPushed(feet) => pushedMovement(rider, feet)
      | TargetPulled(feet) => pulledMovement(rider, feet)
      | TargetBlocked(feet) =>
          if (canBeStoppedAt(rider.distance, feet)) TargetStays else StatementRefused
    }

  /// The Disadvantage doesn't depend on whether the target moves.
  pure def forcedMovementOnHit(
    rider: ForcedMovementRider,
    targetSize: int,
    stated: StatedMovement,
  ): ForcedMovementResult = {
    movement:
      if (riderMovesSize(rider.sizeLimit, targetSize)) statedTargetMovement(rider, stated)
      else TargetStays,
    disadvantageOnNextAttackRoll: rider.disadvantageOnNextAttackRoll,
  }

  pure def forcedMovementAfterAttack(
    rider: ForcedMovementRider,
    targetSize: int,
    stated: StatedMovement,
    outcome: AttackOutcome,
  ): ForcedMovementResult =
    match outcome {
      | AttackMissed => { movement: TargetStays, disadvantageOnNextAttackRoll: false }
      | AttackHit => forcedMovementOnHit(rider, targetSize, stated)
      | AttackCriticallyHit => forcedMovementOnHit(rider, targetSize, stated)
    }
}
