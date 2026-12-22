// -*- mode: Bluespec; -*-
module statBlockStraightMovementRiderTests {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"

  pure val LARGE = 3
  pure val HUGE = 4
  pure val ELK_RAM = { minimumFeet: 20, maxTargetSize: LARGE, extraDamageDice: 1 }
  pure val NOTHING_EXTRA = { extraDamageDice: 0, prone: false }

  run aHitAfterTheMoveDealsExtraDamageAndProne = all {
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, false, AttackHit)
        == { extraDamageDice: 1, prone: true }
    ),
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(40), LARGE, false, AttackCriticallyHit)
        == { extraDamageDice: 2, prone: true }
    ),
  }

  run aShortOrMissingMoveAddsNothing = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(19), LARGE, false, AttackHit) == NOTHING_EXTRA),
    assert(riderResult(ELK_RAM, NoStraightMove, LARGE, false, AttackHit) == NOTHING_EXTRA),
  }

  run aTargetOverTheSizeLimitIsHitNormally = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(20), HUGE, false, AttackHit) == NOTHING_EXTRA),
  }

  run aMissAddsNothing = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, false, AttackMissed) == NOTHING_EXTRA),
  }

  run proneImmunityKeepsOnlyTheConditionAway = all {
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, true, AttackHit)
        == { extraDamageDice: 1, prone: false }
    ),
  }
}
