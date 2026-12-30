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

  // The start-turn Death Saving Throw, and the check that first aid takes.
  type Hole = | DeathSavingThrow | FirstAidCheck

  // What the table is asked about first aid: the check, its roll mode, and how
  // near the helper has to be.
  type FirstAidQuestion =
    | NoFirstAidQuestion
    | FirstAidQuestionAsked({
        ability: str,
        skill: str,
        dc: int,
        advantage: bool,
        helperWithinFeet: int,
      })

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
    actionSpent: bool,
    // The Advantage that another creature's Help gives the actor's next
    // Wisdom (Medicine) check.
    helpAdvantageLeft: bool,
    firstAidQuestion: FirstAidQuestion,
    // The faces that everyFaceStep has not rolled yet. The driver does not see them.
    facesLeft: Set[int],
    // The first aid that firstAidStep has not given yet, as the target's Hit Points
    // and the check's total. The driver does not see it.
    firstAidLeft: Set[(int, int)],
  }

  var qState: DeathSavingThrowWitnessState

  pure val actorTurnRole: str = "actor"
  pure val targetTurnRole: str = "target"

  // SRD 5.2.1 "Death Saving Throws": both sides of each edge between natural 1
  // (two failures), 2-9 (failure), 10-19 (success), and natural 20 (1 HP).
  pure val deathSavingThrowFaces: Set[int] = Set(1, 2, 9, 10, 19, 20)

  // SRD 5.2.1 playing-the-game.md, "Stabilizing a Character" and "Knocking Out a
  // Creature": a DC 10 Wisdom (Medicine) check. Both sides of its edge.
  pure val firstAidCheckTotals: Set[int] = Set(9, 10)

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
    actionSpent: false,
    helpAdvantageLeft: false,
    firstAidQuestion: NoFirstAidQuestion,
    facesLeft: deathSavingThrowFaces,
    firstAidLeft: tuples(Set(0, 1), firstAidCheckTotals),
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

  // The target knocked out instead: Unconscious at 1 Hit Point, so it makes no
  // Death Saving Throws.
  pure val knockedOutTargetState: DeathSavingThrowWitnessState =
    initialDeathSavingThrowState
      .with("targetHp", 1)
      .with("targetDeathSuccesses", 0)
      .with("targetDeathFailures", 0)

  // playing-the-game.md:1245: "a successful DC 10 Wisdom (Medicine) check", and
  // the same check at :1205. The 5 feet are ASSUMPTIONS A221.
  pure def askedFirstAid(state: DeathSavingThrowWitnessState): FirstAidQuestion =
    FirstAidQuestionAsked({
      ability: "wis",
      skill: "medicine",
      dc: 10,
      advantage: state.helpAdvantageLeft,
      helperWithinFeet: 5,
    })

  // "You can take the Help action": a check takes the action, also when it fails.
  // It uses up the Help that gave it Advantage (rules-glossary.md, Help).
  // A failed check changes nothing for the target. A successful one makes the dying target
  // Stable, still Unconscious at 0 Hit Points, and wakes the knocked-out one.
  pure def firstAidState(
    state: DeathSavingThrowWitnessState,
    total: int,
  ): DeathSavingThrowWitnessState = {
    val resolved = state
      .with("protocol", witnessResolved(DeathSavingThrow))
      .with("actionSpent", true)
      .with("helpAdvantageLeft", false)
      .with("firstAidQuestion", NoFirstAidQuestion)
    if (total < 10) resolved
    else if (state.targetHp == 0)
      resolved
        .with("targetStable", true)
        .with("targetDeathSuccesses", 0)
        .with("targetDeathFailures", 0)
    else resolved.with("targetUnconscious", false)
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

  // The actor asks for the check, answers it without the table's 5 feet, which is
  // refused and costs nothing, and gives first aid. Then it ends its turn, which asks
  // for a Death Saving Throw only if the target is still dying. One battle for
  // each target and total, so that every trace plays all four.
  pure val firstAidBattle: DeathSavingThrowWitnessState =
    initialDeathSavingThrowState.with("helpAdvantageLeft", true)
  action firstAidInit = all {
    qState' = firstAidBattle,
  }
  action doKnockOutTargetInstead = all {
    qState.protocol.result == WInit,
    qState.targetHp == 0,
    qState.firstAidLeft.exists(((targetHp, _)) => targetHp == 1),
    qState' = knockedOutTargetState
      .with("helpAdvantageLeft", true)
      .with("firstAidLeft", qState.firstAidLeft),
  }
  action doAskFirstAid = all {
    qState.protocol.result == WInit,
    qState.firstAidLeft.exists(((targetHp, _)) => targetHp == qState.targetHp),
    qState' = qState
      .with("firstAidQuestion", askedFirstAid(qState))
      .with("protocol", witnessNeedsHoles(Set(FirstAidCheck))),
  }
  action doRefuseFirstAidWithoutReach = all {
    qState.protocol.result == WNeedsHoles,
    qState.protocol.holes == Set(FirstAidCheck),
    qState' = qState.with(
      "protocol", witnessInvalidWithHoles(Set(FirstAidCheck), WInvalidFill)
    ),
  }
  action doGiveFirstAid = {
    val totalsLeft =
      firstAidCheckTotals.filter(total => qState.firstAidLeft.contains((qState.targetHp, total)))
    nondet total = totalsLeft.oneOf()
    all {
      qState.protocol.result == WInvalid(WInvalidFill),
      qState' = firstAidState(qState, total)
        .with("firstAidLeft", qState.firstAidLeft.exclude(Set((qState.targetHp, total)))),
    }
  }
  action doEndTurnBeforeDyingTarget = all {
    qState.protocol.result == WResolved,
    qState.targetHp == 0,
    not(qState.targetStable),
    doDiscoverEndTurnDeathSavingThrow,
  }
  action doEndTurnWithoutDeathSavingThrow = all {
    qState.protocol.result == WResolved,
    qState.currentTurnRole == actorTurnRole,
    qState.targetHp > 0 or qState.targetStable,
    qState' = qState.with("currentTurnRole", targetTurnRole).with("actionSpent", false),
  }
  action doStartNextFirstAidBattle = all {
    qState.currentTurnRole == targetTurnRole
      or qState.protocol.holes == Set(DeathSavingThrow),
    qState.firstAidLeft != Set(),
    qState' = firstAidBattle.with("firstAidLeft", qState.firstAidLeft),
  }
  action firstAidStep = any {
    doKnockOutTargetInstead,
    doAskFirstAid,
    doRefuseFirstAidWithoutReach,
    doGiveFirstAid,
    doEndTurnBeforeDyingTarget,
    doEndTurnWithoutDeathSavingThrow,
    doStartNextFirstAidBattle,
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
