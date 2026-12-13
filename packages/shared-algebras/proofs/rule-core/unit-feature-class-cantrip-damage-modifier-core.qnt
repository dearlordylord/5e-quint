// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.class-cantrip-damage-modifier
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureClassCantripDamageModifierCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:2245: Potent Spellcasting (Cleric)
  //   adds the Wisdom modifier to the damage dealt with any Cleric cantrip.
  // - .references/srd-5.2.1/classes.md:3610: Potent Spellcasting (Druid)
  //   adds the Wisdom modifier to the damage dealt with any Druid cantrip.
  // - UBIQUITOUS_LANGUAGE.md: Spellcasting, Cantrip, Damage, Ability Modifier.

  type ClassCantripDamageFacts = {
    isCantrip: bool,
    castThroughFeatureClass: bool,
    abilityModifier: int,
    rolledDamage: int,
  }

  pure def classCantripDamageModifierApplies(facts: ClassCantripDamageFacts): bool =
    facts.isCantrip and facts.castThroughFeatureClass

  pure def classCantripDamageBonus(facts: ClassCantripDamageFacts): int =
    if (classCantripDamageModifierApplies(facts)) facts.abilityModifier else 0

  pure def classCantripDamage(facts: ClassCantripDamageFacts): int =
    facts.rolledDamage + classCantripDamageBonus(facts)
}
