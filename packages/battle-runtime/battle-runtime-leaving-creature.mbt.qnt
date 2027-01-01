// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.COMPOSITION.SHARED_TURN_START

// Replays the shared turn start against a battle of six creatures who leave it
// one by one, on their own turn or on another's. A creature can dodge, and each
// has an effect that lasts 10 rounds. One step is one act, or one creature that
// the table takes out.
//
// Left out: a creature that dies on its turn or joins the battle, the Reaction and
// movement that come back, what ends with the turn of a creature that leaves, the
// Legendary Action that can follow that turn, and what the start of a turn asks. They
// have runtime tests.

module battleRuntimeLeavingCreatureMbt {
  import turnStartLifecycleCore.* from "../shared-algebras/proofs/rule-core/turn-start-lifecycle-core"

  // In Initiative order.
  pure val ORDER: List[str] = ["first", "second", "third", "fourth", "fifth", "sixth"]
  pure val EFFECT_ROUNDS: int = 10

  type Battle = {
    present: Set[str],
    acting: str,
    round: int,
    // What is left of the way into the acting creature's turn.
    startSteps: List[TurnBoundaryStep],
    actionAvailable: bool,
    // rules-glossary.md, Dodge [Action]: "until the start of your next turn".
    dodging: Set[str],
    effectRoundsLeft: int,
  }

  var qBattle: Battle
  var qOffered: Set[str]

  pure def placeOf(creature: str): int = ORDER.indices().filter(i => ORDER[i] == creature).getOnlyElement()

  pure def after(battle: Battle, creature: str): Set[str] =
    battle.present.filter(other => placeOf(other) > placeOf(creature))

  pure def firstOf(creatures: Set[str]): str =
    creatures.filter(creature => creatures.forall(other => placeOf(creature) <= placeOf(other)))
      .getOnlyElement()

  pure def roundWraps(battle: Battle): bool = after(battle, battle.acting) == Set()

  pure def uncountedRounds(battle: Battle): int =
    battle.startSteps.select(step => step == TickRoundDurations).length()

  pure def advanced(battle: Battle): Battle = {
    val wraps = roundWraps(battle)
    {
      ...battle,
      acting: firstOf(if (wraps) battle.present else after(battle, battle.acting)),
      round: battle.round + (if (wraps) 1 else 0),
    }
  }

  pure def afterStep(battle: Battle, step: TurnBoundaryStep): Battle =
    match step {
      | AdvanceToNextParticipant => advanced(battle)
      | PrepareStartingTurn => {
          ...battle,
          actionAvailable: true,
          dodging: battle.dodging.exclude(Set(battle.acting)),
        }
      | TickRoundDurations => {
          ...battle,
          effectRoundsLeft: if (battle.effectRoundsLeft > 0) battle.effectRoundsLeft - 1 else 0,
        }
      | _ => battle
    }

  pure def afterSteps(battle: Battle, steps: List[TurnBoundaryStep]): Battle =
    steps.foldl(battle, afterStep)

  pure def status(battle: Battle): TurnStartStatus =
    statusAfterTurnStart(battle.startSteps == [])

  pure def started(battle: Battle): Battle =
    { ...afterSteps(battle, battle.startSteps), startSteps: [] }

  pure def afterEndTurn(battle: Battle): Battle =
    afterSteps(
      { ...battle, actionAvailable: false },
      turnBoundarySteps(EndTurn({
        endingActor: battle.acting,
        roundsEnded: if (roundWraps(battle)) 1 else 0,
      }))
    )

  // What the acting creature may do now, of the acts that this module takes.
  pure def offered(battle: Battle): Set[str] =
    if (subjectAdmitted(status(battle), StartTurnSubject)) Set("startTurn")
    else Set("endTurn").union(if (battle.actionAvailable) Set("dodge") else Set())

  // The next creature's turn waits for Start Turn.
  pure def afterLeaving(battle: Battle, creature: str): Battle = {
    val left = {
      ...battle,
      present: battle.present.exclude(Set(creature)),
      dodging: battle.dodging.exclude(Set(creature)),
    }
    if (creature != battle.acting) left
    else {
      val steps = turnBoundarySteps(AfterActorLeft({
        endingActor: creature,
        roundsEnded: roundsEndedByPassedTurn(uncountedRounds(battle), roundWraps(left)),
      }))
      {
        ...afterSteps(left, steps.slice(0, 2)),
        startSteps: steps.slice(2, steps.length()),
      }
    }
  }

  action become(battle: Battle): bool = all {
    qBattle' = battle,
    qOffered' = offered(battle),
  }

  action init = become({
    present: ORDER.foldl(Set(), (creatures, creature) => creatures.union(Set(creature))),
    acting: "first",
    round: 1,
    startSteps: [],
    actionAvailable: true,
    dodging: Set(),
    effectRoundsLeft: EFFECT_ROUNDS,
  })

  action doDodge = all {
    qOffered.contains("dodge"),
    become({
      ...qBattle,
      actionAvailable: false,
      dodging: qBattle.dodging.union(Set(qBattle.acting)),
    }),
  }

  action doEndTurn = all {
    qOffered.contains("endTurn"),
    become(afterEndTurn(qBattle)),
  }

  action doStartTurn = all {
    qOffered.contains("startTurn"),
    become(started(qBattle)),
  }

  // The last creature stays, so that a battle is left.
  action leaves(creature: str): bool = all {
    qBattle.present.size() > 1,
    become(afterLeaving(qBattle, creature)),
  }

  // Apart from the others, so that random traces often take it.
  action doLeaveOnItsTurn = leaves(qBattle.acting)

  action doLeaveOnAnothersTurn = {
    nondet creature = qBattle.present.exclude(Set(qBattle.acting)).oneOf()
    leaves(creature)
  }

  action step = any {
    doDodge,
    doEndTurn,
    doStartTurn,
    doLeaveOnItsTurn,
    doLeaveOnAnothersTurn,
  }
}
