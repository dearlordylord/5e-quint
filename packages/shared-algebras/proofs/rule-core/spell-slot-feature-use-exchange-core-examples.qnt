// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.spell-slot-feature-use-exchange

module spellSlotFeatureUseExchangeCoreExamples {
  import spellSlotFeatureUseExchangeCore.* from "./spell-slot-feature-use-exchange-core"

  pure val noUsesLeft: SpellSlotFeatureUseExchangeState = {
    ownTurn: true,
    exchangedThisTurn: false,
    featureUsesRemaining: 0,
    featureMaximumUses: 2,
    unexpendedSlotsOfChosenLevel: 4,
  }

  run test_exchange_spends_a_slot_for_one_use = {
    val exchanged = exchangeSpellSlotForFeatureUse(noUsesLeft)
    all {
      assert(exchanged.featureUsesRemaining == 1),
      assert(exchanged.unexpendedSlotsOfChosenLevel == 3),
      assert(exchanged.exchangedThisTurn),
    }
  }

  run test_exchange_needs_no_uses_left = {
    val withUse = { ...noUsesLeft, featureUsesRemaining: 1 }
    assert(exchangeSpellSlotForFeatureUse(withUse) == withUse)
  }

  run test_exchange_needs_an_unexpended_slot = {
    val noSlot = { ...noUsesLeft, unexpendedSlotsOfChosenLevel: 0 }
    assert(exchangeSpellSlotForFeatureUse(noSlot) == noSlot)
  }

  run test_exchange_once_on_each_own_turn = {
    val exchanged = exchangeSpellSlotForFeatureUse(noUsesLeft)
    val spentAgain = { ...exchanged, featureUsesRemaining: 0 }
    val otherTurn = startTurn(spentAgain, false)
    val nextOwnTurn = startTurn(otherTurn, true)
    all {
      assert(exchangeSpellSlotForFeatureUse(spentAgain) == spentAgain),
      assert(exchangeSpellSlotForFeatureUse(otherTurn) == otherTurn),
      assert(exchangeSpellSlotForFeatureUse(nextOwnTurn).featureUsesRemaining == 1),
      assert(exchangeSpellSlotForFeatureUse(nextOwnTurn).unexpendedSlotsOfChosenLevel == 2),
    }
  }
}
