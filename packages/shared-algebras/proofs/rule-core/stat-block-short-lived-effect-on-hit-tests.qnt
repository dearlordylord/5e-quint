// -*- mode: Bluespec; -*-
module statBlockShortLivedEffectOnHitTests {
  import statBlockShortLivedEffectOnHit.* from "./stat-block-short-lived-effect-on-hit"

  pure def hitWith(effect: ShortLivedEffect): HeldEffect =
    effectAfterAttack(effect, AttackHit, CreatureTarget)

  pure def afterBoundaries(held: HeldEffect, boundaries: List[TurnBoundary]): HeldEffect =
    boundaries.foldl(held, effectAfterBoundary)

  run aMissGivesNothing = all {
    assert(effectAfterAttack(AdvantageAgainstTarget, AttackMissed, CreatureTarget) == NothingHeld),
    assert(effectAfterAttack(AdvantageForAttacker, AttackMissed, ObjectTarget) == NothingHeld),
  }

  run anObjectHitOnlyHelpsTheAttacker = all {
    assert(effectAfterAttack(AdvantageForAttacker, AttackHit, ObjectTarget)
      == hitWith(AdvantageForAttacker)),
    assert(effectAfterAttack(AdvantageAgainstTarget, AttackHit, ObjectTarget) == NothingHeld),
    assert(effectAfterAttack(ReactionsPrevented, AttackHit, ObjectTarget) == NothingHeld),
    assert(effectAfterAttack(SpeedDecreasedBy(10), AttackHit, ObjectTarget) == NothingHeld),
    assert(effectAfterAttack(SpeedReducedToZero, AttackHit, ObjectTarget) == NothingHeld),
  }

  run theNextRollAgainstTheTargetHasAdvantageWhoeverMakesIt = {
    val bitten = hitWith(AdvantageAgainstTarget)
    all {
      assert(rollHasAdvantage(bitten, AnotherAgainstTarget)),
      assert(rollHasAdvantage(bitten, AttackerAgainstTarget)),
      assert(not(rollHasAdvantage(bitten, AttackerAgainstAnother))),
      assert(effectAfterAttackRoll(bitten, AttackerAgainstAnother) == bitten),
      assert(effectAfterAttackRoll(bitten, AnotherAgainstTarget) == NothingHeld),
    }
  }

  run theAttackersNextRollHasAdvantageWhoeverItIsAgainst = {
    val struck = hitWith(AdvantageForAttacker)
    all {
      assert(rollHasAdvantage(struck, AttackerAgainstAnother)),
      assert(rollHasAdvantage(struck, AttackerAgainstTarget)),
      assert(not(rollHasAdvantage(struck, AnotherAgainstTarget))),
      assert(effectAfterAttackRoll(struck, AnotherAgainstTarget) == struck),
      assert(effectAfterAttackRoll(struck, AttackerAgainstAnother) == NothingHeld),
    }
  }

  run theAttackersAdvantageEndsWithTheTurnItHitsIn = all {
    assert(effectAfterBoundary(hitWith(AdvantageForAttacker), TurnEnd(Attacker)) == NothingHeld),
    assert(effectAfterBoundary(hitWith(AdvantageForAttacker), TurnEnd(HitTarget)) == NothingHeld),
  }

  run whatLastsToTheAttackersNextTurnEndsAsItStarts = {
    val round = [TurnEnd(Attacker), TurnStart(HitTarget), TurnEnd(HitTarget)]
    val advantage = afterBoundaries(hitWith(AdvantageAgainstTarget), round)
    val noReactions = afterBoundaries(hitWith(ReactionsPrevented), round)
    all {
      assert(rollHasAdvantage(advantage, AnotherAgainstTarget)),
      assert(targetReactionsArePrevented(noReactions)),
      assert(effectAfterBoundary(advantage, TurnStart(Attacker)) == NothingHeld),
      assert(effectAfterBoundary(noReactions, TurnStart(Attacker)) == NothingHeld),
    }
  }

  run onlyAReactionToTheDamageRollComesInTime = {
    val struck = hitWith(ReactionsPrevented)
    all {
      assert(targetCanTakeReaction(struck, HitDamageRolled)),
      assert(not(targetCanTakeReaction(struck, HitDamageDealt))),
      assert(not(targetCanTakeReaction(struck, LaterTrigger))),
      assert(targetCanTakeReaction(hitWith(SpeedDecreasedBy(10)), HitDamageDealt)),
      assert(targetCanTakeReaction(NothingHeld, LaterTrigger)),
    }
  }

  run theSpeedDecreaseEndsWithTheTargetsNextTurn = {
    val onItsNextTurn =
      afterBoundaries(hitWith(SpeedDecreasedBy(10)), [TurnEnd(Attacker), TurnStart(HitTarget)])
    // An Opportunity Attack hits during the target's own turn.
    val afterAReactionOnItsTurn =
      afterBoundaries(hitWith(SpeedDecreasedBy(10)), [TurnEnd(HitTarget), TurnStart(Attacker), TurnEnd(Attacker)])
    all {
      assert(speedDecreaseFeet(onItsNextTurn) == 10),
      assert(speedDecreaseFeet(effectAfterBoundary(onItsNextTurn, TurnEnd(HitTarget))) == 0),
      assert(speedDecreaseFeet(afterAReactionOnItsTurn) == 10),
    }
  }

  pure def hitAgain(held: List[HeldEffect]): List[HeldEffect] =
    allHeldAfterAttack(held, hitWith(SpeedDecreasedBy(10)))

  run eachHitDecreasesSpeedUntilItsOwnEnd = {
    val twoHits = hitAgain(hitAgain([]))
    // The second hit lands during the target's own turn, so it lasts a turn longer.
    val hitOnItsTurnToo =
      hitAgain([TurnEnd(Attacker), TurnStart(HitTarget)].foldl(hitAgain([]), allHeldAfterBoundary))
    val afterThatTurn = allHeldAfterBoundary(hitOnItsTurnToo, TurnEnd(HitTarget))
    val afterItsNextTurn =
      [TurnStart(HitTarget), TurnEnd(HitTarget)].foldl(afterThatTurn, allHeldAfterBoundary)
    all {
      assert(totalSpeedDecreaseFeet(twoHits) == 20),
      assert(totalSpeedDecreaseFeet(allHeldAfterAttack(hitAgain([]), NothingHeld)) == 10),
      assert(totalSpeedDecreaseFeet(hitOnItsTurnToo) == 20),
      assert(totalSpeedDecreaseFeet(afterThatTurn) == 10),
      assert(totalSpeedDecreaseFeet(afterItsNextTurn) == 0),
    }
  }

  run aWebHoldsTheTargetUntilTheAttackersNextTurn = {
    val webbed = allHeldAfterAttack(hitAgain([]), hitWith(SpeedReducedToZero))
    val throughTheRound =
      [TurnEnd(Attacker), TurnStart(HitTarget), TurnEnd(HitTarget)].foldl(webbed, allHeldAfterBoundary)
    all {
      assert(speedLeft(40, hitAgain([])) == 30),
      assert(speedLeft(5, hitAgain([])) == 0),
      assert(speedLeft(40, webbed) == 0),
      assert(speedLeft(40, throughTheRound) == 0),
      assert(speedLeft(40, allHeldAfterBoundary(throughTheRound, TurnStart(Attacker))) == 40),
      assert(targetCanTakeReaction(hitWith(SpeedReducedToZero), LaterTrigger)),
      assert(not(rollHasAdvantage(hitWith(SpeedReducedToZero), AttackerAgainstTarget))),
    }
  }

  run onlyASpeedDecreaseDecreasesSpeed = all {
    assert(speedDecreaseFeet(hitWith(ReactionsPrevented)) == 0),
    assert(speedDecreaseFeet(hitWith(AdvantageAgainstTarget)) == 0),
    assert(speedDecreaseFeet(hitWith(AdvantageForAttacker)) == 0),
    assert(speedDecreaseFeet(hitWith(SpeedReducedToZero)) == 0),
  }

  run whatGivesNoAdvantageStaysThroughAttackRolls = all {
    assert(effectAfterAttackRoll(hitWith(ReactionsPrevented), AttackerAgainstTarget)
      == hitWith(ReactionsPrevented)),
    assert(effectAfterAttackRoll(hitWith(SpeedDecreasedBy(10)), AttackerAgainstTarget)
      == hitWith(SpeedDecreasedBy(10))),
    assert(effectAfterBoundary(hitWith(SpeedReducedToZero), TurnEnd(Attacker))
      == hitWith(SpeedReducedToZero)),
    assert(effectAfterAttackRoll(NothingHeld, AttackerAgainstTarget) == NothingHeld),
    assert(effectAfterBoundary(NothingHeld, TurnStart(Attacker)) == NothingHeld),
  }
}
