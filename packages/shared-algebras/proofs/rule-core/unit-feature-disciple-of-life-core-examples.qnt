// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-slot-healing-modifier

module unitFeatureDiscipleOfLifeCoreExamples {
  import unitFeatureDiscipleOfLifeCore.* from "./unit-feature-disciple-of-life-core"

  // .references/srd-5.2.1/classes.md:2966: "The additional Hit Points equal 2
  // plus the spell slot's level."
  run test_disciple_of_life_adds_three_for_a_level_one_slot = {
    assert(discipleOfLifeAdditionalHitPoints({
      spellCastWithSpellSlot: true,
      spellRestoresHitPoints: true,
      healedOnCastTurn: true,
      spellSlotLevel: 1,
    }) == 3)
  }

  run test_disciple_of_life_adds_two_plus_slot_level_only_for_slot_spell_healing = {
    all {
      assert(discipleOfLifeAdditionalHitPoints({
        spellCastWithSpellSlot: true,
        spellRestoresHitPoints: true,
        healedOnCastTurn: true,
        spellSlotLevel: 3,
      }) == 5),
      assert(discipleOfLifeAdditionalHitPoints({
        spellCastWithSpellSlot: false,
        spellRestoresHitPoints: true,
        healedOnCastTurn: true,
        spellSlotLevel: 3,
      }) == 0),
    }
  }
}
