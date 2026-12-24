// -*- mode: Bluespec; -*-
module statBlockMultipleHeadsTests {
  import statBlockMultipleHeads.* from "./stat-block-multiple-heads"

  pure val hydra: HeadsTrait = {
    headDiesAtDamageInTurn: 25,
    headsGrownPerDeadHead: 2,
    hitPointsRegainedOnGrowth: 20,
  }

  pure val fiveHeads = allItsHeads(5)

  pure def hit(heads: Heads, damage: int): Heads =
    afterDamage(hydra, heads, damage, false)

  pure def hitByFire(heads: Heads, damage: int): Heads =
    afterDamage(hydra, heads, damage, true)

  pure def livingAfterOwnTurn(heads: Heads): Heads =
    afterOwnTurn(hydra, heads, false)

  pure def livingHitPointsRegained(heads: Heads): int =
    hitPointsRegained(hydra, heads, false)

  run oneHeadDiesOnceTheTurnsDamageReachesTwentyFive = all {
    assert(fiveHeads.hit(24).livingHeads == 5),
    assert(fiveHeads.hit(25).livingHeads == 4),
    assert(fiveHeads.hit(24).hit(1).livingHeads == 4),
    assert(fiveHeads.hit(100).livingHeads == 4),
    assert(fiveHeads.hit(25).hit(25).livingHeads == 4),
    assert(fiveHeads.hit(0) == fiveHeads),
  }

  run everyTurnCountsItsDamageAnew = all {
    assert(fiveHeads.hit(24).atTurnStart(false).hit(24).livingHeads == 5),
    assert(fiveHeads.hit(25).atTurnStart(false).hit(25).livingHeads == 3),
  }

  run theCreatureDiesWithItsLastHead = {
    pure val lastHead = allItsHeads(1)
    all {
      assert(creatureDies(lastHead, lastHead.hit(25))),
      assert(not(creatureDies(fiveHeads, fiveHeads.hit(25)))),
      assert(livingAfterOwnTurn(lastHead.hit(25)).livingHeads == 0),
      assert(livingHitPointsRegained(lastHead.hit(25)) == 0),
    }
  }

  run aRevivedCreatureHasItsLastHeadAgain = {
    pure val died = allItsHeads(2).hit(25).atTurnStart(false).hit(25)
    all {
      assert(died.livingHeads == 0),
      assert(afterRevival(died).livingHeads == 1),
      assert(livingAfterOwnTurn(afterRevival(died)).livingHeads == 3),
      assert(afterRevival(fiveHeads.hit(25)) == fiveHeads.hit(25)),
    }
  }

  run twoHeadsGrowForEachThatDiedAndHitPointsComeBackOnce = {
    pure val twoDied = fiveHeads.hit(25).atTurnStart(false).hit(25)
    all {
      assert(livingAfterOwnTurn(twoDied).livingHeads == 7),
      assert(livingHitPointsRegained(twoDied) == 20),
      assert(livingAfterOwnTurn(fiveHeads) == fiveHeads),
      assert(livingHitPointsRegained(fiveHeads) == 0),
    }
  }

  run aCreatureDeadWithHeadsLeftGrowsNone = {
    pure val lostOne = fiveHeads.hit(25)
    all {
      assert(livingAfterOwnTurn(lostOne).livingHeads == 6),
      assert(livingHitPointsRegained(lostOne) == 20),
      assert(afterOwnTurn(hydra, lostOne, true) == lostOne),
      assert(hitPointsRegained(hydra, lostOne, true) == 0),
    }
  }

  run fireKeepsHeadsFromGrowingUntilItsTurnEnds = {
    pure val burned = fiveHeads.hitByFire(1).atTurnStart(false).hit(25)
    pure val turnEnded = livingAfterOwnTurn(burned)
    all {
      assert(turnEnded.livingHeads == 4),
      assert(livingHitPointsRegained(burned) == 0),
      assert(not(turnEnded.growthPrevented)),
      assert(livingAfterOwnTurn(turnEnded.atTurnStart(false)).livingHeads == 4),
      assert(livingAfterOwnTurn(turnEnded.atTurnStart(false).hit(25)).livingHeads == 5),
    }
  }

  run headsBeyondTheFirstPayForOpportunityAttacksBeforeTheOrdinaryReaction = {
    pure val twoHeads = allItsHeads(2)
    pure val spent = afterOpportunityAttack(twoHeads, ExtraReactionOfAHead)
    all {
      assert(opportunityAttackPayment(twoHeads, true) == ExtraReactionOfAHead),
      assert(opportunityAttackPayment(twoHeads, false) == ExtraReactionOfAHead),
      assert(opportunityAttackPayment(spent, true) == OrdinaryReaction),
      assert(opportunityAttackPayment(spent, false) == NoReactionLeft),
      assert(afterOpportunityAttack(spent, OrdinaryReaction) == spent),
      assert(opportunityAttackPayment(allItsHeads(1), true) == OrdinaryReaction),
      assert(opportunityAttackPayment(atTurnStart(spent, false), false) == NoReactionLeft),
      assert(opportunityAttackPayment(atTurnStart(spent, true), false) == ExtraReactionOfAHead),
      assert(opportunityAttackPayment(spent.hit(25), false) == NoReactionLeft),
    }
  }

  run theMultiattackMakesAnAttackForEachLivingHead = all {
    assert(multiattackAttacks(fiveHeads, 1) == 5),
    assert(multiattackAttacks(fiveHeads.hit(25), 1) == 4),
  }
}
