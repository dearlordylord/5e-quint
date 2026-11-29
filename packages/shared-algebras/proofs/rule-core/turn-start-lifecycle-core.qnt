// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.COMPOSITION.SHARED_TURN_START

module turnStartLifecycleCore {
  // RAW anchors:
  // - playing-the-game.md: Combat, step 3: Take Turns. "Each participant in
  //   the battle takes a turn in Initiative order."
  // - playing-the-game.md: Death Saving Throws. "Whenever you start your turn
  //   with 0 Hit Points, you must make a Death Saving Throw".
  // - classes.md: Champion, Level 10: Heroic Warrior. "whenever you start
  //   your turn without it."
  // - rules-glossary.md: Simultaneous Effects. "if two effects occur at the
  //   start of a player character's turn, the player decides which of the
  //   effects happens first."
  // Every living participant uses the same turn-start procedure. In A73
  // opening selects the first living participant. If a participant dies
  // during a turn, the remainder passes without further choices. Either
  // advance from an existing turn can wrap the round.

  type TurnStartEntry =
    | BattleStart
    | EndTurn(EndingTurn)
    | AfterActorDeath(EndingTurn)

  type EndingTurn = {
    endingActor: str,
    roundWraps: bool,
  }

  type TurnBoundaryStep =
    | SelectOpeningParticipant
    | FinishOutgoingTurn
    | ExpireDeadActorsEndTurnTimings
    | AdvanceToNextParticipant
    | PrepareStartingTurn
    | ResolveStartTurnOccurrences
    | TickRoundDurations

  type TurnStartStatus =
    | TurnStartPending
    | TurnStarted

  type BattleSubjectKind =
    | StartTurnSubject
    | OtherSubject

  /** The procedure every turn start runs, whatever reached it. */
  pure val startingTurnSteps: List[TurnBoundaryStep] = [
    PrepareStartingTurn,
    ResolveStartTurnOccurrences,
  ]

  pure def turnBoundarySteps(entry: TurnStartEntry): List[TurnBoundaryStep] =
    match entry {
      | BattleStart => [SelectOpeningParticipant].concat(startingTurnSteps)
      | EndTurn(ending) =>
        [FinishOutgoingTurn].concat(nextLivingTurnSteps(ending.roundWraps))
      | AfterActorDeath(ending) =>
        [ExpireDeadActorsEndTurnTimings].concat(nextLivingTurnSteps(ending.roundWraps))
    }

  pure def nextLivingTurnSteps(roundWraps: bool): List[TurnBoundaryStep] =
    [AdvanceToNextParticipant]
      .concat(startingTurnSteps)
      .concat(if (roundWraps) [TickRoundDurations] else [])

  /** While a turn start is pending, it is the only subject the battle admits. */
  pure def subjectAdmitted(
    status: TurnStartStatus,
    subject: BattleSubjectKind,
  ): bool =
    match status {
      | TurnStartPending => subject == StartTurnSubject
      | TurnStarted => subject == OtherSubject
    }

  /** A turn start that resolves leaves the turn started. */
  pure def statusAfterTurnStart(resolved: bool): TurnStartStatus =
    if (resolved) TurnStarted else TurnStartPending
}
