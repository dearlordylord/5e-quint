// -*- mode: Bluespec; -*-

module sameSpellAreaOverlapExamples {
  import sameSpellAreaOverlap.* from "./same-spell-area-overlap"

  // Level 4 and level 5 Conjure Woodland Beings: 5d8 and 6d8.
  pure val level4: AreaCasting = { potency: 45, castRound: 1, castTurn: 0, savedSaverThisTurn: false }
  pure val level5: AreaCasting = { ...level4, potency: 54 }
  pure val later4: AreaCasting = { ...level4, castTurn: 2 }
  pure val sameTurn4: AreaCasting = { ...level4 }

  pure def rival(casting: AreaCasting, fact: RivalFact): OtherCasting =
    { casting: casting, sameSpell: true, fact: fact }

  // One casting alone, or beside a different spell, always applies.
  run test_single_and_different_spells = all {
    assert(overlapDecision(level4, []) == OverlapApplies),
    assert(overlapDecision(level4, [{ casting: later4, sameSpell: false, fact: NoFact }]) == OverlapApplies),
    assert(overlapDecision(level4, [{ casting: later4, sameSpell: false, fact: HoldsSaver }]) == UnknownRivalFact),
  }

  // Equally potent: the most recent applies; the older one doesn't.
  run test_recency = all {
    assert(overlapDecision(later4, [rival(level4, HoldsSaver)]) == OverlapApplies),
    assert(overlapDecision(level4, [rival(later4, HoldsSaver)]) == OutrankedByRival),
  }

  // More potent beats more recent.
  run test_potency = all {
    assert(overlapDecision(level5, [rival(later4, HoldsSaver)]) == OverlapApplies),
    assert(overlapDecision(later4, [rival(level5, HoldsSaver)]) == OutrankedByRival),
  }

  run test_only_eligible_rivals_displace_a_casting = all {
    assert(overlapDecision(level4, [rival(level5, HoldsUnseenSaver)]) == OverlapApplies),
    assert(overlapDecision(level4, [rival(level5, HoldsSaverSightUnknown)]) == NeedsRivalSightFacts),
    assert(overlapDecision(level5, [rival(level4, HoldsSaverSightUnknown)]) == OverlapApplies),
    assert(overlapDecision(level4, [rival({ ...level5, savedSaverThisTurn: true }, HoldsUnseenSaver)]) == SavedAgainstRivalThisTurn),
  }

  // Castings of one turn aren't ordered: neither outranks the other.
  run test_same_turn_ties = all {
    assert(overlapDecision(level4, [rival(sameTurn4, HoldsSaver)]) == OverlapApplies),
    assert(overlapDecision(sameTurn4, [rival(level4, HoldsSaver)]) == OverlapApplies),
  }

  // A rival the table doesn't speak to is never assumed empty; one outside
  // the creature's space doesn't matter.
  run test_membership_facts = all {
    assert(overlapDecision(level4, [rival(level5, NoFact)]) == NeedsMembershipFacts),
    assert(overlapDecision(level4, [rival(level5, OutsideArea)]) == OverlapApplies),
  }

  // Castings that hold the creature at once share one save per turn; a
  // casting that saved it before it entered this area doesn't.
  run test_one_save_per_turn = all {
    assert(overlapDecision(level5, [rival({ ...later4, savedSaverThisTurn: true }, HoldsSaver)]) == SavedAgainstRivalThisTurn),
    assert(overlapDecision(level5, [rival({ ...later4, savedSaverThisTurn: true }, OutsideArea)]) == OverlapApplies),
  }
}
