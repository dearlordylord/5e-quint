// -*- mode: Bluespec; -*-
module statBlockConditionUntilEndTurnSaveOnHitTests {
  import statBlockConditionUntilEndTurnSaveOnHit.* from "./stat-block-condition-until-end-turn-save-on-hit"

  pure val UNAFFECTED: BiteConsequences = {
    isPoisoned: false,
    canRegainHitPoints: true,
    takesTurnStartDamage: false,
    repeatsSaveAtTurnEnd: false,
  }

  run onlyAFailedSavePoisons = all {
    assert(effectAfterBite(NoBiteEffect, false, false) == NoBiteEffect),
    assert(effectAfterBite(NoBiteEffect, true, false) == PoisonedByBite),
    assert(effectAfterBite(NoBiteEffect, true, true) == NoBiteEffect),
  }

  run thePoisonDamagesAndKeepsHitPointsFromReturning = all {
    assert(biteConsequences(NoBiteEffect, false) == UNAFFECTED),
    assert(biteConsequences(PoisonedByBite, false) == {
      isPoisoned: true,
      canRegainHitPoints: false,
      takesTurnStartDamage: true,
      repeatsSaveAtTurnEnd: true,
    }),
  }

  run aSuccessOrTheMinuteEndsAllOfIt = all {
    assert(effectAfterEvent(PoisonedByBite, RepeatedSaveFailed) == PoisonedByBite),
    assert(effectAfterEvent(PoisonedByBite, RepeatedSaveSucceeded) == NoBiteEffect),
    assert(effectAfterEvent(PoisonedByBite, OneMinuteHasPassed) == NoBiteEffect),
    assert(effectAfterEvent(NoBiteEffect, RepeatedSaveFailed) == NoBiteEffect),
  }

  run anotherBiteNeitherFreesNorDoubles = all {
    assert(effectAfterBite(PoisonedByBite, false, false) == PoisonedByBite),
    assert(effectAfterBite(PoisonedByBite, true, false) == PoisonedByBite),
  }

  run endingPoisonedEndsTheRest =
    assert(biteConsequences(effectAfterEvent(PoisonedByBite, PoisonedEnded), false) == UNAFFECTED)

  run aLaterImmunityHoldsThePoisonOff =
    assert(biteConsequences(PoisonedByBite, true) == { ...UNAFFECTED, repeatsSaveAtTurnEnd: true })
}
