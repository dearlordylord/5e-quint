// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-demiplane-transport

module spellDemiplaneTransportExamples {
  import spellDemiplaneTransport.* from "./spell-demiplane-transport"

  pure val BANISHED: Creature = castingSave(false, false)

  run test_demiplane_transport_failed_save_takes_the_creature_away =
    all {
      assert(BANISHED == { place: HarmlessDemiplane, incapacitated: true }),
      assert(castingSave(true, false) == PRESENT),
    }

  run test_demiplane_transport_takes_a_creature_that_cannot_be_incapacitated =
    all {
      assert(castingSave(false, true).place == HarmlessDemiplane),
      assert(not(castingSave(false, true).incapacitated)),
      assert(not(canAct(castingSave(false, true)))),
    }

  run test_demiplane_transport_puts_the_creature_out_of_reach =
    all {
      assert(canBeTargeted(PRESENT)),
      assert(canAct(PRESENT)),
      assert(not(canBeTargeted(BANISHED))),
      assert(not(canAct(BANISHED))),
      assert(takesTurns(BANISHED)),
    }

  run test_demiplane_transport_early_end_returns_every_creature =
    all {
      assert(spellEnds(BANISHED, true, EndedEarly) == PRESENT),
      assert(spellEnds(BANISHED, false, EndedEarly) == PRESENT),
    }

  run test_demiplane_transport_full_duration_keeps_some_types_away = {
    val gone = spellEnds(BANISHED, true, LastedFullDuration)
    all {
      assert(spellEnds(BANISHED, false, LastedFullDuration) == PRESENT),
      assert(gone.place == AnotherPlane),
      assert(not(canBeTargeted(gone))),
      assert(not(canAct(gone))),
      assert(not(takesTurns(gone))),
    }
  }

  run test_demiplane_transport_end_leaves_a_creature_that_saved =
    assert(spellEnds(castingSave(true, false), true, LastedFullDuration) == PRESENT)
}
