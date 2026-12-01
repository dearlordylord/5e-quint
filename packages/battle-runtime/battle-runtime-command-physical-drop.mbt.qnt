// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: parity-witness BATTLE.COMMAND.OPTION_AND_NEXT_TURN
// SRD 5.2.1 spells.md, Command (Drop): release what is held before End Turn.
module battleRuntimeCommandPhysicalDropMbt {
  type CopyCustody =
    | HeldCopy(str)
    | GroundedCopy({ copyId: str, position: str })

  type Observation = {
    status: str,
    actor: str,
    pendingDrop: bool,
    custody: CopyCustody,
    positionOffered: bool,
    commandOutcome: bool,
  }

  var qObservation: Observation

  pure val heldCopy: CopyCustody = HeldCopy("copy:command-mbt")
  pure val groundedCopy: CopyCustody =
    GroundedCopy({ copyId: "copy:command-mbt", position: "command-target-space" })

  action init = qObservation' = {
    status: "init",
    actor: "Goblin",
    pendingDrop: true,
    custody: heldCopy,
    positionOffered: false,
    commandOutcome: false,
  }

  action openPosition = all {
    qObservation.status == "init",
    qObservation' = { ...qObservation, status: "needsPosition", positionOffered: true },
  }

  action rejectWrongPosition = all {
    qObservation.status == "needsPosition",
    qObservation' = { ...qObservation, status: "invalidPosition", positionOffered: false },
  }

  action placeAndAwaitEndTurn = all {
    qObservation.status == "invalidPosition",
    qObservation' = {
      ...qObservation,
      status: "needsEndTurnSave",
      pendingDrop: false,
      custody: groundedCopy,
    },
  }

  action finishEndTurn = all {
    qObservation.status == "needsEndTurnSave",
    qObservation' = {
      ...qObservation,
      status: "resolved",
      actor: "Fighter",
      commandOutcome: true,
    },
  }

  action complete = all {
    qObservation.status == "resolved",
    qObservation' = qObservation,
  }

  action step = any {
    openPosition,
    rejectWrongPosition,
    placeAndAwaitEndTurn,
    finishEndTurn,
    complete,
  }
}
