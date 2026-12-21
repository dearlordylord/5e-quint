// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL_EFFECTS.SAME_SPELL_AREA_OVERLAP

module battleRuntimeSameSpellAreaOverlapMbt {
  import sameSpellAreaOverlap.* from "../shared-algebras/proofs/rule-core/same-spell-area-overlap"

  // RAW anchor: .references/srd-5.2.1/spells.md#Combining Spell Effects.
  //
  // Each step starts a battle afresh: the first caster casts Conjure Woodland
  // Beings at level 4 or 5 on its turn; the second caster, later in the
  // round, casts Conjure Woodland Beings or Spirit Guardians at level 4 or 5.
  // On the saver's next turn the other casting may make it save first, with
  // the table saying the triggered area doesn't hold it then; then the saver
  // ends its turn in the triggered area, with the table's fact about the
  // other area. The runtime offers the save exactly when the model says the
  // triggered casting applies.

  type OverlapOutcome =
    | Init
    | SaveOffered
    | Outranked
    | SavedAgainstRival
    | NeedsFacts
    | UnknownFact

  type OverlapWitnessState = {
    qOutcome: OverlapOutcome,
  }

  var qState: OverlapWitnessState

  // Twice the average of a Conjure Woodland Beings casting's damage: 5d8 at
  // level 4, one more d8 per level above.
  pure def woodlandPotency(level: int): int = (level + 1) * 9

  pure def outcomeOf(decision: OverlapDecision): OverlapOutcome =
    match decision {
      | OverlapApplies => SaveOffered
      | OutrankedByRival => Outranked
      | SavedAgainstRivalThisTurn => SavedAgainstRival
      | NeedsMembershipFacts => NeedsFacts
      | NeedsRivalSightFacts => NeedsFacts
      | UnknownRivalFact => UnknownFact
    }

  pure def rivalFact(fact: str): RivalFact =
    if (fact == "holds") HoldsSaver
    else if (fact == "unseen") HoldsUnseenSaver
    else if (fact == "outside") OutsideArea
    else NoFact

  action init = qState' = { qOutcome: Init }

  action doTrigger = {
    nondet firstLevel = Set(4, 5).oneOf()
    nondet secondLevel = Set(4, 5).oneOf()
    nondet sameSpell = Set(true, false).oneOf()
    nondet triggerSecond = Set(true, false).oneOf()
    nondet fact = Set("none", "holds", "outside", "unseen").oneOf()
    nondet priorOtherSave = Set(true, false).oneOf()
    val first: AreaCasting = {
      potency: woodlandPotency(firstLevel),
      castRound: 1,
      castTurn: 0,
      savedSaverThisTurn: priorOtherSave and triggerSecond,
    }
    val second: AreaCasting = {
      potency: woodlandPotency(secondLevel),
      castRound: 1,
      castTurn: 2,
      savedSaverThisTurn: priorOtherSave and not(triggerSecond),
    }
    val triggered = if (triggerSecond) second else first
    val other = if (triggerSecond) first else second
    qState' = {
      qOutcome: outcomeOf(overlapDecision(triggered, [
        { casting: other, sameSpell: sameSpell, fact: rivalFact(fact) },
      ])),
    }
  }

  action step = any {
    doTrigger,
  }
}
