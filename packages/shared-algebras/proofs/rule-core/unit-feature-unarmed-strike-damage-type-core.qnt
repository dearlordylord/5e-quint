// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.unarmed-strike-damage-type-choice
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureUnarmedStrikeDamageTypeCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:5204: Empowered Strikes. Whenever you
  //   deal damage with your Unarmed Strike, it can deal your choice of Force
  //   damage or its normal damage type.
  // - UBIQUITOUS_LANGUAGE.md: Unarmed Strike, Damage Type.

  type UnarmedStrikeDamageType =
    | Acid
    | Bludgeoning
    | Cold
    | Fire
    | Force
    | Lightning
    | Necrotic
    | Piercing
    | Poison
    | Psychic
    | Radiant
    | Slashing
    | Thunder

  type UnarmedStrikeDamageTypeFacts = {
    normalDamageType: UnarmedStrikeDamageType,
    forceDamageTypeChoice: bool,
  }

  pure def unarmedStrikeDamageTypes(
    facts: UnarmedStrikeDamageTypeFacts
  ): Set[UnarmedStrikeDamageType] =
    if (facts.forceDamageTypeChoice) Set(facts.normalDamageType, Force)
    else Set(facts.normalDamageType)

  pure def unarmedStrikeDamageTypeAllowed(
    facts: UnarmedStrikeDamageTypeFacts,
    selected: UnarmedStrikeDamageType,
  ): bool =
    unarmedStrikeDamageTypes(facts).contains(selected)
}
