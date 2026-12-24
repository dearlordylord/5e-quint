// -*- mode: Bluespec; -*-
module statBlockOpportunityAttackAndReactionTraitsTests {
  import statBlockOpportunityAttackAndReactionTraits.* from "./stat-block-opportunity-attack-and-reaction-traits"

  run agileNeverProvokesAndFlybyOnlyWhenNotFlying = all {
    assert(movementMayProvoke(NoUnprovokingMovement, Flies)),
    assert(movementMayProvoke(NoUnprovokingMovement, MovesAnotherWay)),
    assert(not(movementMayProvoke(AnyMovementUnprovoking, Flies))),
    assert(not(movementMayProvoke(AnyMovementUnprovoking, MovesAnotherWay))),
    assert(not(movementMayProvoke(FlyingUnprovoking, Flies))),
    assert(movementMayProvoke(FlyingUnprovoking, MovesAnotherWay)),
  }

  run aSpentReactionComesBackOnEveryTurnOnlyWithTheTrait = all {
    assert(not(reactionAvailableAfterTurnStart(RegainsAtStartOfOwnTurn, false, false))),
    assert(reactionAvailableAfterTurnStart(RegainsAtStartOfOwnTurn, true, false)),
    assert(reactionAvailableAfterTurnStart(RegainsAtStartOfOwnTurn, false, true)),
    assert(reactionAvailableAfterTurnStart(RegainsAtStartOfEveryTurn, false, false)),
    assert(reactionAvailableAfterTurnStart(RegainsAtStartOfEveryTurn, true, false)),
  }
}
