// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-mist-cloud-form

module spellMistCloudFormExamples {
  import speedCollectorCore.* from "./speed-collector-core"
  import spellMistCloudForm.* from "./spell-mist-cloud-form"

  // A fast creature in armor it isn't strong enough for.
  pure val ARMORED: SpeedCircumstances = {
    ordinarySpeed: 30,
    deltas: [10],
    modifiers: [],
    wearingArmor: true,
    strengthScore: 10,
    armorStrengthRequirement: 13,
    ratios: [],
    speedZero: false,
    exhaustionLevel: 0,
  }

  pure def mistSpeed(c: SpeedCircumstances): int =
    creatureSpeed(mistSpeedCircumstances(c, []))

  run test_mist_flies_ten_feet =
    all {
      assert(creatureSpeed(ARMORED) == 30),
      assert(mistSpeed(ARMORED) == 10),
      assert(mistSpeed({ ...ARMORED, ordinarySpeed: 60 }) == 10),
    }

  run test_mist_speed_follows_changes_for_a_time = {
    val doubled = { change: RatioChange({ numerator: 2, denominator: 1 }), overlap: SameSpell("haste") }
    all {
      assert(mistSpeed({ ...ARMORED, modifiers: [doubled] }) == 20),
      assert(mistSpeed({ ...ARMORED, ratios: [{ numerator: 1, denominator: 2 }] }) == 5),
      assert(mistSpeed({ ...ARMORED, exhaustionLevel: 1 }) == 5),
      assert(mistSpeed({ ...ARMORED, speedZero: true }) == 0),
      assert(creatureSpeed(mistSpeedCircumstances(ARMORED, [10])) == 20),
    }
  }

  run test_mist_cannot_attack_cast_or_handle_objects =
    all {
      assert(Set(Attack, CastSpell, HandleObject, MoveOtherwise).forall(a =>
        canDo(false, a) and not(canDo(true, a)))),
      assert(Set(Fly, OtherActivity("dodge"), OtherActivity("hide")).forall(a =>
        canDo(true, a))),
      assert(canDo(true, EndOwnForm)),
      assert(not(canDo(false, EndOwnForm))),
    }

  run test_mist_goes_on_with_earlier_spells =
    all {
      assert(canDo(true, ContinueSpell({ makesAttack: false, handlesObject: false }))),
      assert(not(canDo(true, ContinueSpell({ makesAttack: true, handlesObject: false })))),
      assert(not(canDo(true, ContinueSpell({ makesAttack: false, handlesObject: true })))),
      assert(canDo(false, ContinueSpell({ makesAttack: true, handlesObject: true }))),
    }

  run test_mist_ends_on_one_target = {
    val both = castingOn(Set("fighter", "wizard"))
    val one = { misty: Set("wizard"), concentrating: true }
    all {
      assert(afterFormEnd(both, DropsToZeroHitPoints("fighter")) == one),
      assert(afterFormEnd(both, Dies("fighter")) == one),
      assert(afterFormEnd(both, EndsOwnForm("fighter")) == one),
      assert(afterFormEnd(both, ReturnsToTrueForm("fighter")) == one),
      assert(afterFormEnd(both, Dispelled("fighter")) == one),
      assert(afterFormEnd(both, EndsOwnForm("goblin")) == both),
    }
  }

  run test_mist_spell_ends_with_its_last_target = {
    val over = { misty: Set(), concentrating: false }
    all {
      assert(afterFormEnd(castingOn(Set("fighter")), EndsOwnForm("fighter")) == over),
      assert(afterFormEnd(castingOn(Set("fighter", "wizard")), SpellEnds) == over),
    }
  }

  run test_mist_targets = {
    val all3 = Set("fighter", "wizard", "rogue")
    all {
      assert(canCastOn(Set("fighter"), 3, all3, Set())),
      assert(not(canCastOn(Set(), 3, all3, Set()))),
      assert(not(canCastOn(Set("fighter", "wizard"), 3, all3, Set()))),
      assert(canCastOn(Set("fighter", "wizard"), 4, all3, Set())),
      assert(canCastOn(all3, 5, all3, Set())),
      assert(not(canCastOn(all3, 5, Set("fighter"), Set()))),
      assert(not(canCastOn(Set("fighter"), 3, all3, Set("fighter")))),
      assert(canCastOn(Set("wizard"), 3, all3, Set("fighter"))),
    }
  }
}
