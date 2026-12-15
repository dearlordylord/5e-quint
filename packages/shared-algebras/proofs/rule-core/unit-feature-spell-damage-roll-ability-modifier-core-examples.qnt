// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-damage-roll-ability-modifier

module unitFeatureSpellDamageRollAbilityModifierCoreExamples {
  import unitFeatureSpellDamageRollAbilityModifierCore.* from "./unit-feature-spell-damage-roll-ability-modifier-core"

  pure val fireAffinity = { damageType: "fire", abilityModifier: 3 }
  pure val coldAffinity = { damageType: "cold", abilityModifier: 3 }

  run test_spell_damage_roll_modifier_adds_once_to_the_chosen_roll = {
    val fireball = [{ damageType: "fire", diceTotal: 28, flat: 0 }]
    val scorchingRay = [
      { damageType: "fire", diceTotal: 7, flat: 0 },
      { damageType: "fire", diceTotal: 5, flat: 0 },
      { damageType: "fire", diceTotal: 2, flat: 0 },
    ]
    all {
      assert(spellDamageTotal(fireball, fireAffinity, AddToDamageRoll(0)) == 31),
      assert(spellDamageTotal(fireball, fireAffinity, NoDamageRollChoice) == 28),
      assert(spellDamageTotal(scorchingRay, fireAffinity, AddToDamageRoll(1)) == 17),
      assert(spellDamageRollTotal(scorchingRay, fireAffinity, AddToDamageRoll(1), 0, false) == 7),
      assert(spellDamageRollTotal(scorchingRay, fireAffinity, AddToDamageRoll(1), 1, false) == 8),
    }
  }

  run test_spell_damage_roll_modifier_may_take_any_roll_of_a_spell_that_deals_the_type = {
    val flameStrike = [
      { damageType: "fire", diceTotal: 10, flat: 0 },
      { damageType: "radiant", diceTotal: 12, flat: 0 },
    ]
    val iceKnife = [
      { damageType: "piercing", diceTotal: 5, flat: 0 },
      { damageType: "cold", diceTotal: 6, flat: 0 },
    ]
    all {
      assert(legalSpellDamageRollChoice(flameStrike, fireAffinity, AddToDamageRoll(1))),
      assert(spellDamageRollTotal(flameStrike, fireAffinity, AddToDamageRoll(1), 1, false) == 15),
      assert(legalSpellDamageRollChoice(iceKnife, coldAffinity, AddToDamageRoll(0))),
      assert(spellDamageTotal(iceKnife, coldAffinity, AddToDamageRoll(0)) == 14),
    }
  }

  run test_spell_damage_roll_modifier_rejects_a_spell_without_the_type_or_a_missing_roll = {
    val fireBolt = [{ damageType: "fire", diceTotal: 6, flat: 0 }]
    all {
      assert(not(legalSpellDamageRollChoice(fireBolt, coldAffinity, AddToDamageRoll(0)))),
      assert(spellDamageTotal(fireBolt, coldAffinity, AddToDamageRoll(0)) == 6),
      assert(not(legalSpellDamageRollChoice(fireBolt, fireAffinity, AddToDamageRoll(1)))),
      assert(not(legalSpellDamageRollChoice(fireBolt, fireAffinity, AddToDamageRoll(-1)))),
      assert(legalSpellDamageRollChoice(fireBolt, coldAffinity, NoDamageRollChoice)),
    }
  }

  run test_spell_damage_roll_modifier_is_not_doubled_and_is_halved_with_the_roll = {
    val fireBolt = [{ damageType: "fire", diceTotal: 7, flat: 0 }]
    val acidArrow = [{ damageType: "acid", diceTotal: 15, flat: 0 }]
    val acidAffinity = { damageType: "acid", abilityModifier: 3 }
    all {
      assert(spellDamageRollTotal(fireBolt, fireAffinity, AddToDamageRoll(0), 0, true) == 17),
      assert(halvedSpellDamageRollTotal(acidArrow, acidAffinity, AddToDamageRoll(0), 0) == 9),
    }
  }
}
