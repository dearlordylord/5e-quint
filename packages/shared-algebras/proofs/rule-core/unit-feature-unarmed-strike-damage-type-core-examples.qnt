// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.unarmed-strike-damage-type-choice

module unitFeatureUnarmedStrikeDamageTypeCoreExamples {
  import unitFeatureUnarmedStrikeDamageTypeCore.* from "./unit-feature-unarmed-strike-damage-type-core"

  pure val empoweredStrike = {
    normalDamageType: Bludgeoning,
    forceDamageTypeChoice: true,
  }

  run test_unarmed_strike_deals_force_or_its_normal_damage_type = {
    all {
      assert(unarmedStrikeDamageTypeAllowed(empoweredStrike, Bludgeoning)),
      assert(unarmedStrikeDamageTypeAllowed(empoweredStrike, Force)),
      assert(not(unarmedStrikeDamageTypeAllowed(empoweredStrike, OtherDamageType("fire")))),
      assert(unarmedStrikeDamageTypes(empoweredStrike).size() == 2),
    }
  }

  run test_unarmed_strike_without_the_feature_keeps_its_normal_damage_type = {
    all {
      assert(unarmedStrikeDamageTypeAllowed({ ...empoweredStrike, forceDamageTypeChoice: false }, Bludgeoning)),
      assert(not(unarmedStrikeDamageTypeAllowed({ ...empoweredStrike, forceDamageTypeChoice: false }, Force))),
    }
  }

  run test_replaced_unarmed_strike_damage_keeps_its_own_normal_type = {
    val naturalWeapons = { ...empoweredStrike, normalDamageType: OtherDamageType("piercing") }
    all {
      assert(unarmedStrikeDamageTypeAllowed(naturalWeapons, OtherDamageType("piercing"))),
      assert(unarmedStrikeDamageTypeAllowed(naturalWeapons, Force)),
      assert(not(unarmedStrikeDamageTypeAllowed(naturalWeapons, Bludgeoning))),
      assert(unarmedStrikeDamageTypes({ ...empoweredStrike, normalDamageType: Force }).size() == 1),
    }
  }
}
