// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE

module characterSheetSpellAccessFreeCastMbt {
  import spellAccessFreeCast.* from "../shared-algebras/proofs/rule-core/spell-access-free-cast"

  type SpellAccessFreeCastReplayState = {
    replayIndex: int,
    freeCastExpended: int,
    spellSlotsExpended: int,
  }

  pure val selectedSpellAccess: SpellAccessKey = {
    sourceUnitId: "selected-source",
    spellId: "selected-spell",
  }

  pure def castingState(state: SpellAccessFreeCastReplayState): SpellAccessCastingState = {
    freeCastPools: Map(selectedSpellAccess -> { capacity: 1, expended: state.freeCastExpended }),
    spellSlotsExpended: state.spellSlotsExpended,
  }

  var qState: SpellAccessFreeCastReplayState

  action init = all {
    qState' = { replayIndex: 0, freeCastExpended: 0, spellSlotsExpended: 0 },
  }

  action spendFreeCast = all {
    qState.replayIndex == 0,
    val spent = spendSpellAccessFreeCast(castingState(qState), selectedSpellAccess)
    qState' = {
      replayIndex: 1,
      freeCastExpended: spent.freeCastPools.get(selectedSpellAccess).expended,
      spellSlotsExpended: spent.spellSlotsExpended,
    },
  }

  action completeShortRest = all {
    qState.replayIndex == 1,
    val rested = completeShortRestSpellAccessFreeCast(castingState(qState))
    qState' = {
      replayIndex: 2,
      freeCastExpended: rested.freeCastPools.get(selectedSpellAccess).expended,
      spellSlotsExpended: rested.spellSlotsExpended,
    },
  }

  action completeLongRest = all {
    qState.replayIndex == 2,
    val rested = completeLongRestSpellAccessFreeCast(castingState(qState))
    qState' = {
      replayIndex: 3,
      freeCastExpended: rested.freeCastPools.get(selectedSpellAccess).expended,
      spellSlotsExpended: rested.spellSlotsExpended,
    },
  }

  action step = any {
    spendFreeCast,
    completeShortRest,
    completeLongRest,
  }
}
