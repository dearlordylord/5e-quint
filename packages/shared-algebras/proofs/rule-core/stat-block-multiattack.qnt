// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: qnt-owner stat-block.multiattack
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.SLOW_MULTIATTACK_ATTACK_CAP BATTLE.STAT_BLOCK.MULTIATTACK

module statBlockMultiattack {
  type StatBlockProcedureRef = int

  type StatBlockDispatchSubject =
    | StatBlockDispatchProcedure({ procedureRef: StatBlockProcedureRef })
    // Includes spending movement to right yourself under Prone.
    | StatBlockMovementSubject
    | StatBlockDropProneSubject
    | StatBlockEndTurnSubject
    | StatBlockBonusActionSubject
    | StatBlockOrdinaryActionSubject

  // One entry per dispatch occurrence. A single-ref occurrence names a fixed
  // attack; a longer one lists the attacks the creature may choose between for
  // that occurrence ("using X or Y in any combination"). Distinct occurrences
  // are equal or share no procedure, so the occurrence a dispatch consumes is
  // determined by the procedure it uses.
  type StatBlockMultiattackProfile = {
    dispatchOccurrences: List[List[StatBlockProcedureRef]],
  }

  type StatBlockMultiattackDispatchAllowance =
    | AllListedDispatches
    | OneListedDispatch

  type StatBlockMultiattackState =
    | StatBlockMultiattackReadyToAct
    | StatBlockMultiattackActionSpent
    | StatBlockMultiattackTurnEnded
    | StatBlockMultiattackDispatching({
        pendingOccurrences: List[List[StatBlockProcedureRef]],
        allowance: StatBlockMultiattackDispatchAllowance,
      })

  pure def initialStatBlockMultiattackState: StatBlockMultiattackState =
    StatBlockMultiattackReadyToAct

  pure def legalStatBlockProcedureRefs(procedureRefs: List[StatBlockProcedureRef]): bool =
    procedureRefs.foldl(true, (legal, procedureRef) => legal and procedureRef >= 0)

  pure def statBlockProcedureRefsContain(
    procedureRefs: List[StatBlockProcedureRef],
    procedureRef: StatBlockProcedureRef
  ): bool =
    procedureRefs.foldl(false, (found, candidate) => found or candidate == procedureRef)

  pure def strictlyIncreasingStatBlockProcedureRefs(
    procedureRefs: List[StatBlockProcedureRef]
  ): bool =
    procedureRefs.foldl(
      { increasing: true, started: false, previous: 0 },
      (acc, procedureRef) => {
        increasing: acc.increasing and (not(acc.started) or acc.previous < procedureRef),
        started: true,
        previous: procedureRef,
      }
    ).increasing

  pure def legalStatBlockMultiattackOccurrence(
    occurrence: List[StatBlockProcedureRef]
  ): bool = all {
    occurrence.length() >= 1,
    legalStatBlockProcedureRefs(occurrence),
    strictlyIncreasingStatBlockProcedureRefs(occurrence),
  }

  pure def statBlockMultiattackOccurrencesDisjoint(
    left: List[StatBlockProcedureRef],
    right: List[StatBlockProcedureRef]
  ): bool =
    left.foldl(true, (disjoint, procedureRef) =>
      disjoint and not(statBlockProcedureRefsContain(right, procedureRef))
    )

  pure def legalStatBlockMultiattackOccurrences(
    occurrences: List[List[StatBlockProcedureRef]]
  ): bool = all {
    occurrences.foldl(true, (legal, occurrence) =>
      legal and legalStatBlockMultiattackOccurrence(occurrence)
    ),
    occurrences.foldl(true, (legal, left) =>
      legal and occurrences.foldl(true, (comparable, right) =>
        comparable and (
          left == right or statBlockMultiattackOccurrencesDisjoint(left, right)
        )
      )
    ),
  }

  pure def legalStatBlockMultiattackProfile(profile: StatBlockMultiattackProfile): bool = all {
    profile.dispatchOccurrences.length() >= 1,
    legalStatBlockMultiattackOccurrences(profile.dispatchOccurrences),
  }

  // One fixed occurrence per procedure ref.
  pure def fixedStatBlockMultiattackOccurrences(
    procedureRefs: List[StatBlockProcedureRef]
  ): List[List[StatBlockProcedureRef]] =
    procedureRefs.foldl(List(), (occurrences, procedureRef) =>
      occurrences.append(List(procedureRef))
    )

  pure def flattenStatBlockMultiattackOccurrences(
    occurrences: List[List[StatBlockProcedureRef]]
  ): List[StatBlockProcedureRef] =
    occurrences.foldl(List(), (flattened, occurrence) => flattened.concat(occurrence))

  pure def legalStatBlockMultiattackState(state: StatBlockMultiattackState): bool = all {
    match state {
      | StatBlockMultiattackReadyToAct => true
      | StatBlockMultiattackActionSpent => true
      | StatBlockMultiattackTurnEnded => true
      | StatBlockMultiattackDispatching(active) => all {
          active.pendingOccurrences.length() > 0,
          legalStatBlockMultiattackOccurrences(active.pendingOccurrences),
        }
    },
  }

  pure def statBlockMultiattackContinuationOpen(state: StatBlockMultiattackState): bool =
    match state {
      | StatBlockMultiattackReadyToAct => false
      | StatBlockMultiattackActionSpent => false
      | StatBlockMultiattackTurnEnded => false
      | StatBlockMultiattackDispatching(_) => true
    }

  pure def statBlockMultiattackPendingOccurrences(
    state: StatBlockMultiattackState
  ): List[List[StatBlockProcedureRef]] =
    match state {
      | StatBlockMultiattackReadyToAct => List()
      | StatBlockMultiattackActionSpent => List()
      | StatBlockMultiattackTurnEnded => List()
      | StatBlockMultiattackDispatching(active) => active.pendingOccurrences
    }

  pure def statBlockMultiattackPendingProcedureRefs(
    state: StatBlockMultiattackState
  ): List[StatBlockProcedureRef] =
    flattenStatBlockMultiattackOccurrences(statBlockMultiattackPendingOccurrences(state))

  pure def statBlockMultiattackDispatchResourceCount(
    state: StatBlockMultiattackState
  ): int =
    match state {
      | StatBlockMultiattackReadyToAct => 0
      | StatBlockMultiattackActionSpent => 0
      | StatBlockMultiattackTurnEnded => 0
      | StatBlockMultiattackDispatching(active) =>
          if (active.allowance == OneListedDispatch) 1
          else active.pendingOccurrences.length()
    }

  pure def statBlockMultiattackOccurrencesContain(
    occurrences: List[List[StatBlockProcedureRef]],
    procedureRef: StatBlockProcedureRef
  ): bool =
    occurrences.foldl(false, (found, occurrence) =>
      found or statBlockProcedureRefsContain(occurrence, procedureRef)
    )

  // Removes the first pending occurrence that offers the procedure.
  pure def removeFirstStatBlockMultiattackOccurrence(
    occurrences: List[List[StatBlockProcedureRef]],
    procedureRef: StatBlockProcedureRef
  ): List[List[StatBlockProcedureRef]] =
    occurrences.foldl(
      { removed: false, remaining: List() },
      (acc, candidate) =>
        if (not(acc.removed) and statBlockProcedureRefsContain(candidate, procedureRef)) {
          removed: true,
          remaining: acc.remaining,
        } else {
          removed: acc.removed,
          remaining: acc.remaining.append(candidate),
        }
    ).remaining

  pure def multiattackDispatchSubjectPermitted(
    state: StatBlockMultiattackState,
    subject: StatBlockDispatchSubject
  ): bool =
    if (not(statBlockMultiattackContinuationOpen(state))) true
    else match subject {
      | StatBlockMovementSubject => true
      | StatBlockDropProneSubject => true
      | StatBlockEndTurnSubject => true
      | StatBlockDispatchProcedure(v) =>
        statBlockProcedureRefsContain(
          statBlockMultiattackPendingProcedureRefs(state),
          v.procedureRef
        )
      | _ => false
    }

  pure def activateStatBlockMultiattack(
    state: StatBlockMultiattackState,
    profile: StatBlockMultiattackProfile,
    allowance: StatBlockMultiattackDispatchAllowance,
  ): StatBlockMultiattackState =
    match state {
      | StatBlockMultiattackReadyToAct => {
          if (not(legalStatBlockMultiattackProfile(profile))) state
          else StatBlockMultiattackDispatching({
            pendingOccurrences: profile.dispatchOccurrences,
            allowance: allowance,
          })
        }
      | StatBlockMultiattackActionSpent => state
      | StatBlockMultiattackTurnEnded => state
      | StatBlockMultiattackDispatching(_) => state
    }

  pure def resolveStatBlockMultiattackDispatch(
    state: StatBlockMultiattackState,
    procedureRef: StatBlockProcedureRef
  ): StatBlockMultiattackState = match state {
    | StatBlockMultiattackReadyToAct => state
    | StatBlockMultiattackActionSpent => state
    | StatBlockMultiattackTurnEnded => state
    | StatBlockMultiattackDispatching(active) => {
        if (not(statBlockMultiattackOccurrencesContain(active.pendingOccurrences, procedureRef)))
          state
        else if (active.allowance == OneListedDispatch)
          StatBlockMultiattackActionSpent
        else {
          val remaining = removeFirstStatBlockMultiattackOccurrence(
            active.pendingOccurrences,
            procedureRef
          )
          if (remaining.length() == 0)
            StatBlockMultiattackActionSpent
          else StatBlockMultiattackDispatching({
            pendingOccurrences: remaining,
            allowance: active.allowance,
          })
        }
      }
  }

  pure def endStatBlockMultiattackTurn(
    state: StatBlockMultiattackState
  ): StatBlockMultiattackState =
    StatBlockMultiattackTurnEnded
}
