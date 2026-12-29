// -*- mode: Bluespec; -*-

module battleRuntimeLevitatedCreatureLifecycleMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"
  import battleRuntimeControlledVerticalSuspension.* from "./battle-runtime-controlled-vertical-suspension"

  type SelfSuspensionScenario = {
    movement: SelfSuspensionMovement,
    turns: int,
    recasts: int,
    actionAvailable: bool,
    lastResult: str,
  }

  pure def initialSelfScenario: SelfSuspensionScenario = {
    movement: selfSuspensionMovementInitial, turns: 0, recasts: 0,
    actionAvailable: false, lastResult: "init",
  }

  type LevitatedCreatureLifecycleScenarioOutcome = | Init | NeedsSave | UnwillingSaveSucceeded | NeedsWillingInitialRise | WillingLevitated | UnwillingSaveFailed | NeedsTargetMovement | TargetMoved | NeedsCasterControl | CasterControlled | MissingWitnessRejected | OutOfRangeRejected | ConcentrationBroken | DurationExpired

  type LevitatedCreatureLifecycleWitnessState = {
    qActionAvailable: bool,
    qSpellAvailable: bool,
    qEffectActive: bool,
    qCasterConcentrating: bool,
    qAltitudeFeet: int,
    qScenarioOutcome: LevitatedCreatureLifecycleScenarioOutcome,
    protocol: WitnessProtocol[str],
    selfScenario: SelfSuspensionScenario,
  }

  var qState: LevitatedCreatureLifecycleWitnessState

  pure def qActionAvailable: bool = qState.qActionAvailable
  pure def qSpellAvailable: bool = qState.qSpellAvailable
  pure def qEffectActive: bool = qState.qEffectActive
  pure def qCasterConcentrating: bool = qState.qCasterConcentrating
  pure def qAltitudeFeet: int = qState.qAltitudeFeet
  pure def scenarioOutcome: LevitatedCreatureLifecycleScenarioOutcome = qState.qScenarioOutcome
  pure def openHoles: Set[str] = qState.protocol.holes

  pure def levitatedCreatureLifecycleProtocolForProjection(
    holes: Set[str],
    scenarioOutcome: LevitatedCreatureLifecycleScenarioOutcome,
  ): WitnessProtocol[str] =
    if (scenarioOutcome == Init) witnessInit("WitnessHole")
    else if (holes != Set()) witnessNeedsHoles(holes)
    else witnessResolved("WitnessHole")

  // RAW trace:
  // - .references/srd-5.2.1/spells.md#Levitate:
  //   Concentration up to 10 minutes; one visible creature rises up to
  //   20 feet and remains suspended; unwilling creatures that succeed on a
  //   Constitution Saving Throw are unaffected; targets move only by pushing
  //   or pulling against a fixed object or surface within reach; the caster can
  //   use a Magic Action to move a non-self target that remains within range.
  // - .references/srd-5.2.1/rules-glossary.md#Climbing:
  //   climbing costs 1 extra foot per foot unless using a Climb Speed.
  // - .references/srd-5.2.1/rules-glossary.md#Concentration:
  //   effects end when their creator loses Concentration.
  // - .references/srd-5.2.1/playing-the-game.md#Movement and Position:
  //   Movement is deducted from the creature's movement budget.
  // - UBIQUITOUS_LANGUAGE.md: Magic Action, Movement, Concentration,
  //   Duration, and Spellcasting.

  pure val noAltitude: int = -1
  pure val noHoles: Set[str] = Set()
  pure val savingThrowOutcomeHoles: Set[str] = Set("SavingThrowOutcome")
  pure val initialRiseHoles: Set[str] = Set("LevitateInitialRise")
  pure val movementHoles: Set[str] = Set("Movement")
  pure val altitudeChangeHoles: Set[str] = Set("LevitateAltitudeChange")

  pure def altitudeAfterChange(altitudeFeet: int, directionUp: bool, distanceFeet: int): int =
    if (directionUp)
      altitudeFeet + distanceFeet
    else if (distanceFeet > altitudeFeet)
      0
    else
      altitudeFeet - distanceFeet

  action recordLevitatedCreatureState(
    actionAvailable: bool,
    spellAvailable: bool,
    effectActive: bool,
    casterConcentrating: bool,
    altitudeFeet: int,
    holes: Set[str],
    lastResult: LevitatedCreatureLifecycleScenarioOutcome,
  ): bool = all {
    qState' = {
      qActionAvailable: actionAvailable,
      qSpellAvailable: spellAvailable,
      qEffectActive: effectActive,
      qCasterConcentrating: casterConcentrating,
      qAltitudeFeet: altitudeFeet,
      qScenarioOutcome: lastResult,
      protocol: levitatedCreatureLifecycleProtocolForProjection(holes, lastResult),
      selfScenario: initialSelfScenario,
    },
  }

  action recordNoEffectState(
    actionAvailable: bool,
    spellAvailable: bool,
    lastResult: LevitatedCreatureLifecycleScenarioOutcome,
  ): bool =
    recordLevitatedCreatureState(
      actionAvailable,
      spellAvailable,
      false,
      false,
      noAltitude,
      noHoles,
      lastResult,
    )

  action recordEffectState(
    actionAvailable: bool,
    altitudeFeet: int,
    holes: Set[str],
    lastResult: LevitatedCreatureLifecycleScenarioOutcome,
  ): bool =
    recordLevitatedCreatureState(
      actionAvailable,
      false,
      true,
      true,
      altitudeFeet,
      holes,
      lastResult,
    )

  action init = all {
    recordLevitatedCreatureState(
      true,
      true,
      false,
      false,
      noAltitude,
      noHoles,
      Init,
    ),
  }

  action doDiscoverUnwillingSave = all {
    qActionAvailable,
    qSpellAvailable,
    not(qEffectActive),
    openHoles == noHoles,
    scenarioOutcome == Init,
    recordLevitatedCreatureState(
      true,
      true,
      false,
      false,
      noAltitude,
      savingThrowOutcomeHoles,
      NeedsSave,
    ),
  }

  action doCastUnwillingSaveSuccess = all {
    openHoles == savingThrowOutcomeHoles,
    recordNoEffectState(false, false, UnwillingSaveSucceeded),
  }

  action doCastUnwillingSaveFailureAt10Feet = all {
    openHoles == savingThrowOutcomeHoles,
    recordEffectState(false, 10, noHoles, UnwillingSaveFailed),
  }

  action doDiscoverWillingInitialRise = all {
    qActionAvailable,
    qSpellAvailable,
    not(qEffectActive),
    openHoles == noHoles,
    scenarioOutcome == Init,
    recordLevitatedCreatureState(
      true,
      true,
      false,
      false,
      noAltitude,
      initialRiseHoles,
      NeedsWillingInitialRise,
    ),
  }

  action doCastWillingAt12Feet = all {
    openHoles == initialRiseHoles,
    scenarioOutcome == NeedsWillingInitialRise,
    recordEffectState(false, 12, noHoles, WillingLevitated),
  }

  action doDiscoverTargetMovement = all {
    qEffectActive,
    openHoles == noHoles,
    scenarioOutcome.in(Set(WillingLevitated, UnwillingSaveFailed)),
    recordEffectState(true, qAltitudeFeet, movementHoles, NeedsTargetMovement),
  }

  action doRejectTargetMovementWithoutWitness = all {
    qEffectActive,
    openHoles == movementHoles,
    recordEffectState(true, qAltitudeFeet, noHoles, MissingWitnessRejected),
  }

  action doMoveTargetWithWitnessUp5Feet = all {
    qEffectActive,
    openHoles == movementHoles,
    recordEffectState(true, altitudeAfterChange(qAltitudeFeet, true, 5), noHoles, TargetMoved),
  }

  action doDiscoverCasterControl = all {
    qEffectActive,
    openHoles == noHoles,
    scenarioOutcome.in(Set(
      WillingLevitated,
      UnwillingSaveFailed,
      MissingWitnessRejected,
      TargetMoved,
    )),
    recordEffectState(true, qAltitudeFeet, altitudeChangeHoles, NeedsCasterControl),
  }

  action doRejectOutOfRangeCasterControl = all {
    qEffectActive,
    openHoles == altitudeChangeHoles,
    recordEffectState(true, qAltitudeFeet, noHoles, OutOfRangeRejected),
  }

  action doControlAltitudeDown10Feet = all {
    qEffectActive,
    openHoles == altitudeChangeHoles,
    recordEffectState(false, altitudeAfterChange(qAltitudeFeet, false, 10), noHoles, CasterControlled),
  }

  action doBreakConcentration = all {
    qEffectActive,
    qCasterConcentrating,
    openHoles == noHoles,
    scenarioOutcome.in(Set(WillingLevitated, UnwillingSaveFailed)),
    recordNoEffectState(qActionAvailable, false, ConcentrationBroken),
  }

  action doExpireDuration = all {
    qEffectActive,
    qCasterConcentrating,
    openHoles == noHoles,
    scenarioOutcome.in(Set(WillingLevitated, UnwillingSaveFailed)),
    recordNoEffectState(true, false, DurationExpired),
  }

  action doStutter = all {
    scenarioOutcome.in(Set(
      UnwillingSaveSucceeded,
      OutOfRangeRejected,
      CasterControlled,
      ConcentrationBroken,
      DurationExpired,
    )),
    recordLevitatedCreatureState(
      qActionAvailable,
      qSpellAvailable,
      qEffectActive,
      qCasterConcentrating,
      qAltitudeFeet,
      openHoles,
      scenarioOutcome,
    ),
  }

  action step = any {
    doDiscoverUnwillingSave,
    doCastUnwillingSaveSuccess,
    doCastUnwillingSaveFailureAt10Feet,
    doDiscoverWillingInitialRise,
    doCastWillingAt12Feet,
    doDiscoverTargetMovement,
    doRejectTargetMovementWithoutWitness,
    doMoveTargetWithWitnessUp5Feet,
    doDiscoverCasterControl,
    doRejectOutOfRangeCasterControl,
    doControlAltitudeDown10Feet,
    doBreakConcentration,
    doExpireDuration,
    doStutter,
  }

  action initSelf = init

  action recordSelfMovement(directionUp: bool, distanceFeet: int): bool = {
    val current = qState.selfScenario
    val legal = selfSuspensionMovementIsLegal(current.movement, directionUp, distanceFeet)
    qState' = { ...qState, selfScenario: {
      ...current,
      movement: selfSuspensionMovementAfter(current.movement, directionUp, distanceFeet),
      lastResult: if (legal) "accepted" else "refused",
    } }
  }

  action doSelfMove = {
    nondet directionUp = Set(true, false).oneOf()
    nondet distanceFeet = Set(5, 10, 15, 20, 25).oneOf()
    recordSelfMovement(directionUp, distanceFeet)
  }

  action doSelfClimb = {
    nondet distanceFeet = Set(5, 10).oneOf()
    val current = qState.selfScenario
    val moved = selfSuspensionClimbingAfter(current.movement, distanceFeet)
    qState' = { ...qState, selfScenario: {
      ...current, movement: moved,
      lastResult: if (moved == current.movement) "refused" else "climbed",
    } }
  }

  action doSelfNextTurn = all {
    qState.selfScenario.turns < 2,
    qState' = { ...qState, selfScenario: {
      ...qState.selfScenario,
      movement: selfSuspensionNextTurn(qState.selfScenario.movement),
      turns: qState.selfScenario.turns + 1,
      actionAvailable: true,
      lastResult: "turn",
    } },
  }

  action doSelfRecast = all {
    qState.selfScenario.actionAvailable,
    qState.selfScenario.recasts == 0,
    qState' = { ...qState, selfScenario: {
      ...qState.selfScenario,
      movement: selfSuspensionRecast(qState.selfScenario.movement),
      recasts: 1, actionAvailable: false, lastResult: "recast",
    } },
  }

  action stepSelf = any { doSelfMove, doSelfClimb, doSelfNextTurn, doSelfRecast }

  action doSelfBoundaryUp15 = all {
    qState.selfScenario.lastResult == "init",
    recordSelfMovement(true, 15),
  }

  action doSelfBoundaryReject10 = all {
    qState.selfScenario.lastResult == "accepted",
    qState.selfScenario.movement.verticalPathFeet == 15,
    recordSelfMovement(false, 10),
  }

  action doSelfBoundaryDown5 = all {
    qState.selfScenario.lastResult == "refused",
    recordSelfMovement(false, 5),
  }

  action doSelfBoundaryNextTurn = all {
    qState.selfScenario.movement.verticalPathFeet == 20,
    qState.selfScenario.turns == 0,
    doSelfNextTurn,
  }

  action doSelfBoundaryUp20 = all {
    qState.selfScenario.lastResult == "turn",
    recordSelfMovement(true, 20),
  }

  action doSelfBoundaryStutter = all {
    qState.selfScenario.movement.verticalPathFeet == 20,
    qState.selfScenario.turns == 1,
    qState' = qState,
  }

  action stepSelfBoundary = any {
    doSelfBoundaryUp15, doSelfBoundaryReject10, doSelfBoundaryDown5,
    doSelfBoundaryNextTurn, doSelfBoundaryUp20, doSelfBoundaryStutter,
  }

  run test_self_absolute_vertical_allowance = {
    val up = selfSuspensionMovementAfter(selfSuspensionMovementInitial, true, 15)
    val refused = selfSuspensionMovementAfter(up, false, 10)
    val down = selfSuspensionMovementAfter(up, false, 5)
    assert(and {
      up.altitudeFeet == 35,
      refused == up,
      down.altitudeFeet == 30,
      down.verticalPathFeet == 20,
      down.ordinaryMovementFeet == 20,
    })
  }

  run test_self_turn_and_recast_boundaries = {
    val up = selfSuspensionMovementAfter(selfSuspensionMovementInitial, true, 15)
    val recast = selfSuspensionRecast(up)
    val nextTurn = selfSuspensionNextTurn(up)
    assert(and {
      recast.altitudeFeet == 20,
      recast.verticalPathFeet == 15,
      recast.ordinaryMovementFeet == 15,
      selfSuspensionMovementAfter(recast, false, 10) == recast,
      selfSuspensionMovementAfter(recast, false, 5).verticalPathFeet == 20,
      nextTurn.verticalPathFeet == 0,
      nextTurn.ordinaryMovementFeet == 0,
      selfSuspensionMovementAfter(nextTurn, true, 20).verticalPathFeet == 20,
    })
  }

  run test_self_ordinary_speed_is_separate = {
    val climbed = selfSuspensionClimbingAfter(selfSuspensionMovementInitial, 10)
    assert(and {
      climbed.verticalPathFeet == 0,
      climbed.ordinaryMovementFeet == 20,
      selfSuspensionMovementAfter(climbed, true, 15) == climbed,
      selfSuspensionMovementAfter(climbed, true, 10).verticalPathFeet == 10,
      selfSuspensionMovementAfter(climbed, true, 10).ordinaryMovementFeet == 30,
    })
  }
}
