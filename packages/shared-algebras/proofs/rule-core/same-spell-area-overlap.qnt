// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP

// Whether one casting of a damage-area spell makes a creature save, given the
// other damage-area castings in the battle and the table's facts about which
// of their areas hold the creature at that moment.
//
// RAW anchor (SRD 5.2.1): spells.md, "Combining Spell Effects": "the effects
// of the same spell cast multiple times don't combine. Instead, the most
// potent effect ... from those castings applies while their durations
// overlap. The most recent effect applies if the castings are equally potent
// and their durations overlap."
//
// Readings (ASSUMPTIONS.md A107): potency is the casting's damage dice;
// recency is the round and turn order of the turns they were cast on, and two
// castings of one turn are not ordered; the castings that hold the creature
// at once act as one effect, so it saves against them once per turn; a
// casting the table doesn't speak to is never assumed to be empty.
module sameSpellAreaOverlap {
  // potency: twice the casting's average damage. castTurn: its caster's
  // place in the turn order of the round it was cast in.
  type AreaCasting = {
    potency: int,
    castRound: int,
    castTurn: int,
    savedSaverThisTurn: bool,
  }

  // What the table said about another casting's area and the saver.
  type RivalFact =
    | NoFact
    | HoldsSaver
    | HoldsUnseenSaver
    | HoldsSaverSightUnknown
    | OutsideArea

  type OtherCasting = {
    casting: AreaCasting,
    sameSpell: bool,
    fact: RivalFact,
  }

  type OverlapDecision =
    | OverlapApplies
    | OutrankedByRival
    | SavedAgainstRivalThisTurn
    | NeedsMembershipFacts
    | NeedsRivalSightFacts
    | UnknownRivalFact

  pure def moreRecent(casting: AreaCasting, other: AreaCasting): bool =
    casting.castRound > other.castRound or
    (casting.castRound == other.castRound and casting.castTurn > other.castTurn)

  pure def outranks(rival: AreaCasting, casting: AreaCasting): bool =
    rival.potency > casting.potency or
    (rival.potency == casting.potency and moreRecent(rival, casting))

  pure def hasFact(other: OtherCasting): bool =
    match other.fact {
      | NoFact => false
      | HoldsSaver => true
      | HoldsUnseenSaver => true
      | HoldsSaverSightUnknown => true
      | OutsideArea => true
    }

  pure def holdsSaver(other: OtherCasting): bool =
    match other.fact {
      | HoldsSaver => true
      | HoldsUnseenSaver => true
      | HoldsSaverSightUnknown => true
      | NoFact => false
      | OutsideArea => false
    }

  pure def overlapDecision(casting: AreaCasting, others: List[OtherCasting]): OverlapDecision = {
    val holding = others.select(o => o.sameSpell and holdsSaver(o))
    val stronger = holding.select(o => outranks(o.casting, casting))
    if (others.select(o => not(o.sameSpell) and hasFact(o)).length() > 0) UnknownRivalFact
    else if (others.select(o => o.sameSpell and not(hasFact(o))).length() > 0) NeedsMembershipFacts
    else if (holding.select(o => o.casting.savedSaverThisTurn).length() > 0) SavedAgainstRivalThisTurn
    else if (stronger.select(o => o.fact == HoldsSaver).length() > 0) OutrankedByRival
    else if (stronger.select(o => o.fact == HoldsSaverSightUnknown).length() > 0) NeedsRivalSightFacts
    else OverlapApplies
  }
}
