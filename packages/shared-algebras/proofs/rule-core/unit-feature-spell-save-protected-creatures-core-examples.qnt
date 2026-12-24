// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-save-protected-creatures

module unitFeatureSpellSaveProtectedCreaturesCoreExamples {
  import unitFeatureSpellSaveProtectedCreaturesCore.* from "./unit-feature-spell-save-protected-creatures-core"

  pure val sculptSpells: ProtectedCreaturesFeature = { school: Evocation }

  pure val burningHandsAtLevelOne: SaveCast = {
    school: Evocation,
    castLevel: 1,
    caster: "evoker",
    affected: Set("ally", "skeleton", "second skeleton"),
    successDamage: HalfOnSuccess,
  }

  run test_protected_creature_succeeds_and_takes_no_damage = {
    val chosen = ["ally"]
    all {
      assert(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, chosen)),
      assert(saveSucceeds(chosen, "ally", false)),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "ally", false, 9) == 0),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "skeleton", true, 9) == 4),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "second skeleton", false, 9) == 9),
    }
  }

  run test_count_is_one_plus_the_cast_level_and_none_is_a_choice = {
    val three = ["ally", "skeleton", "second skeleton"]
    all {
      assert(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, [])),
      assert(not(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, three))),
      assert(protectedChoiceLegal(
        sculptSpells,
        { ...burningHandsAtLevelOne, castLevel: 2 },
        three,
      )),
    }
  }

  run test_rejects_caster_unaffected_repeated_and_other_school = {
    all {
      assert(not(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, ["evoker"]))),
      assert(not(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, ["far goblin"]))),
      assert(not(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, ["ally", "ally"]))),
      assert(not(protectedChoiceLegal(
        sculptSpells,
        { ...burningHandsAtLevelOne, school: Enchantment },
        ["ally"],
      ))),
    }
  }
}
