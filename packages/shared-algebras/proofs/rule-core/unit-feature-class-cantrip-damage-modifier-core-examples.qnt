// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.class-cantrip-damage-modifier

module unitFeatureClassCantripDamageModifierCoreExamples {
  import unitFeatureClassCantripDamageModifierCore.* from "./unit-feature-class-cantrip-damage-modifier-core"

  run test_class_cantrip_damage_modifier_adds_only_to_that_class_cantrips = {
    all {
      assert(classCantripDamage({
        isCantrip: true,
        castThroughFeatureClass: true,
        abilityModifier: 3,
        rolledDamage: 8,
      }) == 11),
      assert(classCantripDamage({
        isCantrip: true,
        castThroughFeatureClass: true,
        abilityModifier: -1,
        rolledDamage: 8,
      }) == 7),
      assert(classCantripDamage({
        isCantrip: true,
        castThroughFeatureClass: false,
        abilityModifier: 3,
        rolledDamage: 8,
      }) == 8),
      assert(classCantripDamage({
        isCantrip: false,
        castThroughFeatureClass: true,
        abilityModifier: 3,
        rolledDamage: 8,
      }) == 8),
    }
  }
}
