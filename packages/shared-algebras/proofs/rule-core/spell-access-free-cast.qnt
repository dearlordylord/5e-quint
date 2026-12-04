// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner SHEET.SPELL_ACCESS.FREE_CAST_LIFECYCLE

module spellAccessFreeCast {
  type SpellAccessKey = {
    sourceUnitId: str,
    spellId: str,
  }

  type FreeCastPool = { capacity: int, expended: int }

  // One caster owns this ledger. Each source and spell pair owns its pool.
  type SpellAccessCastingState = {
    freeCastPools: SpellAccessKey -> FreeCastPool,
    spellSlotsExpended: int,
  }

  // SRD 5.2.1 classes.md, Level 6: Natural Recovery.
  type PreparedFeatureSpell = { sourceUnitId: str, level: int }

  pure def canSpendSharedPreparedSpellFreeCast(
    pool: FreeCastPool,
    eligiblePreparationSource: str,
    spell: PreparedFeatureSpell,
  ): bool = and {
    spell.sourceUnitId == eligiblePreparationSource,
    spell.level >= 1,
    pool.capacity > 0,
    pool.expended >= 0,
    pool.expended < pool.capacity,
  }

  pure def spendSharedPreparedSpellFreeCast(
    pool: FreeCastPool,
    eligiblePreparationSource: str,
    spell: PreparedFeatureSpell,
  ): FreeCastPool =
    if (canSpendSharedPreparedSpellFreeCast(pool, eligiblePreparationSource, spell)) {
      { ...pool, expended: pool.expended + 1 }
    } else pool

  pure def sameSpellAccess(first: SpellAccessKey, second: SpellAccessKey): bool = and {
    first.sourceUnitId == second.sourceUnitId,
    first.spellId == second.spellId,
  }

  pure def legalSpellAccessCastingState(state: SpellAccessCastingState): bool = and {
    state.freeCastPools.keys().forall(accessKey => {
      val pool = state.freeCastPools.get(accessKey)
      all { pool.capacity > 0, pool.expended >= 0, pool.expended <= pool.capacity }
    }),
    state.spellSlotsExpended >= 0,
  }

  pure def canSpendSpellAccessFreeCast(
    state: SpellAccessCastingState,
    accessKey: SpellAccessKey
  ): bool = and {
    legalSpellAccessCastingState(state),
    if (state.freeCastPools.keys().contains(accessKey)) {
      val pool = state.freeCastPools.get(accessKey)
      pool.expended < pool.capacity
    } else false,
  }

  pure def spendSpellAccessFreeCast(
    state: SpellAccessCastingState,
    accessKey: SpellAccessKey
  ): SpellAccessCastingState =
    if (canSpendSpellAccessFreeCast(state, accessKey)) {
      val pool = state.freeCastPools.get(accessKey)
      {
        ...state,
        freeCastPools: state.freeCastPools.put(accessKey, { ...pool, expended: pool.expended + 1 }),
      }
    } else state

  pure def canSettleSpellAccessFreeCast(
    state: SpellAccessCastingState,
    accessKey: SpellAccessKey,
    battleCapacity: int,
    remaining: int
  ): bool = and {
    legalSpellAccessCastingState(state),
    if (state.freeCastPools.keys().contains(accessKey)) {
      and {
        state.freeCastPools.get(accessKey).capacity == battleCapacity,
        remaining >= 0,
        remaining <= battleCapacity,
      }
    } else false,
  }

  // The battle snapshot replaces the expenditure for its owned access.
  pure def settleSpellAccessFreeCast(
    state: SpellAccessCastingState,
    accessKey: SpellAccessKey,
    battleCapacity: int,
    remaining: int
  ): SpellAccessCastingState =
    if (canSettleSpellAccessFreeCast(state, accessKey, battleCapacity, remaining))
      {
        ...state,
        freeCastPools: state.freeCastPools.put(
          accessKey,
          { capacity: battleCapacity, expended: battleCapacity - remaining }
        ),
      }
    else state

  pure def completeShortRestSpellAccessFreeCast(state: SpellAccessCastingState): SpellAccessCastingState =
    state

  pure def completeLongRestSpellAccessFreeCast(state: SpellAccessCastingState): SpellAccessCastingState =
    {
      ...state,
      freeCastPools: state.freeCastPools.keys().mapBy(accessKey => {
        val pool = state.freeCastPools.get(accessKey)
        { ...pool, expended: 0 }
      }),
    }
}
