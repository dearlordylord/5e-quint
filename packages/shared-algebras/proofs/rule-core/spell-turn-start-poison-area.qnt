// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.TURN_START_POISON_AREA
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-turn-start-poison-area

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Stinking Cloud": "The cloud lingers in
//   the air for the duration or until a strong wind (such as the one created
//   by Gust of Wind) disperses it."
// - Same entry: "Each creature that starts its turn in the Sphere must succeed
//   on a Constitution saving throw or have the Poisoned condition until the end
//   of the current turn. While Poisoned in this way, the creature can't take an
//   action or a Bonus Action."
//
// Scope: one cloud and one creature on one of its turns. The table says whether
// the creature started that turn in the Sphere, and when a strong wind blows.
// ASSUMPTIONS.md A139: the condition a turn began with keeps its own end when
// the cloud goes.

module spellTurnStartPoisonArea {
  type Cloud =
    | CloudGone
    | CloudPresent

  type CloudEnd =
    | ConcentrationEnds
    | DurationEnds
    | StrongWind

  // What the creature's turn holds once its start-of-turn save is settled.
  type Turn = {
    saveSettled: bool,
    poisonedByCloud: bool,
    immuneToPoisoned: bool,
    actionLeft: bool,
    bonusActionLeft: bool,
    movementLeft: int,
  }

  pure def cloudAfter(_end: CloudEnd): Cloud = CloudGone

  pure def heavilyObscured(cloud: Cloud): bool = cloud == CloudPresent

  // Entering the Sphere later in the turn asks for no save.
  pure def saveIsDue(cloud: Cloud, startedTurnInArea: bool, turn: Turn): bool =
    cloud == CloudPresent and startedTurnInArea and not(turn.saveSettled)

  pure def turnAfterSave(turn: Turn, succeeded: bool): Turn = {
    ...turn,
    saveSettled: true,
    poisonedByCloud: not(succeeded) and not(turn.immuneToPoisoned),
  }

  // The bar lasts as long as the creature is Poisoned in this way.
  pure def barred(turn: Turn): bool =
    turn.poisonedByCloud and not(turn.immuneToPoisoned)

  pure def canTakeAction(turn: Turn): bool =
    turn.actionLeft and not(barred(turn))

  pure def canTakeBonusAction(turn: Turn): bool =
    turn.bonusActionLeft and not(barred(turn))

  pure def canMove(turn: Turn): bool = turn.movementLeft > 0

  pure def turnAfterPoisonedEnds(turn: Turn): Turn =
    { ...turn, poisonedByCloud: false }

  pure def nextTurn(turn: Turn, speedFeet: int): Turn = {
    ...turn,
    saveSettled: false,
    poisonedByCloud: false,
    actionLeft: true,
    bonusActionLeft: true,
    movementLeft: speedFeet,
  }
}
