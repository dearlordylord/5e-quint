// -*- mode: Bluespec; -*-

module unitFeatureArcheryCoreExamples {
  import attackRollDamageDiceCore.* from "./attack-roll-damage-dice-core"
  import thrownWeaponAttack.* from "./thrown-weapon-attack"
  import unitFeatureArcheryCore.* from "./unit-feature-archery-core"
  import unitFeatureAttackRiderCore.* from "./unit-feature-attack-rider-core"

  pure val ordinaryRangedWeaponRoll: ArcheryAttackRollFacts = {
    weaponCategory: RangedWeaponCategory,
    criticalTier: StandardCriticalTier,
    baseAttackRollTotal: 14,
    targetArmorClass: 16,
    naturalD20: 10,
  }

  run test_archery_adds_two_to_ranged_weapon_attack_rolls_exactly_once = all {
    assert(resolveArcheryAttackRoll(ordinaryRangedWeaponRoll) == ArcheryAttackRollResolved({
      bonus: 2, effectiveAttackRollTotal: 16, outcome: NormalHit,
    })),
    assert(resolveArcheryAttackRoll({
      ...ordinaryRangedWeaponRoll, targetArmorClass: 17,
    }) == ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: Miss })),
    assert(resolveArcheryAttackRoll({
      ...ordinaryRangedWeaponRoll, weaponCategory: MeleeWeaponCategory,
    }) == ArcheryAttackRollResolved({ bonus: 0, effectiveAttackRollTotal: 14, outcome: Miss })),
  }

  run test_archery_resolves_a_negative_adjusted_total_as_a_miss = {
    val roll = { ...ordinaryRangedWeaponRoll, naturalD20: 2, baseAttackRollTotal: -4 }
    assert(resolveArcheryAttackRoll(roll) ==
      ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: -2, outcome: Miss }))
  }

  run test_archery_keeps_each_critical_threshold_and_natural_roll_precedence = {
    Set(
      { tier: StandardCriticalTier, threshold: 20 },
      { tier: ImprovedCriticalTier, threshold: 19 },
      { tier: SuperiorCriticalTier, threshold: 18 },
    ).forall(example => {
      val roll = {
        ...ordinaryRangedWeaponRoll,
        criticalTier: example.tier,
        naturalD20: example.threshold,
        targetArmorClass: 30,
      }
      all {
        assert(resolveArcheryAttackRoll(roll) == ArcheryAttackRollResolved({
          bonus: 2, effectiveAttackRollTotal: 16, outcome: CriticalHit,
        })),
        assert(resolveArcheryAttackRoll({
          ...roll, naturalD20: example.threshold - 1,
        }) == ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: Miss })),
        assert(resolveArcheryAttackRoll({
          ...roll, naturalD20: example.threshold - 1, targetArmorClass: 16,
        }) == ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: NormalHit })),
        assert(resolveArcheryAttackRoll({
          ...roll, naturalD20: 1, targetArmorClass: 15,
        }) == ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: Miss })),
        assert(resolveArcheryAttackRoll({
          ...roll, naturalD20: 20,
        }) == ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: CriticalHit })),
      }
    })
  }

  run test_thrown_melee_weapon_keeps_its_category_for_archery_and_its_critical_tier = {
    val dagger = { category: MeleeWeaponCategory, thrown: true, ammunition: false }
    val dart = { category: RangedWeaponCategory, thrown: true, ammunition: false }
    val superior = {
      ...ordinaryRangedWeaponRoll,
      criticalTier: SuperiorCriticalTier,
      naturalD20: 18,
      targetArmorClass: 30,
    }
    all {
      assert(weaponAttackDeliveries(dagger).contains(ThrownDelivery)),
      assert(weaponAttackIsRanged(dagger, ThrownDelivery)),
      assert(weaponAttackIsRanged(dart, CategoryDelivery)),
      assert(resolveArcheryAttackRoll({ ...superior, weaponCategory: dagger.category }) ==
        ArcheryAttackRollResolved({ bonus: 0, effectiveAttackRollTotal: 14, outcome: CriticalHit })),
      assert(resolveArcheryAttackRoll({ ...superior, weaponCategory: dart.category }) ==
        ArcheryAttackRollResolved({ bonus: 2, effectiveAttackRollTotal: 16, outcome: CriticalHit })),
    }
  }
}
