// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.spell-slot-feature-use-exchange
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.SPELL_SLOT_FOR_FEATURE_USE_EXCHANGE

module spellSlotFeatureUseExchangeCore {
  // RAW anchor: classes.md, Druid "Level 5: Wild Resurgence": "Once on each
  // of your turns, if you have no uses of Wild Shape left, you can give
  // yourself one use by expending a spell slot (no action required)."

  type SpellSlotFeatureUseExchangeState = {
    ownTurn: bool,
    exchangedThisTurn: bool,
    featureUsesRemaining: int,
    featureMaximumUses: int,
    unexpendedSlotsOfChosenLevel: int,
  }

  pure def legalSpellSlotFeatureUseExchangeState(
    state: SpellSlotFeatureUseExchangeState
  ): bool = all {
    state.featureMaximumUses >= 1,
    state.featureMaximumUses <= 6,
    state.featureUsesRemaining >= 0,
    state.featureUsesRemaining <= state.featureMaximumUses,
    state.unexpendedSlotsOfChosenLevel >= 0,
    state.unexpendedSlotsOfChosenLevel <= 4,
  }

  pure def canExchangeSpellSlotForFeatureUse(
    state: SpellSlotFeatureUseExchangeState
  ): bool = all {
    legalSpellSlotFeatureUseExchangeState(state),
    state.ownTurn,
    not(state.exchangedThisTurn),
    state.featureUsesRemaining == 0,
    state.unexpendedSlotsOfChosenLevel > 0,
  }

  // The exchange costs no action: it changes only the slot, the use and the
  // once-per-turn mark.
  pure def exchangeSpellSlotForFeatureUse(
    state: SpellSlotFeatureUseExchangeState
  ): SpellSlotFeatureUseExchangeState =
    if (canExchangeSpellSlotForFeatureUse(state)) {
      ...state,
      exchangedThisTurn: true,
      featureUsesRemaining: 1,
      unexpendedSlotsOfChosenLevel: state.unexpendedSlotsOfChosenLevel - 1,
    } else state

  // Each of the character's turns allows the exchange again; another
  // creature's turn does not.
  pure def startTurn(
    state: SpellSlotFeatureUseExchangeState,
    charactersOwnTurn: bool
  ): SpellSlotFeatureUseExchangeState = {
    ...state,
    ownTurn: charactersOwnTurn,
    exchangedThisTurn: false,
  }
}
