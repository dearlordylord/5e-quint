// -*- mode: Bluespec; -*-
module statBlockTimedConditionOnHitTests {
  import statBlockTimedConditionOnHit.* from "./stat-block-timed-condition-on-hit"

  pure val INFERNAL_STING = { expiry: SourceNextTurnStart, preventsHitPointRegain: true }
  pure val COUATL_BITE = { expiry: SourceNextTurnEnd, preventsHitPointRegain: false }
  pure val VULTURE_GOUGE = { expiry: TargetNextTurnEnd, preventsHitPointRegain: false }
  pure val OTYUGH_BITE = { expiry: AfterBattle, preventsHitPointRegain: false }
  pure val WYVERN_STING = { expiry: SourceNextTurnStart, preventsHitPointRegain: false }

  pure def hitWith(rider: TimedConditionRider): TimedCondition =
    timedConditionAfterAttack(NoTimedCondition, rider, AttackHit, false)

  pure def afterBoundaries(held: TimedCondition, boundaries: List[TurnBoundary]): TimedCondition =
    boundaries.foldl(held, timedConditionAfterBoundary)

  run onlyAHitThatNothingBlocksGivesTheCondition = all {
    assert(targetHasTimedCondition(hitWith(COUATL_BITE))),
    assert(not(targetHasTimedCondition(
      timedConditionAfterAttack(NoTimedCondition, COUATL_BITE, AttackMissed, false)
    ))),
    assert(not(targetHasTimedCondition(
      timedConditionAfterAttack(NoTimedCondition, COUATL_BITE, AttackHit, true)
    ))),
  }

  run endsAtTheStartOfTheAttackersNextTurn = {
    val throughTheTargetsTurn =
      afterBoundaries(hitWith(INFERNAL_STING), [TurnEnd(Attacker), TurnStart(HitTarget), TurnEnd(HitTarget)])
    all {
      assert(targetHasTimedCondition(throughTheTargetsTurn)),
      assert(not(targetHasTimedCondition(
        timedConditionAfterBoundary(throughTheTargetsTurn, TurnStart(Attacker))
      ))),
    }
  }

  run endsAtTheEndOfTheAttackersNextTurnNotThisOne = {
    val throughTheNextStart =
      afterBoundaries(hitWith(COUATL_BITE), [TurnEnd(Attacker), TurnStart(HitTarget), TurnEnd(HitTarget), TurnStart(Attacker)])
    all {
      assert(targetHasTimedCondition(throughTheNextStart)),
      assert(not(targetHasTimedCondition(
        timedConditionAfterBoundary(throughTheNextStart, TurnEnd(Attacker))
      ))),
    }
  }

  run endsAtTheEndOfTheTargetsNextTurn = {
    val onTheTargetsNextTurn =
      afterBoundaries(hitWith(VULTURE_GOUGE), [TurnEnd(Attacker), TurnStart(HitTarget)])
    // An Opportunity Attack hits during the target's own turn.
    val afterAReactionOnItsTurn =
      afterBoundaries(hitWith(VULTURE_GOUGE), [TurnEnd(HitTarget), TurnStart(Attacker), TurnEnd(Attacker)])
    all {
      assert(targetHasTimedCondition(onTheTargetsNextTurn)),
      assert(not(targetHasTimedCondition(
        timedConditionAfterBoundary(onTheTargetsNextTurn, TurnEnd(HitTarget))
      ))),
      assert(targetHasTimedCondition(afterAReactionOnItsTurn)),
    }
  }

  run aLaterHitStartsTheTimeAgain = {
    val held = afterBoundaries(hitWith(COUATL_BITE), [TurnEnd(Attacker), TurnStart(Attacker)])
    val hitAgain = timedConditionAfterAttack(held, COUATL_BITE, AttackHit, false)
    all {
      assert(not(targetHasTimedCondition(timedConditionAfterBoundary(held, TurnEnd(Attacker))))),
      assert(targetHasTimedCondition(timedConditionAfterBoundary(hitAgain, TurnEnd(Attacker)))),
    }
  }

  run noTurnEndsAConditionSavedAgainstAfterTheBattle = {
    val round = [TurnEnd(Attacker), TurnStart(HitTarget), TurnEnd(HitTarget), TurnStart(Attacker)]
    val held = afterBoundaries(hitWith(OTYUGH_BITE), round.concat(round))
    all {
      assert(targetHasTimedCondition(held)),
      assert(targetHasTimedCondition(timedConditionAfterBoundary(held, TurnEnd(Attacker)))),
      // Another hit gives the same condition, not a second one.
      assert(timedConditionAfterAttack(hitWith(OTYUGH_BITE), OTYUGH_BITE, AttackHit, false)
        == hitWith(OTYUGH_BITE)),
    }
  }

  run eachOfTwoMonstersConditionsLastsItsOwnTime = {
    val neither = Set(FirstMonster, SecondMonster).mapBy(_ => NoTimedCondition)
    val both = neither
      .heldAfterHitBy(FirstMonster, INFERNAL_STING)
      .heldAfterHitBy(SecondMonster, WYVERN_STING)
    val firstEnded = both.heldAfterTurnStartOf(FirstMonster)
    all {
      assert(not(targetHasConditionFromEither(neither))),
      assert(targetHasConditionFromEither(both)),
      assert(not(targetCanRegainHitPointsUnderBoth(both))),
      // The second poison doesn't end with the first, and never stopped healing.
      assert(targetHasConditionFromEither(firstEnded)),
      assert(targetCanRegainHitPointsUnderBoth(firstEnded)),
      assert(not(targetHasConditionFromEither(firstEnded.heldAfterTurnStartOf(SecondMonster)))),
      // The first monster's next hit replaces its own condition, not the other's.
      assert(both.heldAfterHitBy(FirstMonster, COUATL_BITE).get(SecondMonster)
        == both.get(SecondMonster)),
    }
  }

  run noHitPointsReturnWhileThePoisonLasts = all {
    assert(not(targetCanRegainHitPoints(hitWith(INFERNAL_STING)))),
    assert(targetCanRegainHitPoints(
      timedConditionAfterBoundary(hitWith(INFERNAL_STING), TurnStart(Attacker))
    )),
    assert(targetCanRegainHitPoints(hitWith(COUATL_BITE))),
    assert(targetCanRegainHitPoints(NoTimedCondition)),
  }
}
