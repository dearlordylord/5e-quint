// -*- mode: Bluespec; -*-
module statBlockForcedMovementOnHitTests {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"
  import statBlockForcedMovementOnHit.* from "./stat-block-forced-movement-on-hit"

  pure val MEDIUM = 2
  pure val LARGE = 3
  pure val GARGANTUAN = 5
  pure val SATYR_HOOVES = {
    direction: AwayFromAttacker,
    distance: UpToFeet(10),
    sizeLimit: SizeAtMost(MEDIUM),
    disadvantageOnNextAttackRoll: false,
  }
  pure val HAMMER_THROW = {
    direction: AwayFromAttacker,
    distance: UpToFeet(15),
    sizeLimit: AnySize,
    disadvantageOnNextAttackRoll: true,
  }
  pure val CHARGED_TENDRIL = {
    direction: TowardAttacker,
    distance: ExactlyFeet(5),
    sizeLimit: SizeAtMost(MEDIUM),
    disadvantageOnNextAttackRoll: false,
  }

  pure def movementOnHit(
    rider: ForcedMovementRider,
    stated: StatedMovement,
  ): TargetMovement =
    forcedMovementAfterAttack(rider, MEDIUM, stated, AttackHit).movement

  run aPushGoesAsFarAsTheTableSaysUpToItsDistance = all {
    assert(movementOnHit(SATYR_HOOVES, TargetPushed(10)) == TargetMovedAway(10)),
    assert(movementOnHit(SATYR_HOOVES, TargetPushed(5)) == TargetMovedAway(5)),
    assert(movementOnHit(SATYR_HOOVES, TargetPushed(15)) == StatementRefused),
  }

  run anExactPullGoesItsWholeDistanceOrIsBlocked = all {
    assert(movementOnHit(CHARGED_TENDRIL, TargetPulled(5)) == TargetMovedToward(5)),
    assert(movementOnHit(CHARGED_TENDRIL, TargetPulled(0)) == StatementRefused),
    assert(movementOnHit(CHARGED_TENDRIL, TargetBlocked(0)) == TargetStays),
    assert(movementOnHit(CHARGED_TENDRIL, TargetBlocked(10)) == StatementRefused),
  }

  run aPushIsNoPull = all {
    assert(movementOnHit(SATYR_HOOVES, TargetPulled(5)) == StatementRefused),
    assert(movementOnHit(CHARGED_TENDRIL, TargetPushed(5)) == StatementRefused),
  }

  run withNothingStatedTheTargetStays = all {
    assert(movementOnHit(SATYR_HOOVES, NoMovementStated) == TargetStays),
    assert(movementOnHit(SATYR_HOOVES, TargetBlocked(10)) == TargetStays),
  }

  run aTargetOverTheSizeLimitStays = all {
    assert(
      forcedMovementAfterAttack(SATYR_HOOVES, LARGE, TargetPushed(10), AttackHit).movement
        == TargetStays
    ),
    assert(
      forcedMovementAfterAttack(HAMMER_THROW, GARGANTUAN, TargetPushed(15), AttackHit).movement
        == TargetMovedAway(15)
    ),
  }

  run disadvantageComesWithTheHitWhereverTheTargetEnds = all {
    assert(
      forcedMovementAfterAttack(HAMMER_THROW, MEDIUM, NoMovementStated, AttackHit)
        == { movement: TargetStays, disadvantageOnNextAttackRoll: true }
    ),
    assert(
      forcedMovementAfterAttack(HAMMER_THROW, MEDIUM, TargetPushed(15), AttackCriticallyHit)
        == { movement: TargetMovedAway(15), disadvantageOnNextAttackRoll: true }
    ),
  }

  run aMissDoesNothing = all {
    assert(
      forcedMovementAfterAttack(HAMMER_THROW, MEDIUM, TargetPushed(15), AttackMissed)
        == { movement: TargetStays, disadvantageOnNextAttackRoll: false }
    ),
  }
}
