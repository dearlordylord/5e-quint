// -*- mode: Bluespec; -*-

module ruleCoreStatBlockMultiattackMbt {
  import ruleCoreComponentRoute.* from "./rule-core-component-route"
  import statBlockMultiattack.* from "../shared-algebras/proofs/rule-core/stat-block-multiattack"
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  // Fixture bounds:
  // - one Stat Block actor and one target; the Multiattack makes one Claw
  //   attack (procedure 0) and two other attacks using Spine (1) or Tail (2) in
  //   any combination, so it has one fixed occurrence and two equal choice
  //   occurrences;
  // - dispatch attacks are resolved as misses so attack damage, reactions, and
  //   limited-use resource branches stay outside this focused tracer;
  // - Legendary Actions are intentionally excluded for a later tracer.

  type StatBlockMultiattackMbtPhase =
    | MbtReadyToAct
    | MbtActionSpent
    | MbtTurnEnded
    | MbtDispatching

  var qPhase: StatBlockMultiattackMbtPhase
  var qBonusActionAvailable: bool
  var qPendingOccurrences: List[List[StatBlockProcedureRef]]
  var qMovementSpentFeet: int
  var qMovementRemainingFeet: int
  var qProtocol: WitnessProtocol[str]
  var qComponentRoute: List[RuleCoreComponentRouteEvent]

  pure def openHoles: Set[str] = qProtocol.holes

  pure def componentRouteEvidence: List[RuleCoreComponentRouteEvent] =
    ruleCoreComponentRoute(RuleCoreStatBlockMultiattackOwner)

  pure def witnessProtocolForProjection(
    holes: Set[str],
    result: WitnessResult,
  ): WitnessProtocol[str] =
    witnessProtocolFromResult(holes, "Movement", result)

  pure def initialMovementRemainingFeet: int = 30
  pure def interleavedMovementFeet: int = 5

  pure def qState: StatBlockMultiattackState =
    if (qPhase == MbtReadyToAct) StatBlockMultiattackReadyToAct
    else if (qPhase == MbtActionSpent) StatBlockMultiattackActionSpent
    else if (qPhase == MbtTurnEnded) StatBlockMultiattackTurnEnded
    else StatBlockMultiattackDispatching({
      pendingOccurrences: qPendingOccurrences,
      allowance: AllListedDispatches,
    })

  action recordProjection(
    phase: StatBlockMultiattackMbtPhase,
    bonusActionAvailable: bool,
    pendingOccurrences: List[List[StatBlockProcedureRef]],
    movementSpentFeet: int,
    movementRemainingFeet: int,
    holes: Set[str],
    result: WitnessResult,
  ): bool = all {
    qPhase' = phase,
    qBonusActionAvailable' = bonusActionAvailable,
    qPendingOccurrences' = pendingOccurrences,
    qMovementSpentFeet' = movementSpentFeet,
    qMovementRemainingFeet' = movementRemainingFeet,
    qProtocol' = witnessProtocolForProjection(holes, result),
    qComponentRoute' = componentRouteEvidence,
  }

  action init = recordProjection(
    MbtReadyToAct, true, List(), 0, initialMovementRemainingFeet,
    Set(), WInit
  )

  action doStartMultiattack = {
    val profile = {
      dispatchOccurrences: List(List(0), List(1, 2), List(1, 2)),
    }
    val activated = activateStatBlockMultiattack(
      initialStatBlockMultiattackState,
      profile,
      AllListedDispatches,
    )
    all {
      openHoles == Set(),
      qPhase == MbtReadyToAct,
      recordProjection(
        if (statBlockMultiattackContinuationOpen(activated)) MbtDispatching
        else MbtActionSpent,
        true,
        statBlockMultiattackPendingOccurrences(activated),
        qMovementSpentFeet,
        qMovementRemainingFeet,
        Set(),
        WResolved
      ),
    }
  }

  action doMoveDuringDispatch = all {
    openHoles == Set(),
    qPhase == MbtDispatching,
    qMovementRemainingFeet >= interleavedMovementFeet,
    multiattackDispatchSubjectPermitted(
      qState,
      StatBlockMovementSubject
    ),
    recordProjection(
      qPhase,
      qBonusActionAvailable,
      qPendingOccurrences,
      qMovementSpentFeet + interleavedMovementFeet,
      qMovementRemainingFeet - interleavedMovementFeet,
      Set(),
      WResolved
    ),
  }

  action doRejectBonusActionDuringDispatch = all {
    openHoles == Set(),
    qPhase == MbtDispatching,
    not(multiattackDispatchSubjectPermitted(
      qState,
      StatBlockBonusActionSubject
    )),
    recordProjection(
      qPhase,
      qBonusActionAvailable,
      qPendingOccurrences,
      qMovementSpentFeet,
      qMovementRemainingFeet,
      Set(),
      WInvalid(WStaleSubject)
    ),
  }

  action doRejectOrdinaryActionDuringDispatch = all {
    openHoles == Set(),
    qPhase == MbtDispatching,
    not(multiattackDispatchSubjectPermitted(
      qState,
      StatBlockOrdinaryActionSubject
    )),
    recordProjection(
      qPhase,
      qBonusActionAvailable,
      qPendingOccurrences,
      qMovementSpentFeet,
      qMovementRemainingFeet,
      Set(),
      WInvalid(WStaleSubject)
    ),
  }

  action resolveProcedureDispatch(procedureRef: StatBlockProcedureRef): bool = {
    val dispatched = resolveStatBlockMultiattackDispatch(
      qState,
      procedureRef
    )
    all {
      openHoles == Set(),
      qPhase == MbtDispatching,
      statBlockMultiattackOccurrencesContain(qPendingOccurrences, procedureRef),
      recordProjection(
        if (statBlockMultiattackContinuationOpen(dispatched)) MbtDispatching
        else MbtActionSpent,
        qBonusActionAvailable,
        statBlockMultiattackPendingOccurrences(dispatched),
        qMovementSpentFeet,
        qMovementRemainingFeet,
        Set(),
        WResolved
      ),
    }
  }

  action doResolveProcedureZeroDispatch = resolveProcedureDispatch(0)
  action doResolveProcedureOneDispatch = resolveProcedureDispatch(1)
  action doResolveProcedureTwoDispatch = resolveProcedureDispatch(2)

  action doEndTurnClosesDispatches = {
    val ended = endStatBlockMultiattackTurn(
      qState
    )
    all {
      openHoles == Set(),
      qPhase == MbtDispatching,
      // Ending the turn hands it to the target. The actor's movement resets
      // only when its own next turn starts.
      recordProjection(
        MbtTurnEnded,
        true,
        statBlockMultiattackPendingOccurrences(ended),
        qMovementSpentFeet,
        qMovementRemainingFeet,
        Set(),
        WResolved
      ),
    }
  }

  action step = any {
    doStartMultiattack,
    doMoveDuringDispatch,
    doRejectBonusActionDuringDispatch,
    doRejectOrdinaryActionDuringDispatch,
    doResolveProcedureZeroDispatch,
    doResolveProcedureOneDispatch,
    doResolveProcedureTwoDispatch,
    doEndTurnClosesDispatches,
  }
}
