// -*- mode: Bluespec; -*-
module statBlockStraightMovementRiderTests {
  import statBlockStraightMovementRider.* from "./stat-block-straight-movement-rider"

  pure val LARGE = 3
  pure val HUGE = 4
  pure val ELK_RAM = { minimumFeet: 20, maxTargetSize: LARGE, extraDamageDice: 1, grantsAttack: false }
  pure val ALLOSAURUS_CLAWS = { minimumFeet: 30, maxTargetSize: LARGE, extraDamageDice: 0, grantsAttack: true }
  pure val NOTHING_EXTRA = { extraDamageDice: 0, prone: false, attackGranted: false }

  run aHitAfterTheMoveDealsExtraDamageAndProne = all {
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, false, AttackHit, OnOwnTurn)
        == { extraDamageDice: 1, prone: true, attackGranted: false }
    ),
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(40), LARGE, false, AttackCriticallyHit, OnOwnTurn)
        == { extraDamageDice: 2, prone: true, attackGranted: false }
    ),
  }

  run aShortOrMissingMoveAddsNothing = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(19), LARGE, false, AttackHit, OnOwnTurn) == NOTHING_EXTRA),
    assert(riderResult(ELK_RAM, NoStraightMove, LARGE, false, AttackHit, OnOwnTurn) == NOTHING_EXTRA),
  }

  run aTargetOverTheSizeLimitIsHitNormally = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(20), HUGE, false, AttackHit, OnOwnTurn) == NOTHING_EXTRA),
  }

  run aMissAddsNothing = all {
    assert(riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, false, AttackMissed, OnOwnTurn) == NOTHING_EXTRA),
  }

  run proneImmunityKeepsOnlyTheConditionAway = all {
    assert(
      riderResult(ELK_RAM, MovedStraightTowardTarget(20), LARGE, true, AttackHit, OnOwnTurn)
        == { extraDamageDice: 1, prone: false, attackGranted: false }
    ),
  }

  run onlyAnAttackOnTheAttackersOwnTurnGrantsAnother = all {
    assert(
      riderResult(ALLOSAURUS_CLAWS, MovedStraightTowardTarget(30), LARGE, false, AttackHit, OnOwnTurn)
        == { extraDamageDice: 0, prone: true, attackGranted: true }
    ),
    assert(
      riderResult(ALLOSAURUS_CLAWS, MovedStraightTowardTarget(30), LARGE, true, AttackCriticallyHit, OnOwnTurn)
        == { extraDamageDice: 0, prone: false, attackGranted: true }
    ),
    assert(
      riderResult(ALLOSAURUS_CLAWS, MovedStraightTowardTarget(30), LARGE, false, AttackHit, AsReaction)
        == { extraDamageDice: 0, prone: true, attackGranted: false }
    ),
    assert(
      riderResult(
        ALLOSAURUS_CLAWS, MovedStraightTowardTarget(30), LARGE, false, AttackHit, OnOwnTurnWithOneAttackAtMost
      ) == { extraDamageDice: 0, prone: true, attackGranted: false }
    ),
    assert(
      riderResult(ALLOSAURUS_CLAWS, MovedStraightTowardTarget(29), LARGE, false, AttackHit, OnOwnTurn)
        == NOTHING_EXTRA
    ),
    assert(
      riderResult(ALLOSAURUS_CLAWS, MovedStraightTowardTarget(30), LARGE, false, AttackMissed, OnOwnTurn)
        == NOTHING_EXTRA
    ),
  }

  run theGrantedAttackIsMadeOnceAgainstItsTarget = {
    val left = { grantedAttack: GrantedAttackAgainst(1), actions: 0 }
    all {
      assert(canAttack(left, 1)),
      assert(not(canAttack(left, 2))),
      assert(attacksLeftAfter(left, 2) == left),
      assert(not(canAttack(attacksLeftAfter(left, 1), 1))),
    }
  }

  run theGrantedAttackCostsNoAction = {
    val left = { grantedAttack: GrantedAttackAgainst(1), actions: 1 }
    all {
      assert(attacksLeftAfter(left, 1) == { grantedAttack: NoGrantedAttack, actions: 1 }),
      assert(attacksLeftAfter(left, 2) == { grantedAttack: GrantedAttackAgainst(1), actions: 0 }),
    }
  }
}
