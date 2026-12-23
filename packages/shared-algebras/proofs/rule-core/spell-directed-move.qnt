// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DIRECTED_MOVEMENT
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-directed-movement

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Compulsion": "Each creature of your
//   choice that you can see within range must succeed on a Wisdom saving throw
//   or have the Charmed condition until the spell ends."
// - Same entry: "For the duration, you can take a Bonus Action to designate a
//   direction that is horizontal to you. Each Charmed target must use as much
//   of its movement as possible to move in that direction on its next turn,
//   taking the safest route. After moving in this way, a target repeats the
//   save, ending the spell on itself on a success."
//
// Scope: what one casting does to one creature: the save against the cast, the
// direction the caster gives it, the move that direction asks for on its next
// turn, and the save after that move. The route, and whether there is one, are
// the table's facts.
// ASSUMPTIONS.md A134: the move comes before the creature's other movement and
// the end of its turn, and a creature that doesn't move repeats no save.

module spellDirectedMove {
  // The turn a direction is for, named by its round.
  type Direction =
    | NoDirection
    | MoveInRound(int)

  type SpellOnTarget =
    | NotAffected
    | CharmedByCaster(Direction)

  pure def castingSave(succeeded: bool): SpellOnTarget =
    if (succeeded) NotAffected else CharmedByCaster(NoDirection)

  // The target's next turn is in this round if it hasn't had its turn yet.
  pure def nextTurnRound(round: int, hadItsTurn: bool): int =
    if (hadItsTurn) round + 1 else round

  // A new direction replaces the one before it. The caster pays a Bonus Action
  // once for all its targets.
  pure def designate(
    spell: SpellOnTarget, round: int, hadItsTurn: bool
  ): SpellOnTarget =
    match spell {
      | NotAffected => NotAffected
      | CharmedByCaster(_) =>
        CharmedByCaster(MoveInRound(nextTurnRound(round, hadItsTurn)))
    }

  type Turn = {
    round: int,
    canMove: bool,
    movementLeft: int,
  }

  pure def moveIsDesignated(spell: SpellOnTarget, round: int): bool =
    match spell {
      | NotAffected => false
      | CharmedByCaster(direction) => match direction {
        | NoDirection => false
        | MoveInRound(due) => due == round
      }
    }

  // While a directed move is pending the creature may not move in another way
  // or end its turn.
  pure def moveIsPending(spell: SpellOnTarget, turn: Turn): bool =
    moveIsDesignated(spell, turn.round) and turn.canMove and turn.movementLeft > 0

  // The table's safest route, or that there is nowhere to go in the direction.
  type DirectedMove =
    | NowhereToGo
    | Route(int)

  pure def moveIsLegal(turn: Turn, move: DirectedMove): bool =
    match move {
      | NowhereToGo => true
      | Route(feet) => 0 < feet and feet <= turn.movementLeft
    }

  pure def turnAfterMove(turn: Turn, move: DirectedMove): Turn =
    match move {
      | NowhereToGo => turn
      | Route(feet) => { ...turn, movementLeft: turn.movementLeft - feet }
    }

  pure def saveIsDueAfter(move: DirectedMove): bool =
    match move {
      | NowhereToGo => false
      | Route(_) => true
    }

  // The direction is used up either way. The save matters only when it is due.
  pure def spellAfterMove(
    spell: SpellOnTarget, move: DirectedMove, saveSucceeded: bool
  ): SpellOnTarget =
    match spell {
      | NotAffected => NotAffected
      | CharmedByCaster(_) =>
        if (saveIsDueAfter(move) and saveSucceeded) NotAffected
        else CharmedByCaster(NoDirection)
    }
}
