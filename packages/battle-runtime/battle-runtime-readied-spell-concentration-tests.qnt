// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.CONCENTRATION_BREAK_TEARDOWN

module battleRuntimeReadiedSpellConcentrationTests {
  import battleRuntimeReadiedSpellConcentration.* from "./battle-runtime-readied-spell-concentration"

  run test_hold_becomes_the_concentration_of_a_spell_that_lasts = all {
    assert(concentrationAfterRelease(HoldsReadiedSpell, true) == SustainsReleasedSpell),
    assert(concentrationAfterRelease(HoldsReadiedSpell, false) == NoConcentration),
  }

  run test_concentration_lost_during_the_release_stays_lost = {
    val kept = concentrationAfterDamage(HoldsReadiedSpell, 36, true)
    val failed = concentrationAfterDamage(HoldsReadiedSpell, 36, false)
    val dropped = concentrationAfterDamage(HoldsReadiedSpell, 0, true)
    all {
      assert(concentrationAfterRelease(kept, true) == SustainsReleasedSpell),
      assert(concentrationAfterRelease(failed, true) == NoConcentration),
      assert(concentrationAfterRelease(dropped, true) == NoConcentration),
    }
  }
}
