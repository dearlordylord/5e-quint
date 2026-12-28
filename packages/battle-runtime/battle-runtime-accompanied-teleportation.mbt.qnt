// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ACCOMPANIED_TELEPORTATION

module battleRuntimeAccompaniedTeleportationMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import spellAccompaniedTeleportation.* from "../shared-algebras/proofs/rule-core/spell-accompanied-teleportation"

  // RAW anchor: .references/srd-5.2.1/spells.md, Dimension Door.
  //
  // A caster and one other creature take turns. On its own turn the caster
  // teleports, alone or with the other creature, to a place that the spell can
  // reach or not, and any of the spaces may be blocked. The runtime refuses
  // exactly the teleports that aren't legal in the model, and moves or damages
  // the travellers as the model does.

  pure val CASTER = 0
  pure val COMPANION = 1
  pure val DIMENSION_DOOR: AccompaniedTeleportation = {
    maxDistanceFeet: 500,
    companionWithinFeet: 5,
    companionArrivesWithinFeet: 5,
  }

  type TeleportWitnessState = {
    qTurnOf: int,
    qActed: bool,
    qRefused: bool,
    qCaster: TravellerOutcome,
    qCompanion: TravellerOutcome,
  }

  var qState: TeleportWitnessState

  pure def creatureWith(hitPoints: int): TravellerOutcome = {
    place: WhereItWas,
    vitals: {
      kind: PlayerCharacter,
      hitPoints: hitPoints,
      hitPointMaximum: 200,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    },
  }

  pure def staying(outcome: TravellerOutcome): TravellerOutcome = { ...outcome, place: WhereItWas }

  // One roll can drop a creature that starts with 12 Hit Points.
  action init = {
    nondet casterHitPoints = Set(12, 200).oneOf()
    nondet companionHitPoints = Set(12, 200).oneOf()
    qState' = {
      qTurnOf: CASTER,
      qActed: false,
      qRefused: false,
      qCaster: creatureWith(casterHitPoints),
      qCompanion: creatureWith(companionHitPoints),
    }
  }

  val bothAreUp = qState.qCaster.vitals.hitPoints > 0 and qState.qCompanion.vitals.hitPoints > 0

  action doTeleport = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    bothAreUp,
    nondet distanceFeet = Set(0, 5, 500, 505).oneOf()
    nondet brings = Set(true, false).oneOf()
    nondet fromCasterFeet = Set(5, 10).oneOf()
    nondet fromDestinationFeet = Set(5, 10).oneOf()
    nondet casterSpaceBlocked = Set(true, false).oneOf()
    nondet companionSpaceBlocked = Set(true, false).oneOf()
    nondet damage = 4.to(24).oneOf()
    val companion =
      if (brings)
        TravelsWith({
          willing: true,
          distanceFromCasterFeet: fromCasterFeet,
          distanceFromDestinationFeet: fromDestinationFeet,
        })
      else TravelsAlone
    val legal = teleportIsLegal(distanceFeet, companion, DIMENSION_DOOR)
    val arrival = teleportArrival(casterSpaceBlocked, brings and companionSpaceBlocked)
    qState' = {
      ...qState,
      qActed: legal,
      qRefused: not(legal),
      qCaster:
        if (legal) travellerAfterTeleport(qState.qCaster.vitals, arrival, damage)
        else staying(qState.qCaster),
      qCompanion:
        if (legal and brings) travellerAfterTeleport(qState.qCompanion.vitals, arrival, damage)
        else staying(qState.qCompanion),
    }
  }

  action doEndTurn = all {
    bothAreUp,
    qState' = {
      qTurnOf: if (qState.qTurnOf == CASTER) COMPANION else CASTER,
      qActed: false,
      qRefused: false,
      qCaster: staying(qState.qCaster),
      qCompanion: staying(qState.qCompanion),
    },
  }

  // What follows a creature's drop to 0 Hit Points has other owners.
  action doRest = all {
    not(bothAreUp),
    qState' = qState,
  }

  action step = any {
    doTeleport,
    doEndTurn,
    doRest,
  }
}
