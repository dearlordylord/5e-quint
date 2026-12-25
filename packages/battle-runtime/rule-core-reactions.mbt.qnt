// -*- mode: Bluespec; -*-

module ruleCoreReactionsMbt {
  import ruleCoreComponentRoute.* from "./rule-core-component-route"
  import movementSpatialGrapple.* from "../shared-algebras/proofs/rule-core/movement-spatial-grapple"
  import reactionsContinuationsConcentration.* from "../shared-algebras/proofs/rule-core/reactions-continuations-concentration"

  // This computed rule-core driver is already at the closure budget from the
  // reaction/concentration rule-core imports. Keep the typed witness protocol
  // local here so the driver stays within the enforced import-count gate.
  type WitnessInvalidReason =
    | WInvalidFill

  type WitnessResult =
    | WInit
    | WNeedsHoles
    | WResolved
    | WInvalid(WitnessInvalidReason)

  type WitnessProtocol[h] = {
    holes: Set[h],
    result: WitnessResult,
  }

  pure def witnessInit(holeType: h): WitnessProtocol[h] = {
    holes: Set(),
    result: WInit,
  }

  pure def witnessNeedsHoles(holes: Set[h]): WitnessProtocol[h] = {
    holes: holes,
    result: WNeedsHoles,
  }

  pure def witnessResolved(holeType: h): WitnessProtocol[h] = {
    holes: Set(),
    result: WResolved,
  }

  pure def witnessInvalid(
    holeType: h,
    reason: WitnessInvalidReason,
  ): WitnessProtocol[h] = {
    holes: Set(),
    result: WInvalid(reason),
  }

  pure def witnessInvalidWithHoles(
    holes: Set[h],
    reason: WitnessInvalidReason,
  ): WitnessProtocol[h] = {
    holes: holes,
    result: WInvalid(reason),
  }

  pure def witnessProtocolFromResult(
    holes: Set[h],
    holeType: h,
    result: WitnessResult,
  ): WitnessProtocol[h] =
    match result {
      | WInit => if (holes == Set()) witnessInit(holeType) else {
          holes: holes,
          result: WInit,
        }
      | WNeedsHoles => witnessNeedsHoles(holes)
      | WResolved => witnessResolved(holeType)
      | WInvalid(reason) => witnessInvalidWithHoles(holes, reason)
    }

  var qInterruptedMovementSpentFeet: int
  var qReactorReactionAvailable: bool
  var qReactorReadiedMovementHeld: bool
  var qReactorReadiedSpellHeld: bool
  var qReactorMovementSpentFeet: int
  var qInterruptedHitPoints: int
  var qReactorHitPoints: int
  var qInterruptedConcentration: bool
  var qReactorConcentration: bool
  var qReactionWindow: ReactionWindowState
  var qPendingTrigger: str
  var qProtocol: WitnessProtocol[str]
  var qLastConcentrationSaveDc: int
  var qComponentRoute: List[RuleCoreComponentRouteEvent]

  pure def openHoles: Set[str] = qProtocol.holes

  pure def componentRouteEvidence: List[RuleCoreComponentRouteEvent] =
    ruleCoreComponentRoute(RuleCoreReactionContinuationConcentrationOwner)

  pure def noPendingTrigger: str = "none"
  pure def opportunityAttackTrigger: str = "opportunityAttack"
  pure def reportedReadyTrigger: str = "reportedReadyTrigger"
  pure def movementResumeCostFeet: int = 10
  pure def opportunityAttackDamage: int = 1
  pure def initialHitPoints: int = 12
  pure def readiedMovementShortCostFeet: int = 5
  pure def readiedMovementFillCostFeet: int = 10

  pure def witnessProtocolForProjection(
    holes: Set[str],
    result: WitnessResult,
  ): WitnessProtocol[str] =
    witnessProtocolFromResult(holes, "ReactionDecision", result)

  pure def qReactorTurn =
    initialMovementGrappleState.turn
      .with("reactionAvailable", qReactorReactionAvailable)
      .with("readiedMovementHeld", qReactorReadiedMovementHeld)

  pure def qReactor: MovementGrappleState =
    initialMovementGrappleState
      .with("turn", qReactorTurn)
      .with("speedFeet", 30)
      .with("movementSpentFeet", qReactorMovementSpentFeet)

  pure def qInterruptedActor: MovementGrappleState =
    initialMovementGrappleState
      .with("movementSpentFeet", qInterruptedMovementSpentFeet)

  pure def qConcentration: ActorConcentrationState = {
    interruptedActor: if (qInterruptedConcentration) Concentrating else NoConcentration,
    reactor: if (qReactorConcentration) Concentrating else NoConcentration,
  }

  pure def qReactionProtocolState: ReactionProtocolState = {
    interruptedActor: qInterruptedActor,
    reactor: qReactor,
    reactionWindow: qReactionWindow,
    concentration: qConcentration,
  }

  action clearSuccessfulHoles(result: WitnessResult): bool = all {
    qProtocol' = witnessProtocolForProjection(Set(), result),
    qComponentRoute' = componentRouteEvidence,
  }

  action recordProtocolState(
    state: ReactionProtocolState,
    pendingTrigger: str,
    holes: Set[str],
    result: WitnessResult,
    interruptedHitPoints: int,
  ): bool = all {
    qInterruptedMovementSpentFeet' = state.interruptedActor.movementSpentFeet,
    qReactorReactionAvailable' = state.reactor.turn.reactionAvailable,
    qReactorReadiedMovementHeld' = state.reactor.turn.readiedMovementHeld,
    qReactorReadiedSpellHeld' = qReactorReadiedSpellHeld,
    qReactorMovementSpentFeet' = state.reactor.movementSpentFeet,
    qInterruptedHitPoints' = interruptedHitPoints,
    qReactorHitPoints' = qReactorHitPoints,
    qInterruptedConcentration' = state.concentration.interruptedActor == Concentrating,
    qReactorConcentration' = state.concentration.reactor == Concentrating,
    qReactionWindow' = state.reactionWindow,
    qPendingTrigger' = pendingTrigger,
    qProtocol' = witnessProtocolForProjection(holes, result),
    qLastConcentrationSaveDc' = qLastConcentrationSaveDc,
    qComponentRoute' = componentRouteEvidence,
  }

  action recordInvalid(reason: WitnessInvalidReason): bool = all {
    qInterruptedMovementSpentFeet' = qInterruptedMovementSpentFeet,
    qReactorReactionAvailable' = qReactorReactionAvailable,
    qReactorReadiedMovementHeld' = qReactorReadiedMovementHeld,
    qReactorReadiedSpellHeld' = qReactorReadiedSpellHeld,
    qReactorMovementSpentFeet' = qReactorMovementSpentFeet,
    qInterruptedHitPoints' = qInterruptedHitPoints,
    qReactorHitPoints' = qReactorHitPoints,
    qInterruptedConcentration' = qInterruptedConcentration,
    qReactorConcentration' = qReactorConcentration,
    qReactionWindow' = qReactionWindow,
    qPendingTrigger' = qPendingTrigger,
    qProtocol' = witnessProtocolForProjection(openHoles, WInvalid(reason)),
    qLastConcentrationSaveDc' = qLastConcentrationSaveDc,
    qComponentRoute' = componentRouteEvidence,
  }

  action init = all {
    qInterruptedMovementSpentFeet' = 0,
    qReactorReactionAvailable' = true,
    qReactorReadiedMovementHeld' = false,
    qReactorReadiedSpellHeld' = false,
    qReactorMovementSpentFeet' = 0,
    qInterruptedHitPoints' = initialHitPoints,
    qReactorHitPoints' = initialHitPoints,
    qInterruptedConcentration' = false,
    qReactorConcentration' = false,
    qReactionWindow' = NoReactionWindow,
    qPendingTrigger' = noPendingTrigger,
    qProtocol' = witnessProtocolForProjection(Set(), WInit),
    qLastConcentrationSaveDc' = 0,
    qComponentRoute' = componentRouteEvidence,
  }

  action doOfferOpportunityAttack = {
    val offered = offerOpportunityAttackReaction(qReactionProtocolState, {
      hostileCreature: true,
      observerCanSee: true,
      leavesReach: true,
      movementResource: OwnMovementActionBonusReactionOrSpeed,
    })
    all {
      qReactionWindow == NoReactionWindow,
      qReactorReactionAvailable,
      openHoles == Set(),
      recordProtocolState(
        offered,
        opportunityAttackTrigger,
        Set("ReactionDecision"),
        WNeedsHoles,
        qInterruptedHitPoints
      ),
    }
  }

  action doDeclineOpportunityAttack = {
    val choice = resolveReactionChoice(qReactorTurn, qReactionWindow, DeclineReaction)
    val resumed = qReactionProtocolState
      .with("reactor", qReactor.with("turn", choice.turn))
      .with("reactionWindow", choice.reactionWindow)
      .with(
        "interruptedActor",
        qInterruptedActor.with(
          "movementSpentFeet",
          qInterruptedMovementSpentFeet + movementResumeCostFeet
        )
      )
    all {
      qPendingTrigger == opportunityAttackTrigger,
      openHoles == Set("ReactionDecision"),
      recordProtocolState(
        resumed,
        noPendingTrigger,
        Set(),
        WResolved,
        qInterruptedHitPoints
      ),
    }
  }

  action doTakeOpportunityAttack = {
    val choice = resolveReactionChoice(
      qReactorTurn,
      qReactionWindow,
      TakeOpportunityAttackReaction
    )
    val resumed = qReactionProtocolState
      .with("reactor", qReactor.with("turn", choice.turn))
      .with("reactionWindow", choice.reactionWindow)
      .with(
        "interruptedActor",
        qInterruptedActor.with(
          "movementSpentFeet",
          qInterruptedMovementSpentFeet + movementResumeCostFeet
        )
      )
    all {
      qPendingTrigger == opportunityAttackTrigger,
      openHoles == Set("ReactionDecision"),
      recordProtocolState(
        resumed,
        noPendingTrigger,
        Set(),
        WResolved,
        qInterruptedHitPoints - opportunityAttackDamage
      ),
    }
  }

  action doReadyMovementFixture = {
    val readiedTurn = initialMovementGrappleState.turn.with("readiedMovementHeld", true)
    all {
      qReactionWindow == NoReactionWindow,
      openHoles == Set(),
      qInterruptedMovementSpentFeet' = 0,
      qReactorReactionAvailable' = readiedTurn.reactionAvailable,
      qReactorReadiedMovementHeld' = readiedTurn.readiedMovementHeld,
      qReactorReadiedSpellHeld' = false,
      qReactorMovementSpentFeet' = 0,
      qInterruptedHitPoints' = initialHitPoints,
      qReactorHitPoints' = initialHitPoints,
      qInterruptedConcentration' = false,
      qReactorConcentration' = false,
      qReactionWindow' = qReactionWindow,
      qPendingTrigger' = noPendingTrigger,
      clearSuccessfulHoles(WResolved),
      qLastConcentrationSaveDc' = 0,
    }
  }

  action doOfferReadiedMovement = {
    val offered = qReactionProtocolState.with(
      "reactionWindow",
      offerReactionWindow(qReactionWindow, ReadiedMovementReactionWindow)
    )
    all {
      qReactionWindow == NoReactionWindow,
      openHoles == Set(),
      qReactorReadiedMovementHeld,
      qReactorReactionAvailable,
      recordProtocolState(
        offered,
        reportedReadyTrigger,
        Set("ReactionDecision"),
        WNeedsHoles,
        qInterruptedHitPoints
      ),
    }
  }

  action doDeclineReadiedMovement = {
    val choice = resolveReactionChoice(qReactorTurn, qReactionWindow, DeclineReaction)
    val declined = qReactionProtocolState
      .with("reactor", qReactor.with("turn", choice.turn))
      .with("reactionWindow", choice.reactionWindow)
    all {
      qPendingTrigger == reportedReadyTrigger,
      openHoles == Set("ReactionDecision"),
      recordProtocolState(
        declined,
        noPendingTrigger,
        Set(),
        WResolved,
        qInterruptedHitPoints
      ),
    }
  }

  action doTakeReadiedMovementShort = {
    val resolved = resolveReadiedMovementReaction(qReactionProtocolState, {
      distanceFeet: readiedMovementShortCostFeet,
      extraCostFeet: 0,
    })
    all {
      qPendingTrigger == reportedReadyTrigger,
      openHoles == Set("ReactionDecision"),
      recordProtocolState(
        resolved,
        noPendingTrigger,
        Set(),
        WResolved,
        qInterruptedHitPoints
      ),
    }
  }

  action doTakeReadiedMovementFill = {
    val resolved = resolveReadiedMovementReaction(qReactionProtocolState, {
      distanceFeet: readiedMovementFillCostFeet,
      extraCostFeet: 0,
    })
    all {
      qPendingTrigger == reportedReadyTrigger,
      openHoles == Set("ReactionDecision"),
      recordProtocolState(
        resolved,
        noPendingTrigger,
        Set(),
        WResolved,
        qInterruptedHitPoints
      ),
    }
  }

  action doRejectReadiedMovementZero = all {
    qPendingTrigger == reportedReadyTrigger,
    openHoles == Set("ReactionDecision"),
    recordInvalid(WInvalidFill),
  }

  action doStartReactorConcentrationFixture = all {
    qReactionWindow == NoReactionWindow,
    openHoles == Set(),
    qInterruptedMovementSpentFeet' = qInterruptedMovementSpentFeet,
    qReactorReactionAvailable' = qReactorReactionAvailable,
    qReactorReadiedMovementHeld' = qReactorReadiedMovementHeld,
    qReactorReadiedSpellHeld' = qReactorReadiedSpellHeld,
    qReactorMovementSpentFeet' = qReactorMovementSpentFeet,
    qInterruptedHitPoints' = qInterruptedHitPoints,
    qReactorHitPoints' = qReactorHitPoints,
    qInterruptedConcentration' = qInterruptedConcentration,
    qReactorConcentration' = startConcentration(qConcentration, Reactor, true).reactor == Concentrating,
    qReactionWindow' = qReactionWindow,
    qPendingTrigger' = qPendingTrigger,
    clearSuccessfulHoles(WResolved),
    qLastConcentrationSaveDc' = qLastConcentrationSaveDc,
  }

  action doHoldReactorConcentrationAfterSmallDamage = {
    val resolved = resolveConcentrationAfterDamage(
      if (qReactorConcentration) Concentrating else NoConcentration,
      8,
      true
    )
    all {
      qReactionWindow == NoReactionWindow,
      openHoles == Set(),
      qInterruptedMovementSpentFeet' = qInterruptedMovementSpentFeet,
      qReactorReactionAvailable' = qReactorReactionAvailable,
      qReactorReadiedMovementHeld' = qReactorReadiedMovementHeld,
      qReactorReadiedSpellHeld' = qReactorReadiedSpellHeld,
      qReactorMovementSpentFeet' = qReactorMovementSpentFeet,
      qInterruptedHitPoints' = qInterruptedHitPoints,
      qReactorHitPoints' = qReactorHitPoints,
      qInterruptedConcentration' = qInterruptedConcentration,
      qReactorConcentration' = resolved.concentration == Concentrating,
      qReactionWindow' = qReactionWindow,
      qPendingTrigger' = qPendingTrigger,
      clearSuccessfulHoles(WResolved),
      qLastConcentrationSaveDc' = resolved.saveDc,
    }
  }

  action doBreakReactorConcentrationAfterLargeDamage = {
    val resolved = resolveConcentrationAfterDamage(
      if (qReactorConcentration) Concentrating else NoConcentration,
      22,
      false
    )
    all {
      qReactionWindow == NoReactionWindow,
      openHoles == Set(),
      qInterruptedMovementSpentFeet' = qInterruptedMovementSpentFeet,
      qReactorReactionAvailable' = qReactorReactionAvailable,
      qReactorReadiedMovementHeld' = qReactorReadiedMovementHeld,
      qReactorReadiedSpellHeld' = qReactorReadiedSpellHeld,
      qReactorMovementSpentFeet' = qReactorMovementSpentFeet,
      qInterruptedHitPoints' = qInterruptedHitPoints,
      qReactorHitPoints' = qReactorHitPoints,
      qInterruptedConcentration' = qInterruptedConcentration,
      qReactorConcentration' = resolved.concentration == Concentrating,
      qReactionWindow' = qReactionWindow,
      qPendingTrigger' = qPendingTrigger,
      clearSuccessfulHoles(WResolved),
      qLastConcentrationSaveDc' = resolved.saveDc,
    }
  }

  action step = any {
    doOfferOpportunityAttack,
    doDeclineOpportunityAttack,
    doTakeOpportunityAttack,
    doReadyMovementFixture,
    doOfferReadiedMovement,
    doDeclineReadiedMovement,
    doTakeReadiedMovementShort,
    doTakeReadiedMovementFill,
    doRejectReadiedMovementZero,
    doStartReactorConcentrationFixture,
    doHoldReactorConcentrationAfterSmallDamage,
    doBreakReactorConcentrationAfterLargeDamage,
  }

  val reactionWindowHasDecision =
    (qReactionWindow == NoReactionWindow) == (openHoles == Set())

  val reactionWindowClosed = and {
    qReactionWindow == NoReactionWindow,
    openHoles == Set(),
    qPendingTrigger == noPendingTrigger,
  }

  run test_spent_reaction_prevents_readied_movement_offer = init
    .then(doReadyMovementFixture)
    .then(doOfferOpportunityAttack)
    .expect(reactionWindowHasDecision)
    .then(doTakeOpportunityAttack)
    .expect(and {
      reactionWindowClosed,
      qReactorReadiedMovementHeld,
      not(qReactorReactionAvailable),
    })
    .then(doOfferReadiedMovement.fail())

  run test_readied_movement_fill_closes_window = init
    .then(doReadyMovementFixture)
    .then(doOfferReadiedMovement)
    .expect(reactionWindowHasDecision)
    .then(doTakeReadiedMovementFill)
    .expect(and {
      reactionWindowClosed,
      not(qReactorReadiedMovementHeld),
      not(qReactorReactionAvailable),
    })

  run test_readied_movement_short_closes_window = init
    .then(doReadyMovementFixture)
    .then(doOfferReadiedMovement)
    .then(doTakeReadiedMovementShort)
    .expect(reactionWindowClosed)

  run test_declined_readied_movement_closes_window = init
    .then(doReadyMovementFixture)
    .then(doOfferReadiedMovement)
    .then(doDeclineReadiedMovement)
    .expect(reactionWindowClosed)

  run test_rejected_readied_movement_keeps_decision = init
    .then(doReadyMovementFixture)
    .then(doOfferReadiedMovement)
    .then(doRejectReadiedMovementZero)
    .expect(and {
      qReactionWindow != NoReactionWindow,
      openHoles == Set("ReactionDecision"),
    })
    .then(doTakeReadiedMovementFill)
    .expect(reactionWindowClosed)
}
