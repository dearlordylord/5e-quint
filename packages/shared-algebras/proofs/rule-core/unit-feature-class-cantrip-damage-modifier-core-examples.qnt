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

  pure val improvedElementalFuryPoisonSpray = {
    isCantrip: true,
    castThroughFeatureClass: true,
    classLevel: 15,
    improvementClassLevel: 15,
    minimumRangeFeet: 10,
    rangeIncreaseFeet: 300,
    rangeFeet: 30,
  }

  run test_class_cantrip_range_increase_needs_the_class_level_and_a_range = {
    all {
      assert(classCantripRangeFeet(improvedElementalFuryPoisonSpray) == 330),
      assert(classCantripRangeFeet({ ...improvedElementalFuryPoisonSpray, classLevel: 14 }) == 30),
      assert(classCantripRangeFeet({ ...improvedElementalFuryPoisonSpray, rangeFeet: 5 }) == 5),
      assert(classCantripRangeFeet({ ...improvedElementalFuryPoisonSpray, rangeFeet: 10 }) == 310),
      assert(classCantripRangeFeet({ ...improvedElementalFuryPoisonSpray, castThroughFeatureClass: false }) == 30),
      assert(classCantripRangeFeet({ ...improvedElementalFuryPoisonSpray, isCantrip: false }) == 30),
    }
  }

  pure val improvedBlessedStrikesSacredFlame = {
    isCantrip: true,
    castThroughFeatureClass: true,
    classLevel: 14,
    improvementClassLevel: 14,
    abilityModifier: 3,
    abilityModifierMultiplier: 2,
    damagedCreatureCount: 1,
  }

  run test_class_cantrip_temporary_hit_points_once_per_damaging_cast = {
    all {
      assert(classCantripTemporaryHitPoints(improvedBlessedStrikesSacredFlame) == 6),
      assert(classCantripTemporaryHitPoints({ ...improvedBlessedStrikesSacredFlame, damagedCreatureCount: 3 }) == 6),
      assert(classCantripTemporaryHitPoints({ ...improvedBlessedStrikesSacredFlame, damagedCreatureCount: 0 }) == 0),
      assert(classCantripTemporaryHitPoints({ ...improvedBlessedStrikesSacredFlame, classLevel: 13 }) == 0),
      assert(classCantripTemporaryHitPoints({ ...improvedBlessedStrikesSacredFlame, castThroughFeatureClass: false }) == 0),
      assert(classCantripTemporaryHitPoints({ ...improvedBlessedStrikesSacredFlame, abilityModifier: 0 }) == 0),
    }
  }

  run test_class_cantrip_temporary_hit_points_go_to_the_caster_or_a_creature_within_range = {
    all {
      assert(classCantripTemporaryHitPointsRecipientAllowed(Caster, 60)),
      assert(classCantripTemporaryHitPointsRecipientAllowed(Declined, 60)),
      assert(classCantripTemporaryHitPointsRecipientAllowed(OtherCreature(60), 60)),
      assert(not(classCantripTemporaryHitPointsRecipientAllowed(OtherCreature(61), 60))),
    }
  }

  // classes.md:3610: a Druid cantrip's damage adds the Wisdom modifier.
  run test_potent_spellcasting_adds_wisdom_to_a_ten_damage_roll = assert(classCantripDamage({
    isCantrip: true,
    castThroughFeatureClass: true,
    abilityModifier: 3,
    rolledDamage: 10,
  }) == 13)
}
