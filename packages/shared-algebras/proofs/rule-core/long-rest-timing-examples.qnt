// -*- mode: Bluespec; -*-

module longRestTimingExamples {
  import longRestTiming.* from "./long-rest-timing"

  pure val hourTicks = 600

  run test_trance_shortens_long_rest_only_when_used_and_earned = all {
    assert(admitLongRestTiming(OrdinaryLongRest, false, hourTicks) ==
      LongRestTimingAdmitted(4800)),
    assert(admitLongRestTiming(OrdinaryLongRest, true, hourTicks) ==
      LongRestTimingAdmitted(4800)),
    assert(admitLongRestTiming(TrancelikeMeditation, false, hourTicks) ==
      EarnedTranceRequired),
    assert(admitLongRestTiming(TrancelikeMeditation, true, hourTicks) ==
      LongRestTimingAdmitted(2400)),
  }

  run test_interruption_adds_one_hour_to_each_admitted_method = {
    val ordinary = admitLongRestTiming(OrdinaryLongRest, false, hourTicks)
    val trance = admitLongRestTiming(TrancelikeMeditation, true, hourTicks)
    val ordinaryResumes = match ordinary {
      | LongRestTimingAdmitted(required) =>
          longRestRequiredTicksAfterInterruption(required, hourTicks) == 5400
      | EarnedTranceRequired => false
    }
    val tranceResumes = match trance {
      | LongRestTimingAdmitted(required) =>
          longRestRequiredTicksAfterInterruption(required, hourTicks) == 3000
      | EarnedTranceRequired => false
    }
    all {
      assert(ordinaryResumes),
      assert(tranceResumes),
    }
  }
}
