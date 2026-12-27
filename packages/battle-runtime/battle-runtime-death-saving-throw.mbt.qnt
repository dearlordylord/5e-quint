// -*- mode: Bluespec; -*-

// Self-contained literal projection witness for the start-turn Death Saving Throw
// lifecycle. Asserts the SRD outcomes directly instead of importing the hit-point
// reducer, so the driver's import closure stays leaf-only and its MBT trace
// generation stays fast (see scripts/check-mbt-driver-closure.cjs). The fixture
// target begins Unconscious at 0 Hit Points with 2 death-save successes and 1
// failure. Hit Point and lifecycle outcomes follow the sampled SRD die edges.
// Terminal counters use deathSaveStateSuccesses/deathSaveStateFailures in
// packages/shared-algebras/src/death-saves-algebra.ts: Dead projects 0/3.
module battleRuntimeDeathSavingThrowMbt {
  import battleRuntimeWitnessProtocol.* from "./battle-runtime-witness-protocol"

  // Only the start-turn Death Saving Throw hole is exercised by this witness.
  type Hole = | DeathSavingThrow

  type DeathSavingThrowHoleFrontierRequest = | StartTurnDeathSavingThrow

  type DeathSavingThrowHoleFrontier =
    | NoHoleFrontier
    | OrdinaryHoleFrontier({
        replayRootOwner: str,
        pendingProcedureOwner: str,
        request: DeathSavingThrowHoleFrontierRequest,
      })

  type DeathSavingThrowWitnessState = {
    currentTurnRole: str,
    currentTurnStarted: bool,
    targetHp: int,
    targetUnconscious: bool,
    targetStable: bool,
    targetDead: bool,
    targetDeathSuccesses: int,
    targetDeathFailures: int,
    frontier: DeathSavingThrowHoleFrontier,
    protocol: WitnessProtocol[Hole],
    // The faces that everyFaceStep has not rolled yet. The driver does not see them.
    facesLeft: Set[int],
  }

  var qState: DeathSavingThrowWitnessState

  pure val actorTurnRole: str = "actor"
  pure val targetTurnRole: str = "target"

  // SRD 5.2.1 "Death Saving Throws": both sides of each edge between natural 1
  // (two failures), 2-9 (failure), 10-19 (success), and natural 20 (1 HP).
  pure val deathSavingThrowFaces: Set[int] = Set(1, 2, 9, 10, 19, 20)

  pure val initialDeathSavingThrowState: DeathSavingThrowWitnessState = {
    currentTurnRole: actorTurnRole,
    currentTurnStarted: true,
    targetHp: 0,
    targetUnconscious: true,
    targetStable: false,
    targetDead: false,
    targetDeathSuccesses: 2,
    targetDeathFailures: 1,
    frontier: NoHoleFrontier,
    protocol: witnessInit(DeathSavingThrow),
    facesLeft: deathSavingThrowFaces,
  }

  pure def deathSavingThrowFilledState(
    state: DeathSavingThrowWitnessState,
    roll: int,
  ): DeathSavingThrowWitnessState = {
    val resolved = state
      .with("currentTurnRole", targetTurnRole)
      .with("targetHp", 0)
      .with("targetUnconscious", true)
      .with("targetStable", false)
      .with("targetDead", false)
      .with("targetDeathSuccesses", state.targetDeathSuccesses)
      .with("targetDeathFailures", state.targetDeathFailures)
      .with("frontier", NoHoleFrontier)
      .with("protocol", witnessResolved(DeathSavingThrow))

    if (roll == 1)
      // A73: a dead creature's turn passes without being taken, so the turn
      // goes back to the actor, the only living participant.
      resolved
        .with("currentTurnRole", actorTurnRole)
        .with("currentTurnStarted", false)
        .with("targetDead", true)
        .with("targetDeathSuccesses", 0)
        .with("targetDeathFailures", 3)
    else if (2 <= roll and roll <= 9)
      resolved.with("targetDeathFailures", 2)
    else if (10 <= roll and roll <= 19)
      resolved
        .with("targetStable", true)
        .with("targetDeathSuccesses", 0)
        .with("targetDeathFailures", 0)
    else if (roll == 20)
      resolved
        .with("targetHp", 1)
        .with("targetUnconscious", false)
        .with("targetDeathSuccesses", 0)
        .with("targetDeathFailures", 0)
    else
      state.with("protocol", witnessInvalid(DeathSavingThrow, WInvalidFill))
  }

  action init = all {
    qState' = initialDeathSavingThrowState,
  }

  action doDiscoverEndTurnDeathSavingThrow = all {
    qState.currentTurnRole == actorTurnRole,
    not(qState.targetDead),
    qState.protocol.holes == Set(),
    qState' = qState.with(
      "frontier",
      OrdinaryHoleFrontier({
        replayRootOwner: actorTurnRole,
        pendingProcedureOwner: targetTurnRole,
        request: StartTurnDeathSavingThrow,
      })
    ).with(
      "protocol",
      witnessNeedsHoles(Set(DeathSavingThrow))
    ),
  }

  // The passed turn leaves the actor's next turn waiting for its start.
  action doStartActorTurnAfterDeath = all {
    not(qState.currentTurnStarted),
    qState' = qState
      .with("currentTurnStarted", true)
      .with("protocol", witnessResolved(DeathSavingThrow)),
  }

  // A73: a dead creature makes no rolls, so ending the actor's turn asks for no
  // Death Saving Throw and gives the actor its next turn.
  action doEndTurnPastDeadTarget = all {
    qState.currentTurnRole == actorTurnRole,
    qState.currentTurnStarted,
    qState.targetDead,
    qState.protocol.holes == Set(),
    qState' = qState.with("protocol", witnessResolved(DeathSavingThrow)),
  }

  action doRejectStaleDeathSavingThrow = all {
    qState.protocol.holes == Set(DeathSavingThrow),
    qState' = qState.with(
      "protocol", witnessInvalidWithHoles(Set(DeathSavingThrow), WInvalidFill)
    ),
  }

  action doFillDeathSavingThrow = {
    nondet roll = deathSavingThrowFaces.oneOf()
    all {
      qState.currentTurnRole == actorTurnRole,
      qState.protocol.holes == Set(DeathSavingThrow),
      qState' = deathSavingThrowFilledState(qState, roll),
    }
  }

  action doRejectWrongActorEndTurnAfterResolved = all {
    qState.currentTurnRole == targetTurnRole,
    qState.protocol.holes == Set(),
    qState' = qState.with(
      "protocol",
      witnessInvalid(DeathSavingThrow, WWrongActor)
    ),
  }

  action step = any {
    doDiscoverEndTurnDeathSavingThrow,
    doStartActorTurnAfterDeath,
    doEndTurnPastDeadTarget,
    doFillDeathSavingThrow,
    doRejectStaleDeathSavingThrow,
    doRejectWrongActorEndTurnAfterResolved,
  }

  // One battle for each face, so that every trace rolls all of them. One random
  // face for each trace often left natural 1 out of a run. Natural 1 comes last,
  // so that every trace also goes on after the target's death.
  action doFillNextFace = {
    val survivableFaces = qState.facesLeft.exclude(Set(1))
    nondet roll =
      (if (survivableFaces == Set()) qState.facesLeft else survivableFaces).oneOf()
    all {
      qState.protocol.holes == Set(DeathSavingThrow),
      qState' = deathSavingThrowFilledState(qState, roll)
        .with("facesLeft", qState.facesLeft.exclude(Set(roll))),
    }
  }
  action doStartNextBattle = all {
    qState.protocol.result == WResolved,
    qState.facesLeft != Set(),
    qState' = initialDeathSavingThrowState.with("facesLeft", qState.facesLeft),
  }
  action everyFaceStep = any {
    doDiscoverEndTurnDeathSavingThrow,
    doFillNextFace,
    doStartNextBattle,
    doStartActorTurnAfterDeath,
    doEndTurnPastDeadTarget,
  }

  action doRetryDiscover = all {
    qState.protocol.result == WInit,
    doDiscoverEndTurnDeathSavingThrow,
  }
  action doRetryReject = all {
    qState.protocol.result == WNeedsHoles,
    doRejectStaleDeathSavingThrow,
  }
  action doRetryAccept = all {
    qState.protocol.result == WInvalid(WInvalidFill),
    qState' = deathSavingThrowFilledState(qState, 5),
  }
  action retryStep = any { doRetryDiscover, doRetryReject, doRetryAccept }

  run staleFillRetry = init
    .then(doDiscoverEndTurnDeathSavingThrow)
    .then(doRejectStaleDeathSavingThrow)
    .then(all {
      qState.protocol.holes == Set(DeathSavingThrow),
      qState' = deathSavingThrowFilledState(qState, 5),
    })
    .then(all { assert(qState.currentTurnRole == targetTurnRole), qState' = qState })

}
