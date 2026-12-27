// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-suggested-activity

module spellSuggestedActivityExamples {
  import spellSuggestedActivity.* from "./spell-suggested-activity"

  pure val listener = { seenByCaster: true, deafened: false, hearsAndUnderstands: true }
  pure val pursuing = cast(false, false)

  run test_the_target_is_seen_and_hears_and_understands = all {
    assert(canBeAddressed(listener)),
    assert(not(canBeAddressed({ ...listener, seenByCaster: false }))),
    assert(not(canBeAddressed({ ...listener, deafened: true }))),
    assert(not(canBeAddressed({ ...listener, hearsAndUnderstands: false }))),
  }

  run test_a_failed_save_charms_while_the_caster_concentrates = all {
    assert(isCharmed(pursuing)),
    assert(casterConcentrates(pursuing)),
  }

  run test_a_success_or_an_immunity_ends_the_spell = all {
    assert(cast(true, false) == Free),
    assert(cast(false, true) == Free),
    assert(not(casterConcentrates(Free))),
  }

  run test_damage_from_the_casters_side_ends_the_spell = all {
    assert(afterDamage(pursuing, Caster, 1) == Free),
    assert(afterDamage(pursuing, AllyOfCaster, 1) == Free),
    assert(afterDamage(pursuing, AnyoneElse, 1) == pursuing),
    assert(afterDamage(pursuing, Caster, 0) == pursuing),
  }

  run test_the_completed_activity_ends_the_spell = all {
    assert(afterActivity(pursuing, true) == Free),
    assert(afterActivity(pursuing, false) == pursuing),
  }

  run test_dispel_magic_ends_it_with_the_slot_or_with_a_check = all {
    assert(afterDispel(pursuing, 2, 3, 1) == Free),
    assert(afterDispel(pursuing, 5, 3, 14) == pursuing),
    assert(afterDispel(pursuing, 5, 3, 15) == Free),
    assert(afterDispel(pursuing, 5, 5, 1) == Free),
  }

  run test_the_spell_ends_with_its_time = all {
    assert(isCharmed(afterMinutes(pursuing, 479))),
    assert(afterMinutes(pursuing, 480) == Free),
  }
}
