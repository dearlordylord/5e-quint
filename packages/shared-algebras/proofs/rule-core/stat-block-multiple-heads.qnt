// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.MULTIPLE_HEADS BATTLE.STAT_BLOCK.OPPORTUNITY_ATTACK_REACTION_PER_HEAD

// RAW anchors:
// - monsters-A-Z.md, "Hydra", Multiple Heads: "Whenever the hydra takes 25
//   damage or more on a single turn, one of its heads dies. The hydra dies if
//   all its heads are dead. At the end of each of its turns when it has at least
//   one living head, the hydra grows two heads for each of its heads that died
//   since its last turn, unless it has taken Fire damage since its last turn.
//   The hydra regains 20 Hit Points when it grows new heads."
// - monsters-A-Z.md, "Hydra", Reactive Heads: "For each head the hydra has
//   beyond one, it gets an extra Reaction that can be used only for Opportunity
//   Attacks."
// - monsters-A-Z.md, "Hydra", Multiattack: "The hydra makes as many Bite attacks
//   as it has heads."
// - rules-glossary.md, "Dead": "A dead creature has no Hit Points and can't
//   regain them unless it is first revived".
module statBlockMultipleHeads {
  type HeadsTrait = {
    headDiesAtDamageInTurn: int,
    headsGrownPerDeadHead: int,
    hitPointsRegainedOnGrowth: int,
  }

  type Heads = {
    livingHeads: int,
    headsDiedSinceLastTurn: int,
    damageTakenThisTurn: int,
    growthPrevented: bool,
    opportunityAttackReactionsSpent: int,
  }

  type ReactionPayment = ExtraReactionOfAHead | OrdinaryReaction | NoReactionLeft

  pure def allItsHeads(heads: int): Heads = {
    livingHeads: heads,
    headsDiedSinceLastTurn: 0,
    damageTakenThisTurn: 0,
    growthPrevented: false,
    opportunityAttackReactionsSpent: 0,
  }

  /// One head at most dies a turn, by the damage that brings the turn's total
  /// to what kills one (ASSUMPTIONS.md A157).
  pure def headDies(trait: HeadsTrait, heads: Heads, damage: int): bool =
    and {
      heads.livingHeads > 0,
      heads.damageTakenThisTurn < trait.headDiesAtDamageInTurn,
      heads.damageTakenThisTurn + damage >= trait.headDiesAtDamageInTurn,
    }

  pure def afterDamage(
    trait: HeadsTrait,
    heads: Heads,
    damage: int,
    damageKeepsHeadsFromGrowing: bool,
  ): Heads =
    if (damage <= 0 or heads.livingHeads == 0) heads
    else {
      pure val died = if (headDies(trait, heads, damage)) 1 else 0
      {
        livingHeads: heads.livingHeads - died,
        headsDiedSinceLastTurn: heads.headsDiedSinceLastTurn + died,
        damageTakenThisTurn: heads.damageTakenThisTurn + damage,
        growthPrevented: heads.growthPrevented or damageKeepsHeadsFromGrowing,
        opportunityAttackReactionsSpent: heads.opportunityAttackReactionsSpent,
      }
    }

  pure def creatureDies(before: Heads, after: Heads): bool =
    before.livingHeads > 0 and after.livingHeads == 0

  /// None on a creature its Hit Points killed, though it has heads left.
  pure def headsGrown(trait: HeadsTrait, heads: Heads, creatureIsDead: bool): int =
    if (creatureIsDead or heads.livingHeads == 0 or heads.growthPrevented) 0
    else heads.headsDiedSinceLastTurn * trait.headsGrownPerDeadHead

  /// What a head that Fire kept from growing back lost, a later turn doesn't
  /// give back: each turn looks only at the heads that died since the last.
  pure def afterOwnTurn(trait: HeadsTrait, heads: Heads, creatureIsDead: bool): Heads =
    if (creatureIsDead or heads.livingHeads == 0) heads
    else {
      livingHeads: heads.livingHeads + headsGrown(trait, heads, creatureIsDead),
      headsDiedSinceLastTurn: 0,
      damageTakenThisTurn: heads.damageTakenThisTurn,
      growthPrevented: false,
      opportunityAttackReactionsSpent: heads.opportunityAttackReactionsSpent,
    }

  /// Once for the growth, however many heads grow.
  pure def hitPointsRegained(trait: HeadsTrait, heads: Heads, creatureIsDead: bool): int =
    if (headsGrown(trait, heads, creatureIsDead) > 0) trait.hitPointsRegainedOnGrowth else 0

  /// Returned to life, a creature that died with its last head has it again.
  pure def afterRevival(heads: Heads): Heads =
    if (heads.livingHeads > 0) heads
    else {
      livingHeads: 1,
      headsDiedSinceLastTurn:
        if (heads.headsDiedSinceLastTurn > 0) heads.headsDiedSinceLastTurn - 1 else 0,
      damageTakenThisTurn: heads.damageTakenThisTurn,
      growthPrevented: heads.growthPrevented,
      opportunityAttackReactionsSpent: heads.opportunityAttackReactionsSpent,
    }

  pure def atTurnStart(heads: Heads, itsTurn: bool): Heads = {
    livingHeads: heads.livingHeads,
    headsDiedSinceLastTurn: heads.headsDiedSinceLastTurn,
    damageTakenThisTurn: 0,
    growthPrevented: heads.growthPrevented,
    opportunityAttackReactionsSpent:
      if (itsTurn) 0 else heads.opportunityAttackReactionsSpent,
  }

  /// An Opportunity Attack uses a head's extra Reaction, which has no other use,
  /// before the ordinary one.
  pure def opportunityAttackPayment(
    heads: Heads,
    reactionAvailable: bool,
  ): ReactionPayment =
    if (heads.livingHeads - 1 > heads.opportunityAttackReactionsSpent) ExtraReactionOfAHead
    else if (reactionAvailable) OrdinaryReaction
    else NoReactionLeft

  pure def afterOpportunityAttack(heads: Heads, payment: ReactionPayment): Heads =
    match payment {
      | ExtraReactionOfAHead => {
          livingHeads: heads.livingHeads,
          headsDiedSinceLastTurn: heads.headsDiedSinceLastTurn,
          damageTakenThisTurn: heads.damageTakenThisTurn,
          growthPrevented: heads.growthPrevented,
          opportunityAttackReactionsSpent: heads.opportunityAttackReactionsSpent + 1,
        }
      | OrdinaryReaction => heads
      | NoReactionLeft => heads
    }

  /// Counted when the creature takes the Multiattack.
  pure def multiattackAttacks(heads: Heads, attacksPerHead: int): int =
    heads.livingHeads * attacksPerHead
}
