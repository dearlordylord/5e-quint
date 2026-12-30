// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ability-check-ability-substitution
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureAbilityCheckAbilitySubstitutionCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:284: Primal Knowledge: "while your
  //   Rage is active, ... whenever you make an ability check using one of the
  //   following skills, you can make it as a Strength check even if it
  //   normally uses a different ability: Acrobatics, Intimidation,
  //   Perception, Stealth, or Survival."
  // - .references/srd-5.2.1/classes.md:246: Rage: "You have Advantage on
  //   Strength checks and Strength saving throws."
  // - .references/srd-5.2.1/rules-glossary.md:188: "Advantage and
  //   Disadvantage on the same roll cancel each other."
  // - UBIQUITOUS_LANGUAGE.md: Ability Check, Advantage, Disadvantage.

  type Ability = Str | Dex | Con | Int_ | Wis | Cha

  type RollMode = Normal | WithAdvantage | WithDisadvantage

  // The feature names the ability, the skills, and the feature that must be
  // active for it.
  type SubstitutionFeature = {
    ability: Ability,
    skills: Set[str],
    whileActive: str,
  }

  // One skill check: its own ability and skill, and the features active on
  // the roller as it is made.
  type SkillCheck = {
    ability: Ability,
    skill: str,
    activeFeatures: Set[str],
  }

  // One Offer: an ability the roller may use instead, with its roll mode.
  type Offer = { ability: Ability, rollMode: RollMode }

  pure def combinedRollMode(advantage: bool, disadvantage: bool): RollMode =
    if (advantage and not(disadvantage)) WithAdvantage
    else if (disadvantage and not(advantage)) WithDisadvantage
    else Normal

  pure def featureOffers(feature: SubstitutionFeature, check: SkillCheck): bool =
    feature.ability != check.ability and
    feature.skills.contains(check.skill) and
    check.activeFeatures.contains(feature.whileActive)

  // The roll mode a check has with an ability, from the sources that reach a
  // check of that ability and those that reach every check.
  pure def rollModeWith(
    ability: Ability,
    advantageAbilities: Set[Ability],
    disadvantageAbilities: Set[Ability],
    allChecksDisadvantage: bool,
  ): RollMode =
    combinedRollMode(
      advantageAbilities.contains(ability),
      allChecksDisadvantage or disadvantageAbilities.contains(ability),
    )

  pure def offerFor(
    feature: SubstitutionFeature,
    advantageAbilities: Set[Ability],
    disadvantageAbilities: Set[Ability],
    allChecksDisadvantage: bool,
  ): Offer = {
    ability: feature.ability,
    rollMode: rollModeWith(
      feature.ability,
      advantageAbilities,
      disadvantageAbilities,
      allChecksDisadvantage,
    ),
  }

  // The answer doesn't name the ability: a reroll keeps the roll mode of the
  // check's own ability when the reported roll shows it, and otherwise that
  // of the first offer whose roll mode the reported roll shows.
  pure def requiredRerollMode(
    ownRollMode: RollMode,
    offers: List[Offer],
    reported: RollMode,
  ): RollMode =
    if (ownRollMode == reported) ownRollMode
    else offers.foldl(ownRollMode, (found, offer) =>
      if (found == ownRollMode and offer.rollMode == reported) offer.rollMode
      else found
    )
}
