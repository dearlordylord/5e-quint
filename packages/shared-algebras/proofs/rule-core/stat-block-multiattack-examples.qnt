// -*- mode: Bluespec; -*-

module statBlockMultiattackExamples {
  import statBlockMultiattack.* from "./stat-block-multiattack"

  run test_multiattack_spends_one_attack_action_and_opens_dispatches = {
    val profile = {
      dispatchOccurrences: List(List(0), List(0), List(1)),
    }
    val activated = activateStatBlockMultiattack(
      initialStatBlockMultiattackState,
      profile,
      AllListedDispatches,
    )
    val firstDispatch = resolveStatBlockMultiattackDispatch(activated, 1)
    val secondDispatch = resolveStatBlockMultiattackDispatch(firstDispatch, 0)
    val thirdDispatch = resolveStatBlockMultiattackDispatch(secondDispatch, 0)
    all {
      assert(statBlockMultiattackPendingProcedureRefs(activated) == List(0, 0, 1)),
      assert(statBlockMultiattackDispatchResourceCount(activated) == 3),
      assert(statBlockMultiattackPendingProcedureRefs(firstDispatch) == List(0, 0)),
      assert(statBlockMultiattackPendingProcedureRefs(secondDispatch) == List(0)),
      assert(multiattackDispatchSubjectPermitted(activated, StatBlockMovementSubject)),
      assert(multiattackDispatchSubjectPermitted(firstDispatch, StatBlockMovementSubject)),
      assert(multiattackDispatchSubjectPermitted(secondDispatch, StatBlockMovementSubject)),
      assert(multiattackDispatchSubjectPermitted(activated, StatBlockDropProneSubject)),
      assert(multiattackDispatchSubjectPermitted(firstDispatch, StatBlockDropProneSubject)),
      assert(multiattackDispatchSubjectPermitted(secondDispatch, StatBlockDropProneSubject)),
      assert(not(multiattackDispatchSubjectPermitted(activated, StatBlockBonusActionSubject))),
      assert(not(statBlockMultiattackContinuationOpen(thirdDispatch))),
    }
  }

  run test_one_listed_dispatch_allows_choice_then_closes = {
    val profile = {
      dispatchOccurrences: List(List(0), List(0), List(1)),
    }
    val activated = activateStatBlockMultiattack(
      initialStatBlockMultiattackState,
      profile,
      OneListedDispatch,
    )
    val chosenNonFirstDispatch = resolveStatBlockMultiattackDispatch(activated, 1)
    all {
      assert(statBlockMultiattackPendingProcedureRefs(activated) == List(0, 0, 1)),
      assert(statBlockMultiattackDispatchResourceCount(activated) == 1),
      assert(not(statBlockMultiattackContinuationOpen(chosenNonFirstDispatch))),
      assert(chosenNonFirstDispatch == StatBlockMultiattackActionSpent),
    }
  }

  run test_choice_occurrences_consume_one_occurrence_per_chosen_attack = {
    // One Claw attack and two other attacks using Spine or Tail in any
    // combination.
    val profile = {
      dispatchOccurrences: List(List(0), List(1, 2), List(1, 2)),
    }
    val activated = activateStatBlockMultiattack(
      initialStatBlockMultiattackState,
      profile,
      AllListedDispatches,
    )
    val firstTail = resolveStatBlockMultiattackDispatch(activated, 2)
    val secondTail = resolveStatBlockMultiattackDispatch(firstTail, 2)
    val thirdTail = resolveStatBlockMultiattackDispatch(secondTail, 2)
    val claw = resolveStatBlockMultiattackDispatch(secondTail, 0)
    all {
      assert(statBlockMultiattackDispatchResourceCount(activated) == 3),
      assert(statBlockMultiattackPendingProcedureRefs(activated) == List(0, 1, 2, 1, 2)),
      assert(statBlockMultiattackPendingOccurrences(firstTail) == List(List(0), List(1, 2))),
      assert(statBlockMultiattackDispatchResourceCount(firstTail) == 2),
      assert(multiattackDispatchSubjectPermitted(
        firstTail,
        StatBlockDispatchProcedure({ procedureRef: 1 })
      )),
      assert(statBlockMultiattackPendingOccurrences(secondTail) == List(List(0))),
      assert(not(multiattackDispatchSubjectPermitted(
        secondTail,
        StatBlockDispatchProcedure({ procedureRef: 2 })
      ))),
      assert(thirdTail == secondTail),
      assert(claw == StatBlockMultiattackActionSpent),
    }
  }

  run test_overlapping_occurrences_are_not_a_legal_profile = all {
    assert(not(legalStatBlockMultiattackProfile({
      dispatchOccurrences: List(List(0), List(0, 1)),
    }))),
    assert(not(legalStatBlockMultiattackProfile({
      dispatchOccurrences: List(List(1, 0)),
    }))),
    assert(not(legalStatBlockMultiattackProfile({
      dispatchOccurrences: List(List()),
    }))),
    assert(
      activateStatBlockMultiattack(
        initialStatBlockMultiattackState,
        { dispatchOccurrences: List(List(0), List(0, 1)) },
        AllListedDispatches,
      ) == StatBlockMultiattackReadyToAct
    ),
  }

  run test_end_turn_closes_multiattack_dispatches = {
    val profile = {
      dispatchOccurrences: List(List(0), List(0)),
    }
    val activated = activateStatBlockMultiattack(
      initialStatBlockMultiattackState,
      profile,
      AllListedDispatches,
    )
    val ended = endStatBlockMultiattackTurn(activated)
    all {
      assert(statBlockMultiattackContinuationOpen(activated)),
      assert(not(statBlockMultiattackContinuationOpen(ended))),
      assert(ended == StatBlockMultiattackTurnEnded),
    }
  }
}
