// -*- mode: Bluespec; -*-
module rolledTurnBehaviorMbt {
  import spellRolledTurnBehaviorCore.* from "../shared-algebras/proofs/rule-core/spell-rolled-turn-behavior-core"

  // One turn of a creature that failed its save against Confusion and has
  // Extra Attack, then its save at the end of that turn.
  var qIndex: int
  var qDirection: int
  var qMayMove: bool
  var qMayDodge: bool
  var qMayAttack: bool
  var qMayAttackAgain: bool
  var qMayTakeBonusAction: bool
  var qMayTakeReactionAfterSave: bool

  pure val casting = 1
  pure val attacksPerAction = 2
  pure val noDirection = 0

  // The face of the direction die the creature moves by.
  pure def directionFace(behavior: TurnBehavior): int =
    match behavior {
      | MovesInDirection(direction) =>
        match direction {
          | North => 1
          | East => 2
          | South => 3
          | West => 4
        }
      | NeitherMovesNorActs => noDirection
      | MakesOneMeleeAttack => noDirection
      | ChoosesItsBehavior => noDirection
    }

  action init = all {
    qIndex' = 0,
    qDirection' = noDirection,
    qMayMove' = false,
    qMayDodge' = false,
    qMayAttack' = false,
    qMayAttackAgain' = false,
    qMayTakeBonusAction' = false,
    qMayTakeReactionAfterSave' = false,
  }

  action observeTurn(index: int, d10: int, d4: int, saveSucceeds: bool): bool = {
    val behavior = turnBehavior(d10, d4)
    val remaining = castingsAfterSaves([casting], if (saveSucceeds) Set(casting) else Set())
    all {
      qIndex == 0,
      qIndex' = index,
      qDirection' = directionFace(behavior),
      qMayMove' = mayMove(behavior),
      qMayDodge' = mayTakeAnyAction(behavior),
      qMayAttack' = mayMakeMeleeAttack(behavior, 0, attacksPerAction),
      qMayAttackAgain' = mayMakeMeleeAttack(behavior, 1, attacksPerAction),
      qMayTakeBonusAction' = mayTakeBonusActionOrReaction([casting]),
      qMayTakeReactionAfterSave' = mayTakeBonusActionOrReaction(remaining),
    }
  }

  action doMovesInDirection = observeTurn(1, 1, 3, false)
  action doNeitherMovesNorActs = observeTurn(2, 6, 1, false)
  action doMakesOneMeleeAttack = observeTurn(3, 7, 1, false)
  action doChoosesItsBehavior = observeTurn(4, 9, 1, true)

  action replayMovesInDirection = any { doMovesInDirection }
  action replayNeitherMovesNorActs = any { doNeitherMovesNorActs }
  action replayMakesOneMeleeAttack = any { doMakesOneMeleeAttack }
  action replayChoosesItsBehavior = any { doChoosesItsBehavior }

  action step = any {
    doMovesInDirection,
    doNeitherMovesNorActs,
    doMakesOneMeleeAttack,
    doChoosesItsBehavior,
  }
}
