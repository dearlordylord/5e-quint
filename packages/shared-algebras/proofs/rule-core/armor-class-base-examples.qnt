// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner SHEET.ARMOR_CLASS.BASE_FORMULA_CHOICE

module armorClassBaseExamples {
  import armorClassBase.* from "./armor-class-base"

  run test_barbarian_unarmored_defense_zero_base_with_trained_shield = {
    val facts = {
      dexterityModifier: -5,
      constitutionModifier: -5,
      wisdomModifier: 0,
      charismaModifier: 0,
      baseSource: AbilitySumArmorClassBase({
        base: 10,
        abilities: List(DexArmorClassAbility, ConArmorClassAbility),
      }),
      bonuses: List(ShieldArmorClassBonus({
        bonus: 2,
        wieldingShield: true,
        shieldTraining: true,
      })),
    }
    all {
      baseArmorClassValue(facts) == 0,
      legalArmorClassFacts(facts),
      currentArmorClass(facts) == 2,
      not(legalArmorClassFacts({ ...facts, bonuses: List() })),
      not(legalArmorClassFacts({
        ...facts,
        baseSource: HeavyFixedArmorClassBase({ armorClass: 0 }),
      })),
    }
  }
}
