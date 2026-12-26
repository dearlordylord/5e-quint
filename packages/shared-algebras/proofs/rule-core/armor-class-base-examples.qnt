// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-sheet.armor-class-base-formula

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

  // Constitution modifier +1, Wisdom +3, trained with Shields.
  pure def armorClassOf(baseSource: ArmorClassBaseSource, dexterityModifier: int, shield: bool): int =
    currentArmorClass({
      dexterityModifier: dexterityModifier,
      constitutionModifier: 1,
      wisdomModifier: 3,
      charismaModifier: 0,
      baseSource: baseSource,
      bonuses: if (shield) List(ShieldArmorClassBonus({ bonus: 2, wieldingShield: true, shieldTraining: true })) else List(),
    })

  // SRD 5.2.1 character-creation.md:631: "Without armor or a shield, your base
  // Armor Class is 10 plus your Dexterity modifier."
  run test_unarmored_adds_dexterity =
    assert(armorClassOf(AbilitySumArmorClassBase({ base: 10, abilities: List(DexArmorClassAbility) }), 2, false) == 12)

  // classes.md:260: "10 plus your Dexterity and Constitution modifiers. You can use
  // a Shield and still gain this benefit."
  run test_barbarian_unarmored_defense_adds_constitution_and_a_shield = {
    val base = AbilitySumArmorClassBase({ base: 10, abilities: List(DexArmorClassAbility, ConArmorClassAbility) })
    all {
      assert(armorClassOf(base, 2, false) == 13),
      assert(armorClassOf(base, 2, true) == 15),
    }
  }

  // classes.md:5147: "10 plus your Dexterity and Wisdom modifiers".
  run test_monk_unarmored_defense_adds_wisdom =
    assert(armorClassOf(AbilitySumArmorClassBase({ base: 10, abilities: List(DexArmorClassAbility, WisArmorClassAbility) }), 2, false) == 15)

  // equipment.md:485 Leather "11 + Dex modifier", 512 Chain Shirt "13 + Dex modifier
  // (max 2)", 555 Chain Mail "16", 582 Shield "+2".
  run test_armor_formulas = all {
    assert(armorClassOf(LightDexArmorClassBase({ base: 11 }), 2, false) == 13),
    assert(armorClassOf(MediumDexMax2ArmorClassBase({ base: 13 }), 3, false) == 15),
    assert(armorClassOf(HeavyFixedArmorClassBase({ armorClass: 16 }), 2, true) == 18),
  }
}
