// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.DROP_HELD_AND_DASH_AWAY
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-drop-held-and-dash-away

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Fear": "Each creature in a 30-foot Cone
//   must succeed on a Wisdom saving throw or drop whatever it is holding and
//   have the Frightened condition for the duration."
// - Same entry: "A Frightened creature takes the Dash action and moves away
//   from you by the safest route on each of its turns unless there is nowhere
//   to move. If the creature ends its turn in a space where it doesn't have
//   line of sight to you, the creature makes a Wisdom saving throw. On a
//   successful save, the spell ends on that creature."
// - .references/srd-5.2.1/rules-glossary.md, "Dash": "you gain extra movement
//   for the current turn. The increase equals your Speed".
//
// Scope: what one casting does to one creature: the save against the cast, the
// flight on each of its turns, and the save at the end of those turns. The
// route, and whether the creature sees the caster, are the table's facts.
// ASSUMPTIONS.md A116: the flight comes first, the Dash is taken only with a
// route, and the rest of the turn is the creature's own.

module spellDropAndDashAway {
  type SaveResult = {
    dropsHeld: bool,
    frightened: bool,
  }

  // A creature that can't have the Frightened condition still drops its things.
  pure def castingSave(succeeded: bool, frightenedImmune: bool): SaveResult = {
    dropsHeld: not(succeeded),
    frightened: not(succeeded) and not(frightenedImmune),
  }

  type Turn = {
    speed: int,
    movementLeft: int,
    canDash: bool,
    fled: bool,
  }

  pure def flightBudget(turn: Turn): int =
    turn.movementLeft + (if (turn.canDash) turn.speed else 0)

  pure def flightIsPending(frightened: bool, turn: Turn): bool =
    frightened and not(turn.fled) and flightBudget(turn) > 0

  // The table's safest route, or that there is nowhere to move.
  type Flight =
    | NowhereToMove
    | Route(int)

  pure def flightIsLegal(turn: Turn, flight: Flight): bool =
    match flight {
      | NowhereToMove => true
      | Route(feet) => 0 < feet and feet <= flightBudget(turn)
    }

  // The Dash is taken with the route. Without one the creature keeps its action.
  pure def flee(turn: Turn, flight: Flight): Turn =
    match flight {
      | NowhereToMove => { ...turn, fled: true }
      | Route(feet) => {
        ...turn,
        movementLeft: flightBudget(turn) - feet,
        canDash: false,
        fled: true,
      }
    }

  type LineOfSight = WithinLineOfSight | OutOfLineOfSight

  pure def endTurnSaveIsDue(frightened: bool, sight: LineOfSight): bool =
    frightened and sight == OutOfLineOfSight

  // Whether the spell is still on the creature after the end of its turn. The
  // save matters only when it is due.
  pure def frightenedAfterTurn(
    frightened: bool, sight: LineOfSight, saveSucceeded: bool
  ): bool =
    frightened and not(endTurnSaveIsDue(frightened, sight) and saveSucceeded)
}
