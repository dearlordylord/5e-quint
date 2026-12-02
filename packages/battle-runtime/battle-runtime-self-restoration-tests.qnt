// -*- mode: Bluespec; -*-

// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.self-restoration-end-turn
module battleRuntimeSelfRestorationTests {
  import battleRuntimeSelfRestoration.* from "./battle-runtime-self-restoration"

  pure val outgoing = { actor: 1, round: 2 }
  pure val present = Set(RestorableCharmed, RestorableFrightened, RestorablePoisoned)

  run test_self_restoration_removes_one_current_condition_or_declines = all {
    assert(settleSelfRestoration(true, 1, outgoing, outgoing, UnsettledRestoration, present, RemoveCondition(RestorablePoisoned))
      == SettledRestoration(Set(RestorableCharmed, RestorableFrightened))),
    assert(settleSelfRestoration(true, 1, outgoing, outgoing, UnsettledRestoration, present, DeclineRestoration)
      == SettledRestoration(present)),
    assert(settleSelfRestoration(true, 1, outgoing, outgoing, UnsettledRestoration, Set(RestorableCharmed), RemoveCondition(RestorablePoisoned))
      == RejectedRestoration),
  }

  run test_self_restoration_requires_ownership_and_current_outgoing_turn = all {
    assert(selfRestorationOffered(true, 1, outgoing, present)),
    assert(not(selfRestorationOffered(false, 1, outgoing, present))),
    assert(not(selfRestorationOffered(true, 2, outgoing, present))),
    assert(not(selfRestorationOffered(true, 1, outgoing, Set()))),
    assert(settleSelfRestoration(true, 1, outgoing, outgoing, AlreadySettledRestoration, present, DeclineRestoration)
      == RejectedRestoration),
    assert(settleSelfRestoration(true, 1, outgoing, { ...outgoing, round: 3 }, UnsettledRestoration, present, RemoveCondition(RestorablePoisoned))
      == RejectedRestoration),
  }
}
