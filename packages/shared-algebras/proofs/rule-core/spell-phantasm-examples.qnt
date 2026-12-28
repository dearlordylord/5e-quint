// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-phantasm

module spellPhantasmExamples {
  import spellPhantasm.* from "./spell-phantasm"

  pure val caster = 1
  pure val target = 2
  pure val otherCaster = 3
  pure val saveDc = 13

  pure def castBy(creature: int): Phantasm =
    { spellCombiningKey: "phantasmal_force", caster: creature, dealtDamage: false }
  pure def at(distanceFeet: int): PhantasmPlace = { dangerous: true, distanceFeet: distanceFeet }

  run test_a_failed_save_puts_the_phantasm_on_the_target = all {
    assert(afterCasting([], castBy(caster), false) == [castBy(caster)]),
    assert(perceives([castBy(caster)], 0, false)),
    assert(afterCasting([], castBy(caster), true) == []),
  }

  run test_a_study_check_that_meets_the_dc_ends_the_spell = all {
    assert(afterStudy([castBy(caster)], 0, saveDc, saveDc) == []),
    assert(afterStudy([castBy(caster)], 0, saveDc - 1, saveDc) == [castBy(caster)]),
    assert(afterStudy([castBy(otherCaster), castBy(caster)], 1, saveDc, saveDc) == [castBy(otherCaster)]),
  }

  run test_a_dangerous_phantasm_reaches_five_feet = all {
    assert(0.to(5).forall(feet => canDealDamage([castBy(caster)], 0, false, caster, at(feet)))),
    assert(not(canDealDamage([castBy(caster)], 0, false, caster, at(6)))),
    assert(not(canDealDamage([castBy(caster)], 0, false, caster, at(0).with("dangerous", false)))),
  }

  run test_damage_comes_once_on_each_of_the_casters_turns = {
    val dealt = afterDamage([castBy(caster)], 0)
    all {
      assert(not(canDealDamage([castBy(caster)], 0, false, target, at(0)))),
      assert(not(canDealDamage(dealt, 0, false, caster, at(0)))),
      assert(not(canDealDamage(afterTurnStartOf(dealt, target), 0, false, caster, at(0)))),
      assert(canDealDamage(afterTurnStartOf(dealt, caster), 0, false, caster, at(0))),
    }
  }

  run test_the_most_recent_casting_of_one_spell_applies = {
    val both = [castBy(caster), castBy(otherCaster)]
    all {
      assert(not(perceives(both, 0, false))),
      assert(perceives(both, 1, false)),
      assert(not(canDealDamage(both, 0, false, caster, at(0)))),
      assert(canDealDamage(both, 1, false, otherCaster, at(0))),
      assert(perceives(both.replaceAt(1, castBy(otherCaster).with("spellCombiningKey", "another_phantasm")), 0, false)),
    }
  }

  run test_suppressed_magic_shows_no_phantasm = all {
    assert(not(perceives([castBy(caster)], 0, true))),
    assert(not(canDealDamage([castBy(caster)], 0, true, caster, at(0)))),
  }
}
