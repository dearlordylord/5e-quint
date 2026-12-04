// -*- mode: Bluespec; -*-

module spellAccessFreeCastTests {
  import spellAccessFreeCast.* from "./spell-access-free-cast"

  pure val firstAccess: SpellAccessKey = {
    sourceUnitId: "synthetic_source_a",
    spellId: "synthetic_spell",
  }

  pure val secondAccess: SpellAccessKey = {
    sourceUnitId: "synthetic_source_b",
    spellId: "synthetic_spell",
  }

  pure val fresh: SpellAccessCastingState = {
    freeCastPools: Map(
      firstAccess -> { capacity: 1, expended: 0 },
      secondAccess -> { capacity: 1, expended: 0 },
    ),
    spellSlotsExpended: 1,
  }

  run sourceAndSpellFormCompoundIdentity = {
    val otherSpell = { sourceUnitId: firstAccess.sourceUnitId, spellId: "synthetic_other_spell" }
    all {
      assert(sameSpellAccess(firstAccess, firstAccess)),
      assert(not(sameSpellAccess(firstAccess, secondAccess))),
      assert(not(sameSpellAccess(firstAccess, otherSpell))),
    }
  }

  run exactSpendAndKeyIsolationAndSlotIndependence = {
    val spent = spendSpellAccessFreeCast(fresh, firstAccess)
    all {
      assert(canSpendSpellAccessFreeCast(fresh, firstAccess)),
      assert(spent.freeCastPools.get(firstAccess).expended == 1),
      assert(spent.freeCastPools.get(secondAccess).expended == 0),
      assert(spent.spellSlotsExpended == fresh.spellSlotsExpended),
      assert(canSpendSpellAccessFreeCast(spent, secondAccess)),
      assert(not(canSpendSpellAccessFreeCast(spent, firstAccess))),
      assert(spendSpellAccessFreeCast(spent, firstAccess) == spent),
    }
  }

  run eligiblePreparedSpellsUseOneSharedPool = {
    val pool = { capacity: 1, expended: 0 }
    val circle = "synthetic_circle_spells"
    val first = { sourceUnitId: circle, level: 1 }
    val other = { sourceUnitId: circle, level: 3 }
    val cantrip = { sourceUnitId: circle, level: 0 }
    val otherPreparation = { ...first, sourceUnitId: "synthetic_class_preparation" }
    val spent = spendSharedPreparedSpellFreeCast(pool, circle, first)
    all {
      assert(canSpendSharedPreparedSpellFreeCast(pool, circle, first)),
      assert(canSpendSharedPreparedSpellFreeCast(pool, circle, other)),
      assert(spendSharedPreparedSpellFreeCast(pool, circle, cantrip) == pool),
      assert(spendSharedPreparedSpellFreeCast(pool, circle, otherPreparation) == pool),
      assert(spent == { capacity: 1, expended: 1 }),
      assert(spendSharedPreparedSpellFreeCast(spent, circle, other) == spent),
    }
  }

  run restLifecycle = {
    val spent = spendSpellAccessFreeCast(fresh, firstAccess)
    val shortRested = completeShortRestSpellAccessFreeCast(spent)
    val longRested = completeLongRestSpellAccessFreeCast(shortRested)
    all {
      assert(shortRested.freeCastPools.get(firstAccess).expended == 1),
      assert(shortRested.freeCastPools.get(secondAccess).expended == 0),
      assert(longRested.freeCastPools.get(firstAccess).expended == 0),
      assert(longRested.freeCastPools.get(secondAccess).expended == 0),
      assert(longRested.spellSlotsExpended == fresh.spellSlotsExpended),
    }
  }

  // SRD 5.2.1 classes.md, Ranger Features and Level 1: Favored Enemy.
  run threeFreeCastsSettleAgainstOneCasterAndSource = {
    val ready = {
      ...fresh,
      freeCastPools: fresh.freeCastPools.put(firstAccess, { capacity: 3, expended: 0 }),
    }
    val firstSettled = settleSpellAccessFreeCast(ready, firstAccess, 3, 2)
    val secondSettled = settleSpellAccessFreeCast(firstSettled, firstAccess, 3, 1)
    val exhausted = settleSpellAccessFreeCast(secondSettled, firstAccess, 3, 0)
    val unknownSpell = { ...firstAccess, spellId: "synthetic_other_spell" }
    val unknownSource = { ...firstAccess, sourceUnitId: "synthetic_source_c" }
    val rested = completeLongRestSpellAccessFreeCast(exhausted)
    all {
      assert(firstSettled.freeCastPools.get(firstAccess) == { capacity: 3, expended: 1 }),
      assert(secondSettled.freeCastPools.get(firstAccess) == { capacity: 3, expended: 2 }),
      assert(exhausted.freeCastPools.get(firstAccess) == { capacity: 3, expended: 3 }),
      assert(legalSpellAccessCastingState(exhausted)),
      assert(not(canSpendSpellAccessFreeCast(exhausted, firstAccess))),
      assert(spendSpellAccessFreeCast(exhausted, firstAccess) == exhausted),
      assert(exhausted.freeCastPools.get(secondAccess) == ready.freeCastPools.get(secondAccess)),
      assert(exhausted.spellSlotsExpended == ready.spellSlotsExpended),
      assert(settleSpellAccessFreeCast(exhausted, firstAccess, 3, 0) == exhausted),
      assert(settleSpellAccessFreeCast(exhausted, firstAccess, 2, 1) == exhausted),
      assert(settleSpellAccessFreeCast(exhausted, firstAccess, 3, 4) == exhausted),
      assert(settleSpellAccessFreeCast(exhausted, firstAccess, 3, -1) == exhausted),
      assert(settleSpellAccessFreeCast(exhausted, unknownSpell, 3, 2) == exhausted),
      assert(settleSpellAccessFreeCast(exhausted, unknownSource, 3, 2) == exhausted),
      assert(completeShortRestSpellAccessFreeCast(exhausted) == exhausted),
      assert(rested == ready),
    }
  }
}
