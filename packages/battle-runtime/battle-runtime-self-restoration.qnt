// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.SELF_RESTORATION_END_TURN
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.self-restoration-end-turn

module battleRuntimeSelfRestoration {
  // .references/srd-5.2.1/classes.md:5226–5230.
  // This models the Battle choice and leaves food and drink with the Sheet's
  // survival-rule projection.
  type RestorableCondition = RestorableCharmed | RestorableFrightened | RestorablePoisoned
  type SourceTurn = { actor: int, round: int }
  type SelfRestorationChoice = DeclineRestoration | RemoveCondition(RestorableCondition)
  type RestorationElectionState = UnsettledRestoration | AlreadySettledRestoration
  type EndTurnRestorationOutcome = RejectedRestoration | SettledRestoration(Set[RestorableCondition])

  pure def selfRestorationOffered(
    ownsFeature: bool, owner: int, outgoing: SourceTurn,
    present: Set[RestorableCondition]
  ): bool = ownsFeature and owner == outgoing.actor and present != Set()

  pure def settleSelfRestoration(
    ownsFeature: bool, owner: int, issued: SourceTurn, outgoing: SourceTurn,
    election: RestorationElectionState,
    present: Set[RestorableCondition], choice: SelfRestorationChoice
  ): EndTurnRestorationOutcome =
    if (election == AlreadySettledRestoration
        or issued != outgoing
        or not(selfRestorationOffered(ownsFeature, owner, outgoing, present)))
      RejectedRestoration
    else
      match choice {
        | DeclineRestoration => SettledRestoration(present)
        | RemoveCondition(condition) =>
            if (present.contains(condition))
              SettledRestoration(present.exclude(Set(condition)))
            else RejectedRestoration
      }
}
