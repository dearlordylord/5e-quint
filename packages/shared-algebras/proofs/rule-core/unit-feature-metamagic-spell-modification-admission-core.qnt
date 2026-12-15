// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.METAMAGIC_QUICKENED_CAST_GOVERNOR BATTLE.FEATURE.METAMAGIC_CAREFUL_SAVE_PROTECTION BATTLE.FEATURE.METAMAGIC_HEIGHTENED_SAVE_DISADVANTAGE BATTLE.FEATURE.METAMAGIC_TRANSMUTED_DAMAGE_TYPE_SUBSTITUTION BATTLE.FEATURE.METAMAGIC_TWINNED_EFFECTIVE_LEVEL_EXTRA_TARGET BATTLE.FEATURE.METAMAGIC_DISTANT_CAST_RANGE_INCREASE BATTLE.FEATURE.METAMAGIC_EXTENDED_CAST_DURATION_CONCENTRATION BATTLE.FEATURE.METAMAGIC_SUBTLE_COMPONENT_SUPPRESSION BATTLE.FEATURE.METAMAGIC_SEEKING_SPELL_ATTACK_REROLL BATTLE.FEATURE.METAMAGIC_EMPOWERED_DAMAGE_DICE_REROLL BATTLE.FEATURE.METAMAGIC_OPTIONS_PER_SPELL
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.ongoing-feature-metamagic-options-per-spell

module unitFeatureMetamagicSpellModificationAdmissionCore {
  import unitFeatureMetamagicOptionFactCore.* from "./unit-feature-metamagic-option-fact-core"

  // RAW anchors:
  // - classes.md: Level 2 Metamagic option choice, Sorcery Point
  //   spend, and one-Metamagic-option-per-spell default.
  // - classes.md: Empowered Spell and Seeking Spell stacking exceptions.
  // - classes.md: Level 7 Sorcery Incarnate, two Metamagic options on each
  //   spell while Innate Sorcery is active.
  // - UBIQUITOUS_LANGUAGE.md: Pool and Spend.

  pure def selectedMetamagicOptionsKnown(
    knownOptions: Set[BattleRuntimeMetamagicOptionFact],
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
  ): bool =
    selectedOptions.forall(option => knownOptions.contains(option))

  pure def selectedMetamagicSorceryPointCost(
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
  ): int =
    // Fold over the options, not a set of their costs: two options with the
    // same cost each spend it.
    selectedOptions.fold(0, (total, option) =>
      total + battleRuntimeMetamagicOptionSorceryPointCost(option)
    )

  pure def selectedMetamagicOptionsAffordable(
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
    sorceryPointsRemaining: int,
  ): bool =
    sorceryPointsRemaining >= selectedMetamagicSorceryPointCost(selectedOptions)

  // One option per spell, or optionsPerSpell while an augment raises the
  // limit (Sorcery Incarnate). Empowered Spell and Seeking Spell can be used
  // "even if you've already used a different Metamagic option", so they don't
  // count toward it (ASSUMPTIONS.md A94).
  pure def selectedMetamagicOptionsWithinLimit(
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
    optionsPerSpell: int,
  ): bool =
    selectedOptions
      .filter(option => battleRuntimeMetamagicOptionStackingMode(option) == OnePerSpell)
      .size() <= optionsPerSpell

  pure def selectedMetamagicOptionsCanStack(
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
  ): bool =
    selectedMetamagicOptionsWithinLimit(selectedOptions, 1)

  pure def selectedMetamagicSpellModificationAdmissionWithinLimit(
    knownOptions: Set[BattleRuntimeMetamagicOptionFact],
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
    sorceryPointsRemaining: int,
    optionsPerSpell: int,
  ): bool =
    selectedOptions.size() > 0 and
    selectedMetamagicOptionsKnown(knownOptions, selectedOptions) and
    selectedMetamagicOptionsAffordable(selectedOptions, sorceryPointsRemaining) and
    selectedMetamagicOptionsWithinLimit(selectedOptions, optionsPerSpell)

  // One option's own admission: it is among the selected options, and the
  // selection as a whole is admitted at the caster's options-per-spell limit.
  // The other selected options are checked by their own option's admission.
  pure def selectedMetamagicOptionAdmission(
    option: BattleRuntimeMetamagicOptionFact,
    knownOptions: Set[BattleRuntimeMetamagicOptionFact],
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
    sorceryPointsRemaining: int,
    optionsPerSpell: int,
  ): bool =
    selectedOptions.contains(option) and
    selectedMetamagicSpellModificationAdmissionWithinLimit(
      knownOptions,
      selectedOptions,
      sorceryPointsRemaining,
      optionsPerSpell,
    )

  pure def selectedMetamagicSpellModificationAdmission(
    knownOptions: Set[BattleRuntimeMetamagicOptionFact],
    selectedOptions: Set[BattleRuntimeMetamagicOptionFact],
    sorceryPointsRemaining: int,
  ): bool =
    selectedMetamagicSpellModificationAdmissionWithinLimit(
      knownOptions,
      selectedOptions,
      sorceryPointsRemaining,
      1,
    )
}
