// -*- mode: Bluespec; -*-

module turnStartLifecycleCoreExamples {
  import turnStartLifecycleCore.* from "./turn-start-lifecycle-core"

  pure val endTurnWithinRound: TurnStartEntry =
    EndTurn({ endingActor: "goblin", roundsEnded: 0 })

  pure val endTurnWrappingRound: TurnStartEntry =
    EndTurn({ endingActor: "goblin", roundsEnded: 1 })

  run test_the_opening_selects_a_participant_then_runs_the_shared_turn_start = {
    assert(
      turnBoundarySteps(BattleStart)
        == [SelectOpeningParticipant].concat(startingTurnSteps)
    )
  }

  run test_both_entries_reach_the_same_turn_start = {
    all {
      assert(
        turnBoundarySteps(endTurnWithinRound).slice(2, 4) == startingTurnSteps
      ),
      assert(
        turnBoundarySteps(endTurnWrappingRound).slice(2, 4)
          == startingTurnSteps
      ),
    }
  }

  run test_only_end_turn_finishes_an_outgoing_turn = {
    all {
      assert(
        not(turnBoundarySteps(BattleStart).foldl(false, (found, step) =>
          found or step == FinishOutgoingTurn
        ))
      ),
      assert(turnBoundarySteps(endTurnWithinRound)[0] == FinishOutgoingTurn),
    }
  }

  run test_round_durations_tick_when_end_turn_wraps_the_round = {
    all {
      assert(turnBoundarySteps(endTurnWithinRound).length() == 4),
      assert(
        turnBoundarySteps(endTurnWrappingRound)
          == [
            FinishOutgoingTurn,
            AdvanceToNextParticipant,
            PrepareStartingTurn,
            ResolveStartTurnOccurrences,
            TickRoundDurations,
          ]
      ),
    }
  }

  run test_death_and_leaving_pass_the_rest_of_the_turn_and_reach_the_shared_start = {
    val ending = { endingActor: "goblin", roundsEnded: 1 }
    val steps = [
      ExpirePassedTurnsEndTimings,
      AdvanceToNextParticipant,
      PrepareStartingTurn,
      ResolveStartTurnOccurrences,
      TickRoundDurations,
    ]
    all {
      assert(turnBoundarySteps(AfterActorDeath(ending)) == steps),
      assert(turnBoundarySteps(AfterActorLeft(ending)) == steps),
    }
  }

  run test_a_turn_that_passes_before_it_starts_leaves_its_round_to_count = {
    all {
      assert(roundsEndedByPassedTurn(0, false) == 0),
      assert(roundsEndedByPassedTurn(0, true) == 1),
      assert(roundsEndedByPassedTurn(1, false) == 1),
      assert(
        turnBoundarySteps(
          AfterActorLeft({ endingActor: "goblin", roundsEnded: roundsEndedByPassedTurn(1, true) })
        ).slice(4, 6) == [TickRoundDurations, TickRoundDurations]
      ),
    }
  }

  run test_a_pending_turn_start_admits_only_start_turn = {
    all {
      assert(subjectAdmitted(TurnStartPending, StartTurnSubject)),
      assert(not(subjectAdmitted(TurnStartPending, OtherSubject))),
      assert(subjectAdmitted(TurnStarted, OtherSubject)),
      assert(not(subjectAdmitted(TurnStarted, StartTurnSubject))),
    }
  }

  run test_a_turn_start_waiting_on_input_stays_pending = {
    all {
      assert(statusAfterTurnStart(false) == TurnStartPending),
      assert(statusAfterTurnStart(true) == TurnStarted),
    }
  }
}
