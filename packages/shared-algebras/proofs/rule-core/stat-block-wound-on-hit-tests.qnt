// -*- mode: Bluespec; -*-
module statBlockWoundOnHitTests {
  import statBlockWoundOnHit.* from "./stat-block-wound-on-hit"

  pure val DC = 12
  pure val HEALTHY: HitPointState = { hitPoints: 20, temporaryHitPoints: 6 }

  run onlyAFailedSaveWounds = all {
    assert(statusAfterHit(Unwounded, false) == Unwounded),
    assert(statusAfterHit(Unwounded, true) == Wounded),
  }

  run aWoundedTargetMakesNoSave = all {
    assert(hitCallsForSave(Unwounded)),
    assert(not(hitCallsForSave(Wounded))),
    assert(statusAfterHit(Wounded, true) == Wounded),
    assert(statusAfterHit(Wounded, false) == Wounded),
  }

  run theLossPassesTemporaryHitPointsBy = all {
    assert(hitPointsAfterTurnStart(Unwounded, HEALTHY, 5) == HEALTHY),
    assert(hitPointsAfterTurnStart(Wounded, HEALTHY, 5) == { hitPoints: 15, temporaryHitPoints: 6 }),
  }

  run theLossStopsAtZero = all {
    assert(hitPointsAfterTurnStart(Wounded, { hitPoints: 5, temporaryHitPoints: 0 }, 5).hitPoints == 0),
    assert(hitPointsAfterTurnStart(Wounded, { hitPoints: 4, temporaryHitPoints: 0 }, 10).hitPoints == 0),
    assert(not(losesHitPointsAtTurnStart(Wounded, { hitPoints: 0, temporaryHitPoints: 0 }))),
  }

  run theMinuteCloses =
    assert(statusAfterEvent(Wounded, OneMinuteHasPassed, DC) == Unwounded)

  run onlyASpellsHealingCloses = all {
    assert(statusAfterEvent(Wounded, HitPointsRegained({ hitPoints: 1, fromSpell: true }), DC) == Unwounded),
    assert(statusAfterEvent(Wounded, HitPointsRegained({ hitPoints: 0, fromSpell: true }), DC) == Wounded),
    assert(statusAfterEvent(Wounded, HitPointsRegained({ hitPoints: 9, fromSpell: false }), DC) == Wounded),
  }

  run aSuccessfulCheckNearbyStanches = all {
    assert(statusAfterEvent(Wounded, Stanching({ stancher: WoundedCreature, checkTotal: 12 }), DC) == Unwounded),
    assert(statusAfterEvent(Wounded, Stanching({ stancher: WoundedCreature, checkTotal: 11 }), DC) == Wounded),
    assert(statusAfterEvent(Wounded, Stanching({ stancher: AnotherCreature({ within5Feet: true }), checkTotal: 12 }), DC) == Unwounded),
    assert(statusAfterEvent(Wounded, Stanching({ stancher: AnotherCreature({ within5Feet: false }), checkTotal: 20 }), DC) == Wounded),
  }
}
