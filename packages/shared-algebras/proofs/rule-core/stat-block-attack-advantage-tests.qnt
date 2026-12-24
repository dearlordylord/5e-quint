// -*- mode: Bluespec; -*-
module statBlockAttackAdvantageTests {
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import statBlockAttackAdvantage.* from "./stat-block-attack-advantage"

  pure val NO_OTHERS = { advantage: false, disadvantage: false }
  pure val UNHURT = { hitPoints: 12, maximum: 12, temporaryHitPoints: 0, grapplers: Set() }

  pure def against(creature: {
    hitPoints: int, maximum: int, temporaryHitPoints: int, grapplers: Set[str]
  }): AttackRollMoment =
    { source: "monster", target: CreatureTarget(creature), round: 2 }

  run onlyTheSourcesOwnGrappleCounts = all {
    assert(not(printedAdvantageApplies(TargetGrappledBySource, against(UNHURT)))),
    assert(not(printedAdvantageApplies(
      TargetGrappledBySource, against({ ...UNHURT, grapplers: Set("another") })
    ))),
    assert(printedAdvantageApplies(
      TargetGrappledBySource, against({ ...UNHURT, grapplers: Set("monster") })
    )),
  }

  run oneLostHitPointCountsAndTemporaryOnesDoNot = all {
    assert(not(printedAdvantageApplies(TargetMissingHitPoints, against(UNHURT)))),
    assert(printedAdvantageApplies(
      TargetMissingHitPoints, against({ ...UNHURT, hitPoints: 11 })
    )),
    assert(printedAdvantageApplies(
      TargetMissingHitPoints, against({ ...UNHURT, hitPoints: 11, temporaryHitPoints: 5 })
    )),
    assert(not(printedAdvantageApplies(
      TargetMissingHitPoints, against({ ...UNHURT, hitPoints: 10, maximum: 10 })
    ))),
  }

  run onlyTheFirstRoundCounts = all {
    assert(printedAdvantageApplies(FirstRoundOfCombat, { ...against(UNHURT), round: 1 })),
    assert(not(printedAdvantageApplies(FirstRoundOfCombat, against(UNHURT)))),
  }

  run anObjectIsNeverGrappledButHasAFirstRound = {
    val moment = { source: "monster", target: ObjectTarget, round: 1 }
    all {
      assert(not(printedAdvantageApplies(TargetGrappledBySource, moment))),
      assert(printedAdvantageApplies(FirstRoundOfCombat, moment)),
    }
  }

  run itCombinesWithTheRollsOtherSources = {
    val firstRound = { ...against(UNHURT), round: 1 }
    all {
      assert(rollModeWithPrintedAdvantage(FirstRoundOfCombat, firstRound, NO_OTHERS)
        == AdvantageD20TestRoll),
      assert(rollModeWithPrintedAdvantage(
        FirstRoundOfCombat, firstRound, { ...NO_OTHERS, advantage: true }
      ) == AdvantageD20TestRoll),
      assert(rollModeWithPrintedAdvantage(
        FirstRoundOfCombat, firstRound, { ...NO_OTHERS, disadvantage: true }
      ) == NormalD20TestRoll),
      assert(rollModeWithPrintedAdvantage(FirstRoundOfCombat, against(UNHURT), NO_OTHERS)
        == NormalD20TestRoll),
    }
  }
}
