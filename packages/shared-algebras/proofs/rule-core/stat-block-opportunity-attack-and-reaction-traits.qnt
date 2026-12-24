// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.UNPROVOKING_MOVEMENT BATTLE.STAT_BLOCK.REACTION_ON_EVERY_TURN

// RAW anchors:
// - animals.md, "Deer", Agile: "doesn't provoke an Opportunity Attack when it
//   moves out of an enemy's reach".
// - animals.md, "Giant Owl", Flyby: "doesn't provoke an Opportunity Attack
//   when it flies out of an enemy's reach".
// - monsters-A-Z.md, "Marilith", Reactive: "can take one Reaction on every
//   turn of combat".
// - playing-the-game.md, "Reactions": without it, "you can't take another one
//   until the start of your next turn".
module statBlockOpportunityAttackAndReactionTraits {
  type OwnMovement = Flies | MovesAnotherWay

  type UnprovokingMovement =
    | NoUnprovokingMovement
    | AnyMovementUnprovoking
    | FlyingUnprovoking

  type ReactionRegain =
    | RegainsAtStartOfOwnTurn
    | RegainsAtStartOfEveryTurn

  pure def movementMayProvoke(
    unprovoking: UnprovokingMovement,
    movement: OwnMovement,
  ): bool =
    match unprovoking {
      | NoUnprovokingMovement => true
      | AnyMovementUnprovoking => false
      | FlyingUnprovoking => movement != Flies
    }

  /// One Reaction at most is ever available: an unused one doesn't add up.
  pure def reactionAvailableAfterTurnStart(
    regain: ReactionRegain,
    startsOwnTurn: bool,
    reactionAvailable: bool,
  ): bool =
    match regain {
      | RegainsAtStartOfOwnTurn => startsOwnTurn or reactionAvailable
      | RegainsAtStartOfEveryTurn => true
    }
}
