// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ROLLED_TURN_BEHAVIOR
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-confusion

module spellRolledTurnBehaviorCore {
  // SRD 5.2.1 spells.md, Confusion: the target "must roll 1d10 at the start of
  // each of its turns to determine its behavior for that turn".
  type TurnDirection = North | East | South | West

  type TurnBehavior =
    | MovesInDirection(TurnDirection)
    | NeitherMovesNorActs
    | MakesOneMeleeAttack
    | ChoosesItsBehavior

  // "Roll 1d4 for the direction: 1, north; 2, east; 3, south; or 4, west."
  pure def turnDirection(d4: int): TurnDirection =
    if (d4 == 1) North
    else if (d4 == 2) East
    else if (d4 == 3) South
    else West

  // The direction die is only rolled on a 1.
  pure def turnBehavior(d10: int, d4: int): TurnBehavior =
    if (d10 == 1) MovesInDirection(turnDirection(d4))
    else if (d10 <= 6) NeitherMovesNorActs
    else if (d10 <= 8) MakesOneMeleeAttack
    else ChoosesItsBehavior

  pure def mayMove(behavior: TurnBehavior): bool =
    match behavior {
      | MovesInDirection(_) => true
      | NeitherMovesNorActs => false
      | MakesOneMeleeAttack => false
      | ChoosesItsBehavior => true
    }

  // An action other than the one attack a 7 or 8 calls for.
  pure def mayTakeAnyAction(behavior: TurnBehavior): bool =
    behavior == ChoosesItsBehavior

  // attacksPerAction counts Extra Attack, which a 7 or 8 leaves no room for.
  pure def mayMakeMeleeAttack(behavior: TurnBehavior, attacksMade: int, attacksPerAction: int): bool =
    match behavior {
      | MovesInDirection(_) => false
      | NeitherMovesNorActs => false
      | MakesOneMeleeAttack => attacksMade == 0
      | ChoosesItsBehavior => attacksMade < attacksPerAction
    }

  // The castings on a creature, in the order they began. Each has its own save
  // at the end of the creature's turns: "ending the spell on itself on a
  // success".
  pure def castingsAfterSaves(castings: List[int], saved: Set[int]): List[int] =
    castings.select(casting => not(saved.contains(casting)))

  // "The most recent effect applies if the castings are equally potent."
  // Undefined for a creature with no casting on it, which doesn't roll.
  pure def castingRolledFor(castings: List[int]): int =
    castings[castings.length() - 1]

  // "that target can't take Bonus Actions or Reactions"
  pure def mayTakeBonusActionOrReaction(castings: List[int]): bool =
    castings.length() == 0

  // "The Sphere's radius increases by 5 feet for each spell slot level above 4."
  pure def sphereRadiusFeet(slotLevel: int): int =
    10 + 5 * (slotLevel - 4)
}
