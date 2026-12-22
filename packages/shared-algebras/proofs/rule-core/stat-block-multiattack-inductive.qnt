// -*- mode: Bluespec; -*-
// RAW-COVERAGE: verification-owner:qnt-proof RAW-STAT-BLOCK-MULTIATTACK-001
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof stat-block.multiattack

module statBlockMultiattackInductive {
  import statBlockMultiattack.* from "./stat-block-multiattack"

  type MultiattackProofPhase =
    | ProofReadyToAct
    | ProofActionSpent
    | ProofTurnEnded
    | ProofDispatching

  var qPhase: MultiattackProofPhase
  var qPendingOccurrences: List[List[StatBlockProcedureRef]]
  var qDispatchAllowance: StatBlockMultiattackDispatchAllowance

  pure def qProcedureRefDomain: Set[StatBlockProcedureRef] = 0.to(2)

  // Fixed occurrences of each procedure and one choice between procedures 1
  // and 2, the occurrences the two profiles below can leave pending.
  pure def qOccurrenceDomain: Set[List[StatBlockProcedureRef]] =
    Set(List(0), List(1), List(1, 2))

  pure def qPendingOccurrencesDomain: Set[List[List[StatBlockProcedureRef]]] =
    Set(List())
      .union(qOccurrenceDomain.map(first => List(first)))
      .union(
        qOccurrenceDomain
          .map(first => qOccurrenceDomain.map(second => List(first, second)))
          .flatten()
      )
      .union(
        qOccurrenceDomain
          .map(first =>
            qOccurrenceDomain
              .map(second =>
                qOccurrenceDomain.map(third => List(first, second, third))
              )
              .flatten()
          )
          .flatten()
      )

  pure def qProfileDomain: Set[StatBlockMultiattackProfile] = Set(
    { dispatchOccurrences: List(List(0), List(0), List(1)) },
    { dispatchOccurrences: List(List(0), List(1, 2), List(1, 2)) },
  )

  pure def qState: StatBlockMultiattackState =
    if (qPhase == ProofReadyToAct) StatBlockMultiattackReadyToAct
    else if (qPhase == ProofActionSpent) StatBlockMultiattackActionSpent
    else if (qPhase == ProofTurnEnded) StatBlockMultiattackTurnEnded
    else StatBlockMultiattackDispatching({
      pendingOccurrences: qPendingOccurrences,
      allowance: qDispatchAllowance,
    })

  action recordState(state: StatBlockMultiattackState): bool = match state {
    | StatBlockMultiattackReadyToAct => all {
        qPhase' = ProofReadyToAct,
        qPendingOccurrences' = List(),
        qDispatchAllowance' = AllListedDispatches,
      }
    | StatBlockMultiattackActionSpent => all {
        qPhase' = ProofActionSpent,
        qPendingOccurrences' = List(),
        qDispatchAllowance' = AllListedDispatches,
      }
    | StatBlockMultiattackTurnEnded => all {
        qPhase' = ProofTurnEnded,
        qPendingOccurrences' = List(),
        qDispatchAllowance' = AllListedDispatches,
      }
    | StatBlockMultiattackDispatching(active) => all {
        qPhase' = ProofDispatching,
        qPendingOccurrences' = active.pendingOccurrences,
        qDispatchAllowance' = active.allowance,
      }
  }

  action init = all { recordState(initialStatBlockMultiattackState) }

  action doActivate = {
    nondet profile = qProfileDomain.oneOf()
    nondet allowance = Set(AllListedDispatches, OneListedDispatch).oneOf()
    all { recordState(activateStatBlockMultiattack(qState, profile, allowance)) }
  }

  action doDispatch = {
    nondet procedureRef = qProcedureRefDomain.oneOf()
    all { recordState(resolveStatBlockMultiattackDispatch(qState, procedureRef)) }
  }

  action doEndTurn = all { recordState(endStatBlockMultiattackTurn(qState)) }
  action step = any { doActivate, doDispatch, doEndTurn }

  val invariant = all {
    qPhase.in(Set(ProofReadyToAct, ProofActionSpent, ProofTurnEnded, ProofDispatching)),
    qPendingOccurrences.in(qPendingOccurrencesDomain),
    qDispatchAllowance.in(Set(AllListedDispatches, OneListedDispatch)),
    (qPhase == ProofDispatching) implies qPendingOccurrences.length() > 0,
    (qPhase != ProofDispatching) implies qPendingOccurrences == List(),
    legalStatBlockMultiattackState(qState),
  }
}
