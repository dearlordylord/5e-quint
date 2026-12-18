// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-damage-roll-ability-modifier

module unitFeatureSpellDamageRollAbilityModifierCoreExamples {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import unitFeatureSpellDamageRollAbilityModifierCore.* from "./unit-feature-spell-damage-roll-ability-modifier-core"

  pure val fireAffinity = { filter: DealsDamageType(FireDamage), abilityModifier: 3 }
  pure val coldAffinity = { filter: DealsDamageType(ColdDamage), abilityModifier: 3 }
  pure val empoweredEvocation = {
    filter: ClassSpellSchool({ castingClass: WizardSpellcasting, school: Evocation }),
    abilityModifier: 4,
  }

  // A spell cast through a class's Spellcasting feature, with its rolls.
  pure def castSpell(
    school: SpellSchool,
    castingClass: SpellcastingClass,
    rolls: List[SpellDamageRoll],
  ): CastSpell =
    { school: school, castingSource: ClassSpellcasting(castingClass), rolls: rolls }

  pure def sorcererEvocation(rolls: List[SpellDamageRoll]): CastSpell =
    castSpell(Evocation, SorcererSpellcasting, rolls)

  run test_spell_damage_roll_modifier_adds_once_to_the_chosen_roll = {
    val fireball = sorcererEvocation([{ damageType: FireDamage, diceTotal: 28, flat: 0 }])
    val scorchingRay = sorcererEvocation([
      { damageType: FireDamage, diceTotal: 7, flat: 0 },
      { damageType: FireDamage, diceTotal: 5, flat: 0 },
      { damageType: FireDamage, diceTotal: 2, flat: 0 },
    ])
    all {
      assert(spellDamageTotal(fireball, fireAffinity, AddToDamageRoll(0)) == 31),
      assert(spellDamageTotal(fireball, fireAffinity, NoDamageRollChoice) == 28),
      assert(spellDamageTotal(scorchingRay, fireAffinity, AddToDamageRoll(1)) == 17),
      assert(spellDamageRollTotal(scorchingRay, fireAffinity, AddToDamageRoll(1), 0, false) == 7),
      assert(spellDamageRollTotal(scorchingRay, fireAffinity, AddToDamageRoll(1), 1, false) == 8),
    }
  }

  run test_spell_damage_roll_modifier_may_take_any_roll_of_a_spell_that_deals_the_type = {
    val flameStrike = sorcererEvocation([
      { damageType: FireDamage, diceTotal: 10, flat: 0 },
      { damageType: RadiantDamage, diceTotal: 12, flat: 0 },
    ])
    val iceKnife = castSpell(Conjuration, SorcererSpellcasting, [
      { damageType: PiercingDamage, diceTotal: 5, flat: 0 },
      { damageType: ColdDamage, diceTotal: 6, flat: 0 },
    ])
    all {
      assert(legalSpellDamageRollChoice(flameStrike, fireAffinity, AddToDamageRoll(1))),
      assert(spellDamageRollTotal(flameStrike, fireAffinity, AddToDamageRoll(1), 1, false) == 15),
      assert(legalSpellDamageRollChoice(iceKnife, coldAffinity, AddToDamageRoll(0))),
      assert(spellDamageTotal(iceKnife, coldAffinity, AddToDamageRoll(0)) == 14),
    }
  }

  run test_spell_damage_roll_modifier_rejects_a_spell_without_the_type_or_a_missing_roll = {
    val fireBolt = sorcererEvocation([{ damageType: FireDamage, diceTotal: 6, flat: 0 }])
    all {
      assert(not(legalSpellDamageRollChoice(fireBolt, coldAffinity, AddToDamageRoll(0)))),
      assert(spellDamageTotal(fireBolt, coldAffinity, AddToDamageRoll(0)) == 6),
      assert(not(legalSpellDamageRollChoice(fireBolt, fireAffinity, AddToDamageRoll(1)))),
      assert(not(legalSpellDamageRollChoice(fireBolt, fireAffinity, AddToDamageRoll(-1)))),
      assert(legalSpellDamageRollChoice(fireBolt, coldAffinity, NoDamageRollChoice)),
    }
  }

  run test_spell_damage_roll_modifier_is_not_doubled_and_is_halved_with_the_roll = {
    val fireBolt = sorcererEvocation([{ damageType: FireDamage, diceTotal: 7, flat: 0 }])
    val fireball = sorcererEvocation([{ damageType: FireDamage, diceTotal: 28, flat: 0 }])
    all {
      assert(spellDamageRollTotal(fireBolt, fireAffinity, AddToDamageRoll(0), 0, true) == 17),
      assert(halvedSpellDamageRollTotal(fireball, fireAffinity, AddToDamageRoll(0), 0) == 15),
    }
  }

  run test_class_school_modifier_takes_any_roll_of_the_class_s_spell_of_the_school = {
    val coneOfCold = [{ damageType: ColdDamage, diceTotal: 36, flat: 0 }]
    val iceStorm = [
      { damageType: BludgeoningDamage, diceTotal: 10, flat: 0 },
      { damageType: ColdDamage, diceTotal: 9, flat: 0 },
    ]
    all {
      assert(spellDamageTotal(castSpell(Evocation, WizardSpellcasting, coneOfCold), empoweredEvocation, AddToDamageRoll(0)) == 40),
      assert(legalSpellDamageRollChoice(castSpell(Evocation, WizardSpellcasting, iceStorm), empoweredEvocation, AddToDamageRoll(0))),
      assert(spellDamageTotal(castSpell(Evocation, WizardSpellcasting, iceStorm), empoweredEvocation, AddToDamageRoll(1)) == 23),
      assert(halvedSpellDamageRollTotal(castSpell(Evocation, WizardSpellcasting, coneOfCold), empoweredEvocation, AddToDamageRoll(0), 0) == 20),
    }
  }

  run test_class_school_modifier_rejects_another_school_or_spellcasting_source = {
    val iceKnife = [
      { damageType: PiercingDamage, diceTotal: 5, flat: 0 },
      { damageType: ColdDamage, diceTotal: 6, flat: 0 },
    ]
    val fireball = [{ damageType: FireDamage, diceTotal: 28, flat: 0 }]
    val featFireball = { school: Evocation, castingSource: OtherSpellSource, rolls: fireball }
    all {
      assert(not(legalSpellDamageRollChoice(castSpell(Conjuration, WizardSpellcasting, iceKnife), empoweredEvocation, AddToDamageRoll(1)))),
      assert(not(legalSpellDamageRollChoice(sorcererEvocation(fireball), empoweredEvocation, AddToDamageRoll(0)))),
      assert(not(legalSpellDamageRollChoice(featFireball, empoweredEvocation, AddToDamageRoll(0)))),
      assert(spellDamageTotal(featFireball, empoweredEvocation, AddToDamageRoll(0)) == 28),
    }
  }
}
