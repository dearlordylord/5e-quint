// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.BONUS_ACTION_EFFECT

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed: "Fell
//   Glare (Fiend Only; Recharges after a Long Rest). Wisdom Saving Throw: DC
//   equals your spell save DC, one creature within 60 feet the steed can see.
//   Failure: The target has the Frightened condition until the end of your next
//   turn." "Fey Step (Fey Only; Recharges after a Long Rest). The steed
//   teleports, along with its rider, to an unoccupied space of your choice up to
//   60 feet away from itself." "Healing Touch (Celestial Only; Recharges after a
//   Long Rest). One creature within 5 feet of the steed regains a number of Hit
//   Points equal to 2d8 plus the spell's level."
// - .references/srd-5.2.1/playing-the-game.md, "Bonus Actions": "You can take
//   only one Bonus Action on your turn"; "anything that deprives you of your
//   ability to take actions also prevents you from taking a Bonus Action."
// - .references/srd-5.2.1/spells.md, "Slow": "it can take either an action or a
//   Bonus Action, not both"; "Stinking Cloud": "the creature can't take an action
//   or a Bonus Action"; classes.md, "Abjure Foes": "a target can do only one of
//   the following on its turns: move, take an action, or take a Bonus Action."
// - .references/srd-5.2.1/spells.md, "Resilient Sphere": "Nothing—not physical
//   objects, energy, or other spell effects—can pass through the barrier, in or
//   out".
//
// Scope: one creature and what is left of the turn it takes, on its own place in
// the Initiative order or on its rider's turn. That a controlled mount can take
// its Bonus Action then is a reading (ASSUMPTIONS.md A214). How far a target or a
// destination is, and what the creature can see, are the table's facts.

module statBlockBonusActionEffects {
  pure val HEALING_REACH_FEET = 5
  pure val GLARE_RANGE_FEET = 60
  pure val TELEPORT_RANGE_FEET = 60

  type TurnPart = MovePart | ActionPart | BonusActionPart

  // What an effect leaves of each of the creature's turns.
  type TurnLimit = Unlimited | NeitherActionNorBonusAction | ActionOrBonusAction | OneOfThree

  type TurnSpent = { moved: bool, actionTaken: bool, bonusActionTaken: bool }

  pure val NOTHING_SPENT: TurnSpent =
    { moved: false, actionTaken: false, bonusActionTaken: false }

  pure def isSpent(spent: TurnSpent, part: TurnPart): bool =
    match part {
      | MovePart => spent.moved
      | ActionPart => spent.actionTaken
      | BonusActionPart => spent.bonusActionTaken
    }

  pure def anotherIsSpent(spent: TurnSpent, part: TurnPart, parts: Set[TurnPart]): bool =
    parts.exists(other => other != part and isSpent(spent, other))

  // A creature can go on with a move it has begun, but it has one action and one
  // Bonus Action.
  pure def turnHasLeft(limit: TurnLimit, spent: TurnSpent, part: TurnPart): bool = and {
    part == MovePart or not(isSpent(spent, part)),
    match limit {
      | Unlimited => true
      | NeitherActionNorBonusAction => part == MovePart
      | ActionOrBonusAction =>
          part == MovePart or not(anotherIsSpent(spent, part, Set(ActionPart, BonusActionPart)))
      | OneOfThree =>
          not(anotherIsSpent(spent, part, Set(MovePart, ActionPart, BonusActionPart)))
    },
  }

  pure def afterSpending(spent: TurnSpent, part: TurnPart): TurnSpent =
    match part {
      | MovePart => { ...spent, moved: true }
      | ActionPart => { ...spent, actionTaken: true }
      | BonusActionPart => { ...spent, bonusActionTaken: true }
    }

  type Taker = { usesLeft: int, canAct: bool, limit: TurnLimit, spent: TurnSpent }

  pure def canTakeBonusActionEffect(taker: Taker): bool = and {
    taker.usesLeft > 0,
    taker.canAct,
    turnHasLeft(taker.limit, taker.spent, BonusActionPart),
  }

  pure def afterTakingBonusActionEffect(taker: Taker): Taker = {
    ...taker,
    usesLeft: taker.usesLeft - 1,
    spent: afterSpending(taker.spent, BonusActionPart),
  }

  // Whether a spell's barrier around either creature keeps the two apart. It has
  // nobody to keep a creature from but others.
  pure def barrierSeparates(isItself: bool, eitherEnclosed: bool): bool =
    eitherEnclosed and not(isItself)

  pure def canHeal(distanceFeet: int, isItself: bool, eitherEnclosed: bool): bool = and {
    distanceFeet <= HEALING_REACH_FEET,
    not(barrierSeparates(isItself, eitherEnclosed)),
  }

  pure def canGlareAt(
    distanceFeet: int, isItself: bool, seesTarget: bool, eitherEnclosed: bool
  ): bool = and {
    not(isItself),
    seesTarget,
    distanceFeet <= GLARE_RANGE_FEET,
    not(barrierSeparates(isItself, eitherEnclosed)),
  }

  // Another space: it need not see the one it goes to.
  pure def canTeleportTo(distanceFeet: int, unoccupied: bool): bool =
    and { unoccupied, distanceFeet > 0, distanceFeet <= TELEPORT_RANGE_FEET }

  // How many ends of the summoner's turns the condition lasts to. "Until the end
  // of your next turn": the turn under way isn't the next.
  type Fear = NotAfraid | AfraidForTurnEnds(int)

  pure def fearAfterSave(earlier: Fear, succeeded: bool, onSummonersTurn: bool): Fear =
    if (succeeded) earlier else AfraidForTurnEnds(if (onSummonersTurn) 2 else 1)

  pure def isAfraid(fear: Fear): bool =
    match fear {
      | NotAfraid => false
      | AfraidForTurnEnds(_) => true
    }

  pure def afterSummonersTurnEnds(fear: Fear): Fear =
    match fear {
      | NotAfraid => NotAfraid
      | AfraidForTurnEnds(ends) => if (ends <= 1) NotAfraid else AfraidForTurnEnds(ends - 1)
    }
}
