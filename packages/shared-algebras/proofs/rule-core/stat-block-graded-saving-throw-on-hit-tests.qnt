// -*- mode: Bluespec; -*-
module statBlockGradedSavingThrowOnHitTests {
  import statBlockGradedSavingThrowOnHit.* from "./stat-block-graded-saving-throw-on-hit"

  pure val HEALTHY = { untilTurnEnds: false, forOneMinute: NoLastingPoison }
  pure val NO_IMMUNITY = { toPoisoned: false, toUnconscious: false }

  pure def bitten(poison: BitePoison, outcome: SaveOutcome): BitePoison =
    poisonAfterSave(poison, outcome, NO_IMMUNITY)

  run onlyAFailureByFiveOrMoreKnocksOut = all {
    assert(bitten(HEALTHY, Succeeded) == HEALTHY),
    assert(isPoisoned(bitten(HEALTHY, FailedByLessThanFive))),
    assert(not(isUnconscious(bitten(HEALTHY, FailedByLessThanFive)))),
    assert(bitten(HEALTHY, FailedWithoutRoll) == bitten(HEALTHY, FailedByLessThanFive)),
    assert(isPoisoned(bitten(HEALTHY, FailedByFiveOrMore))),
    assert(isUnconscious(bitten(HEALTHY, FailedByFiveOrMore))),
  }

  run damageWakesATargetThatStaysPoisoned = {
    val asleep = bitten(HEALTHY, FailedByFiveOrMore)
    val woken = poisonAfterDamage(asleep, 1)
    all {
      assert(poisonAfterDamage(asleep, 0) == asleep),
      assert(isPoisoned(woken)),
      assert(not(isUnconscious(woken))),
      assert(poisonAfterDamage(HEALTHY, 1) == HEALTHY),
    }
  }

  run eachFailureLastsItsOwnTime = {
    val lesser = bitten(HEALTHY, FailedByLessThanFive)
    val greater = bitten(HEALTHY, FailedByFiveOrMore)
    all {
      assert(not(isPoisoned(poisonAfterAttackersNextTurn(lesser)))),
      assert(isUnconscious(poisonAfterAttackersNextTurn(greater))),
      assert(not(isPoisoned(poisonAfterOneMinute(greater)))),
      assert(not(isUnconscious(poisonAfterOneMinute(greater)))),
    }
  }

  run aLesserFailureDoesNotShortenAGreaterOne = {
    // The second Bite's damage wakes the target before its saving throw.
    val woken = poisonAfterDamage(bitten(HEALTHY, FailedByFiveOrMore), 1)
    val both = bitten(woken, FailedByLessThanFive)
    all {
      assert(not(isUnconscious(both))),
      assert(isPoisoned(poisonAfterAttackersNextTurn(both))),
      // The failure itself wakes nobody.
      assert(isUnconscious(bitten(bitten(HEALTHY, FailedByFiveOrMore), FailedByLessThanFive))),
    }
  }

  run anotherGreaterFailureKnocksOutAgain = {
    val woken = poisonAfterDamage(bitten(HEALTHY, FailedByFiveOrMore), 1)
    assert(isUnconscious(bitten(woken, FailedByFiveOrMore)))
  }

  run immunityKeepsWhatItNames = {
    val immuneToPoisoned = { toPoisoned: true, toUnconscious: false }
    val immuneToUnconscious = { toPoisoned: false, toUnconscious: true }
    all {
      assert(poisonAfterSave(HEALTHY, FailedByFiveOrMore, immuneToPoisoned) == HEALTHY),
      assert(isPoisoned(poisonAfterSave(HEALTHY, FailedByFiveOrMore, immuneToUnconscious))),
      assert(not(isUnconscious(poisonAfterSave(HEALTHY, FailedByFiveOrMore, immuneToUnconscious)))),
    }
  }

  run onlyTwoFailuresPetrify = {
    val restrained = petrificationAfterFirstSave(true, false)
    all {
      assert(petrificationAfterFirstSave(false, false) == NotAffected),
      assert(restrained == RestrainedUntilRepeatedSave),
      assert(petrificationAfterTargetsNextTurn(restrained, false, false) == NotAffected),
      assert(petrificationAfterTargetsNextTurn(restrained, true, false) == PetrifiedForADay),
    }
  }

  run aTargetNoLongerRestrainedRepeatsNoSave =
    assert(petrificationAfterTargetsNextTurn(NotAffected, true, false) == NotAffected)

  run petrifiedHasNoFurtherSave =
    assert(petrificationAfterTargetsNextTurn(PetrifiedForADay, false, false) == PetrifiedForADay)

  run whatIsKeptFromTheTargetDoesNotAffectIt = {
    val restrained = petrificationAfterFirstSave(true, false)
    all {
      assert(petrificationAfterFirstSave(true, true) == NotAffected),
      assert(petrificationAfterTargetsNextTurn(restrained, true, true) == NotAffected),
    }
  }
}
