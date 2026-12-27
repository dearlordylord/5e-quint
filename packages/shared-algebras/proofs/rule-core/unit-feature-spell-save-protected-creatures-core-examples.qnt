// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-save-protected-creatures

module unitFeatureSpellSaveProtectedCreaturesCoreExamples {
  import unitFeatureSpellSaveProtectedCreaturesCore.* from "./unit-feature-spell-save-protected-creatures-core"

  pure val sculptSpells: ProtectedCreaturesFeature = { school: Evocation }

  pure val burningHandsAtLevelOne: SaveCast = {
    school: Evocation,
    targeting: AreaTargets,
    castLevel: 1,
    caster: "evoker",
    affected: Set("ally", "skeleton", "second skeleton"),
    couldBeSeen: Set("ally", "skeleton", "second skeleton", "far goblin"),
    successDamage: HalfOnSuccess,
  }

  pure val sacredFlameAtTheSkeleton: SaveCast = {
    school: Evocation,
    targeting: SingleTarget,
    castLevel: 0,
    caster: "evoker",
    affected: Set("skeleton"),
    couldBeSeen: Set("ally", "skeleton"),
    successDamage: NoneOnSuccess,
  }

  run test_protected_creature_succeeds_and_takes_no_damage = {
    val chosen = ["ally"]
    all {
      assert(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, chosen)),
      assert(saveSucceeds(chosen, "ally", RolledFailure)),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "ally", RolledFailure, 9) == 0),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "skeleton", RolledSuccess, 9) == 4),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "second skeleton", RolledFailure, 9) == 9),
    }
  }

  run test_protected_creature_may_choose_to_fail = {
    val chosen = ["ally"]
    all {
      assert(not(saveSucceeds(chosen, "ally", ChosenFailure))),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "ally", ChosenFailure, 9) == 9),
      assert(damageTaken(burningHandsAtLevelOne, chosen, "skeleton", ChosenFailure, 9) == 9),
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

  run test_an_unaffected_choice_does_nothing = {
    val chosen = ["ally", "far goblin"]
    all {
      assert(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, chosen)),
      assert(protectedForLaterSaves(burningHandsAtLevelOne, chosen) == Set("ally")),
    }
  }

  run test_a_single_target_is_the_only_choice = {
    all {
      assert(protectedChoiceLegal(sculptSpells, sacredFlameAtTheSkeleton, ["skeleton"])),
      assert(protectedChoiceLegal(sculptSpells, sacredFlameAtTheSkeleton, [])),
      assert(not(protectedChoiceLegal(sculptSpells, sacredFlameAtTheSkeleton, ["ally"]))),
      assert(not(protectedChoiceLegal(
        sculptSpells,
        {
          ...sacredFlameAtTheSkeleton,
          affected: Set("evoker"),
          couldBeSeen: Set("evoker"),
        },
        ["evoker"],
      ))),
    }
  }

  run test_only_a_creature_the_caster_could_see_can_be_chosen = {
    val invisibleAlly = {
      ...burningHandsAtLevelOne,
      couldBeSeen: Set("skeleton", "second skeleton"),
    }
    val blinded = { ...burningHandsAtLevelOne, couldBeSeen: Set() }
    val blindedAtTheSkeleton = { ...sacredFlameAtTheSkeleton, couldBeSeen: Set() }
    all {
      assert(not(protectedChoiceLegal(sculptSpells, invisibleAlly, ["ally"]))),
      assert(protectedChoiceLegal(sculptSpells, invisibleAlly, ["skeleton"])),
      assert(not(protectedChoiceLegal(sculptSpells, blinded, ["skeleton"]))),
      assert(protectedChoiceLegal(sculptSpells, blinded, [])),
      assert(not(protectedChoiceLegal(sculptSpells, blindedAtTheSkeleton, ["skeleton"]))),
    }
  }

  run test_rejects_caster_repeated_and_other_school = {
    all {
      assert(not(protectedChoiceLegal(
        sculptSpells,
        { ...burningHandsAtLevelOne, couldBeSeen: Set("evoker") },
        ["evoker"],
      ))),
      assert(not(protectedChoiceLegal(sculptSpells, burningHandsAtLevelOne, ["ally", "ally"]))),
      assert(not(protectedChoiceLegal(
        sculptSpells,
        { ...burningHandsAtLevelOne, school: Enchantment },
        ["ally"],
      ))),
    }
  }
}
