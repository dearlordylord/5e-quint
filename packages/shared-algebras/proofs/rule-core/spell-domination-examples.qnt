// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-domination

module spellDominationExamples {
  import spellDomination.* from "./spell-domination"

  pure val dominated = cast(4, false)

  run test_a_failed_save_charms_and_a_success_does_not = all {
    assert(isCharmed(dominated)),
    assert(casterConcentrates(dominated)),
    assert(not(isCharmed(cast(4, true)))),
    assert(not(casterConcentrates(cast(4, true)))),
  }

  run test_only_the_save_against_the_cast_has_advantage = all {
    assert(saveHasAdvantage(AgainstTheCast, true)),
    assert(not(saveHasAdvantage(AgainstTheCast, false))),
    assert(not(saveHasAdvantage(AfterDamage, true))),
  }

  run test_damage_asks_for_a_save_that_ends_the_spell_on_a_success = all {
    assert(damageSaveAsked(dominated, 1)),
    assert(afterDamage(dominated, 1, true) == Free),
    assert(afterDamage(dominated, 1, false) == dominated),
  }

  run test_no_damage_asks_for_no_save = all {
    assert(not(damageSaveAsked(dominated, 0))),
    assert(afterDamage(dominated, 0, true) == dominated),
    assert(not(damageSaveAsked(Free, 1))),
  }

  run test_a_higher_slot_lasts_longer = all {
    assert(dominationMinutes(4) == 1),
    assert(dominationMinutes(5) == 10),
    assert(dominationMinutes(6) == 60),
    assert(dominationMinutes(7) == 480),
    assert(dominationMinutes(9) == 480),
  }

  run test_the_spell_ends_with_its_time_or_with_concentration = all {
    assert(isCharmed(afterMinutes(cast(5, false), 9))),
    assert(afterMinutes(cast(5, false), 10) == Free),
    assert(afterConcentrationEnds(cast(5, false)) == Free),
  }
}
