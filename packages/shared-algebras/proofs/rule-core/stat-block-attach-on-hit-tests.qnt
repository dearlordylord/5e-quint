// -*- mode: Bluespec; -*-
module statBlockAttachOnHitTests {
  import statBlockAttachOnHit.* from "./stat-block-attach-on-hit"

  pure val HIT: Hit = { fits: true, coversFittingTarget: false, hadAdvantage: true }
  pure val CRUSH: Hit = { ...HIT, coversFittingTarget: true }
  pure val UNCOVERING: Attachment = Attached({ covering: false })
  pure val COVERING: Attachment = Attached({ covering: true })
  pure val BREATHLESS: Host =
    { exhaustion: 2, fromSuffocating: 0, covers: 1, immune: false, deathWarded: false }

  run aHitAttachesToACreatureThatFits = all {
    assert(attachmentAfterHit(Unattached, HIT) == UNCOVERING),
    assert(attachmentAfterHit(Unattached, { ...HIT, fits: false }) == Unattached),
  }

  run onlyAHitWithAdvantageCovers = all {
    assert(attachmentAfterHit(Unattached, CRUSH) == COVERING),
    assert(attachmentAfterHit(Unattached, { ...CRUSH, hadAdvantage: false }) == UNCOVERING),
    assert(attachmentAfterHit(UNCOVERING, CRUSH) == COVERING),
    assert(attachmentAfterHit(COVERING, { ...CRUSH, hadAdvantage: false }) == COVERING),
  }

  run eachMonsterHasItsOwnLimit = all {
    assert(not(canMakeAttack(CannotRepeatThisAttack, { isAttachingAttack: true, isAgainstTarget: true }))),
    assert(canMakeAttack(CannotRepeatThisAttack, { isAttachingAttack: false, isAgainstTarget: false })),
    assert(canMakeAttack(RepeatsThisAttackOnlyAgainstTarget, { isAttachingAttack: true, isAgainstTarget: true })),
    assert(not(canMakeAttack(RepeatsThisAttackOnlyAgainstTarget, { isAttachingAttack: true, isAgainstTarget: false }))),
    assert(canMakeAttack(RepeatsThisAttackOnlyAgainstTarget, { isAttachingAttack: false, isAgainstTarget: false })),
    assert(canMakeAttack(AttacksOnlyTarget, { isAttachingAttack: false, isAgainstTarget: true })),
    assert(not(canMakeAttack(AttacksOnlyTarget, { isAttachingAttack: false, isAgainstTarget: false }))),
  }

  run sharedDamageIsHalvedRoundedDown = all {
    assert(sharedDamage(9) == 4),
    assert(sharedDamage(1) == 0),
  }

  run eachWayOffHasItsOwnCondition = all {
    assert(attachmentAfterAttempt(COVERING, OwnMovement({ remainingFeetOnceOff: 5 })) == Unattached),
    assert(attachmentAfterAttempt(COVERING, OwnMovement({ remainingFeetOnceOff: 0 })) == COVERING),
    assert(detaches(TargetsAction({ checkSucceeds: true }))),
    assert(not(detaches(TargetsAction({ checkSucceeds: false })))),
    assert(detaches(OthersAction({ allowed: true, within5Feet: true, checkSucceeds: true }))),
    assert(not(detaches(OthersAction({ allowed: false, within5Feet: true, checkSucceeds: true })))),
    assert(not(detaches(OthersAction({ allowed: true, within5Feet: false, checkSucceeds: true })))),
    assert(detaches(TableMovesThemApart)),
  }

  run suffocatingGivesOneLevelATurn = all {
    assert(hostAfterItsTurn(BREATHLESS) == { ...BREATHLESS, exhaustion: 3, fromSuffocating: 1 }),
    assert(hostAfterItsTurn({ ...BREATHLESS, covers: 2 }).exhaustion == 3),
    assert(hostAfterItsTurn({ ...BREATHLESS, covers: 0 }).exhaustion == 2),
    assert(hostAfterItsTurn({ ...BREATHLESS, immune: true }).exhaustion == 2),
    assert(hostIsDead(hostAfterItsTurn({ ...BREATHLESS, exhaustion: 5 }))),
  }

  run deathWardNegatesTheLastLevelOnce = {
    pure val warded: Host = { ...BREATHLESS, exhaustion: 5, deathWarded: true }
    all {
      assert(hostAfterItsTurn(warded) == { ...warded, deathWarded: false }),
      assert(hostIsDead(hostAfterItsTurn(hostAfterItsTurn(warded)))),
      assert(hostAfterItsTurn({ ...warded, exhaustion: 4 }).deathWarded),
    }
  }

  run breathingAgainTakesOnlyTheseLevels = all {
    assert(hostAfterUncovering(hostAfterItsTurn(BREATHLESS)) == { ...BREATHLESS, covers: 0 }),
    assert(hostAfterUncovering({ ...BREATHLESS, exhaustion: 4, fromSuffocating: 2, covers: 2 }).exhaustion == 4),
  }
}
