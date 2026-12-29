// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.TURN_END_ETHEREAL_PHASE

module battleRuntimeTurnEndEtherealPhaseMbt {
  import spellTurnEndEtherealPhase.* from "../shared-algebras/proofs/rule-core/spell-turn-end-ethereal-phase"

  // RAW anchor: .references/srd-5.2.1/spells.md, Blink, Dispel Magic and See
  // Invisibility.
  //
  // A caster of Blink takes its turns between two other creatures. The caster
  // casts the spell, again if it wants, and rolls as its turn ends. The creature
  // after it casts Dispel Magic at the caster, or See Invisibility. The turn of
  // the creature before it starts the round, where the minute runs out ahead of
  // the caster's turn. The runtime asks for the roll exactly when the model has
  // one left, and refuses a Dispel Magic that the caster is out of reach of.

  // In Initiative order.
  pure val FIRST = 0
  pure val CASTER = 1
  pure val OTHER = 2
  pure val ROUNDS_IN_A_MINUTE = 10
  pure val ROLL: PhaseRoll = { dieSize: 6, phasesOnAtLeast: 4 }

  type BlinkWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qCaster: Caster,
    qOtherSeesEtherealPlane: bool,
    qRefused: bool,
    qAway: bool,
    qPerceived: bool,
  }

  var qState: BlinkWitnessState

  pure def observed(state: BlinkWitnessState): BlinkWitnessState = {
    ...state,
    qAway: state.qCaster.plane == EtherealPlane,
    qPerceived: isPerceived(state.qCaster, OriginPlane, state.qOtherSeesEtherealPlane),
  }

  // The battle starts with a casting some rounds old, so that a short trace can
  // reach the end of the minute.
  pure def castersTurnAfter(roundsGone: int): BlinkWitnessState = observed({
    qTurnOf: CASTER,
    qActed: roundsGone == 0,
    qCaster: {
      plane: OriginPlane,
      turnEndsLeft: ROUNDS_IN_A_MINUTE - roundsGone,
      dead: false,
    },
    qOtherSeesEtherealPlane: false,
    qRefused: false,
    qAway: false,
    qPerceived: true,
  })

  action init = {
    nondet roundsGone = Set(0, 7, 8, 9).oneOf()
    qState' = castersTurnAfter(roundsGone)
  }

  action doCast = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    qState' = observed({
      ...qState,
      qActed: true,
      qCaster: cast(qState.qCaster, ROUNDS_IN_A_MINUTE),
      qRefused: false,
    }),
  }

  pure def castersTurnEnded(state: BlinkWitnessState, face: int): BlinkWitnessState =
    observed({
      ...state,
      qTurnOf: OTHER,
      qActed: false,
      qCaster: turnEnds(state.qCaster, ROLL, face),
      qRefused: false,
    })

  action doEndTurnWithRoll = all {
    qState.qTurnOf == CASTER,
    rollsAtTurnEnd(qState.qCaster),
    nondet face = 1.to(6).oneOf()
    qState' = castersTurnEnded(qState, face),
  }

  action doEndTurnWithoutRoll = all {
    qState.qTurnOf == CASTER,
    not(rollsAtTurnEnd(qState.qCaster)),
    qState' = observed({ ...qState, qTurnOf: OTHER, qActed: false, qRefused: false }),
  }

  action doOtherEndsTurn = all {
    qState.qTurnOf == OTHER,
    qState' = observed({
      ...qState,
      qTurnOf: FIRST,
      qActed: false,
      qCaster: roundStarts(qState.qCaster),
      qRefused: false,
    }),
  }

  action doFirstEndsTurn = all {
    qState.qTurnOf == FIRST,
    qState' = observed({
      ...qState,
      qTurnOf: CASTER,
      qActed: false,
      qCaster: turnStarts(qState.qCaster),
      qRefused: false,
    }),
  }

  action doDispel = all {
    qState.qTurnOf == OTHER,
    not(qState.qActed),
    val reached = affects(OriginPlane, qState.qCaster.plane)
    qState' = observed({
      ...qState,
      qActed: reached,
      qCaster: dispelledFrom(qState.qCaster, OriginPlane),
      qRefused: not(reached),
    }),
  }

  action doSeeInvisibility = all {
    qState.qTurnOf == OTHER,
    not(qState.qActed),
    not(qState.qOtherSeesEtherealPlane),
    qState' = observed({
      ...qState,
      qActed: true,
      qOtherSeesEtherealPlane: true,
      qRefused: false,
    }),
  }

  action step = any {
    doCast,
    doEndTurnWithRoll,
    doEndTurnWithoutRoll,
    doOtherEndsTurn,
    doFirstEndsTurn,
    doDispel,
    doSeeInvisibility,
  }

  // The end of the minute, which few random traces reach with the caster away:
  // the last roll takes it to the Ethereal Plane, the round ends, and its next
  // turn asks no roll.
  action initAtLastRoll = {
    nondet roundsGone = Set(ROUNDS_IN_A_MINUTE - 1).oneOf()
    qState' = castersTurnAfter(roundsGone)
  }

  action doVanish = all {
    qState.qTurnOf == CASTER,
    rollsAtTurnEnd(qState.qCaster),
    nondet face = ROLL.phasesOnAtLeast.to(ROLL.dieSize).oneOf()
    qState' = castersTurnEnded(qState, face),
  }

  action stepEndOfMinute = any {
    doVanish,
    doOtherEndsTurn,
    doFirstEndsTurn,
    doEndTurnWithoutRoll,
  }
}
