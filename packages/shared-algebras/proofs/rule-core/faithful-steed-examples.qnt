// -*- mode: Bluespec; -*-

module faithfulSteedExamples {
  import faithfulSteed.* from "./faithful-steed"
  import spellAccessFreeCast.* from "./spell-access-free-cast"
  import spellSlotExpenditure.* from "./spell-slot-expenditure"

  pure val otherSource: SpellAccessKey = {
    sourceUnitId: "synthetic_source",
    spellId: "find_steed",
  }
  pure val prior: SpellAccessCastingState = {
    freeCastPools: Map(otherSource -> { capacity: 1, expended: 1 }),
    spellSlotsExpended: 2,
  }

  run test_faithful_steed_prepares_find_steed_at_paladin_level_five = {
    val admitted = admitFaithfulSteedFreeCast(prior, faithfulSteedSpellAccess(5))
    all {
      assert(faithfulSteedSpellAccess(4) == FaithfulSteedUnavailable),
      assert(admitFaithfulSteedFreeCast(prior, faithfulSteedSpellAccess(4)) == prior),
      assert(faithfulSteedSpellAccess(5) == FaithfulSteedAlwaysPrepared),
      assert(faithfulSteedAccessKey.spellId == "find_steed"),
      assert(faithfulSteedSpellAccess(6) == faithfulSteedSpellAccess(5)),
      assert(admitted.freeCastPools.get(faithfulSteedAccessKey) == { capacity: 1, expended: 0 }),
      assert(admitted.freeCastPools.get(otherSource) == prior.freeCastPools.get(otherSource)),
      assert(admitted.spellSlotsExpended == prior.spellSlotsExpended),
    }
  }

  run test_faithful_steed_spends_only_its_own_pool_and_leaves_slot_route_open = {
    val admitted = admitFaithfulSteedFreeCast(prior, faithfulSteedSpellAccess(5))
    val spent = spendSpellAccessFreeCast(admitted, faithfulSteedAccessKey)
    val ordinarySlot = { slotLedger: { slotLevel: 2, slotsRemaining: 1 }, slotSpellCastThisTurn: false }
    all {
      assert(canSpendSpellAccessFreeCast(admitted, faithfulSteedAccessKey)),
      assert(spent.freeCastPools.get(faithfulSteedAccessKey).expended == 1),
      assert(spent.freeCastPools.get(otherSource) == prior.freeCastPools.get(otherSource)),
      assert(spent.spellSlotsExpended == admitted.spellSlotsExpended),
      assert(not(canSpendSpellAccessFreeCast(spent, faithfulSteedAccessKey))),
      assert(spendSpellAccessFreeCast(spent, faithfulSteedAccessKey) == spent),
      assert(canExpendSpellSlot(ordinarySlot, SpellSlotExpenditureRequired({ slotLevel: 2 }))),
    }
  }

  run test_faithful_steed_rederivation_and_short_rest_preserve_spend_until_long_rest = {
    val admitted = admitFaithfulSteedFreeCast(prior, faithfulSteedSpellAccess(5))
    val spent = spendSpellAccessFreeCast(admitted, faithfulSteedAccessKey)
    val advanced = admitFaithfulSteedFreeCast(spent, faithfulSteedSpellAccess(6))
    val shortRested = completeShortRestSpellAccessFreeCast(advanced)
    val longRested = completeLongRestSpellAccessFreeCast(shortRested)
    all {
      assert(advanced == spent),
      assert(shortRested == spent),
      assert(not(canSpendSpellAccessFreeCast(shortRested, faithfulSteedAccessKey))),
      assert(canSpendSpellAccessFreeCast(longRested, faithfulSteedAccessKey)),
      assert(longRested.freeCastPools.get(faithfulSteedAccessKey).expended == 0),
    }
  }
}
