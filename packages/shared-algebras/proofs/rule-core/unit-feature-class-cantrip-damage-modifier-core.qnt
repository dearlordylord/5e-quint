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
  // - .references/srd-5.2.1/classes.md:3618: Improved Elemental Fury's
  //   Potent Spellcasting increases by 300 feet the range of a Druid cantrip
  //   with a range of 10 feet or greater.
  // - .references/srd-5.2.1/classes.md:2257: Improved Blessed Strikes'
  //   Potent Spellcasting: when you cast a Cleric cantrip and deal damage to
  //   a creature with it, you can grant yourself or another creature within
  //   60 feet Temporary Hit Points equal to twice your Wisdom modifier.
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

  type ClassCantripRangeFacts = {
    isCantrip: bool,
    castThroughFeatureClass: bool,
    classLevel: int,
    improvementClassLevel: int,
    minimumRangeFeet: int,
    rangeIncreaseFeet: int,
    rangeFeet: int,
  }

  pure def classCantripRangeIncreaseApplies(facts: ClassCantripRangeFacts): bool =
    facts.isCantrip and facts.castThroughFeatureClass and
    facts.classLevel >= facts.improvementClassLevel and
    facts.rangeFeet >= facts.minimumRangeFeet

  pure def classCantripRangeFeet(facts: ClassCantripRangeFacts): int =
    if (classCantripRangeIncreaseApplies(facts))
      facts.rangeFeet + facts.rangeIncreaseFeet
    else facts.rangeFeet

  type ClassCantripTemporaryHitPointsFacts = {
    isCantrip: bool,
    castThroughFeatureClass: bool,
    classLevel: int,
    improvementClassLevel: int,
    abilityModifier: int,
    abilityModifierMultiplier: int,
    damagedCreatureCount: int,
  }

  // One grant per cast, however many creatures the cantrip damages.
  pure def classCantripTemporaryHitPoints(facts: ClassCantripTemporaryHitPointsFacts): int =
    if (facts.isCantrip and facts.castThroughFeatureClass and
        facts.classLevel >= facts.improvementClassLevel and
        facts.damagedCreatureCount > 0 and facts.abilityModifier > 0)
      facts.abilityModifierMultiplier * facts.abilityModifier
    else 0

  type ClassCantripTemporaryHitPointsRecipient =
    | Declined
    | Caster
    | OtherCreature(int)

  pure def classCantripTemporaryHitPointsRecipientAllowed(
    recipient: ClassCantripTemporaryHitPointsRecipient,
    recipientRangeFeet: int,
  ): bool =
    match recipient {
      | Declined => true
      | Caster => true
      | OtherCreature(distanceFeet) => distanceFeet >= 0 and distanceFeet <= recipientRangeFeet
    }
}
