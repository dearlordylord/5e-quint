// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ACCOMPANIED_TELEPORTATION

module battleRuntimeAccompaniedTeleportationMbt {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import spellAccompaniedTeleportation.* from "../shared-algebras/proofs/rule-core/spell-accompanied-teleportation"

  // RAW anchor: .references/srd-5.2.1/spells.md, Dimension Door and Warding Bond;
  // rules-glossary.md, Simultaneous Effects.
  //
  // A caster and one other creature take turns, with or without the caster's
  // Warding Bond on the other. On its own turn the caster teleports, alone or
  // with the other creature, to a place that the spell can reach or not, and any
  // of the spaces may be blocked. It says who takes a blocked arrival's damage
  // first. The runtime refuses exactly the teleports that aren't legal in the
  // model, and moves or damages the travellers as the model does.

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
    qTravellers: TravellersTogether,
    // Where each creature is after the step, or before the next one.
    qCasterPlace: TravellerPlace,
    qCompanionPlace: TravellerPlace,
  }

  var qState: TeleportWitnessState

  pure def creatureWith(hitPoints: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: 200,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  // One roll can drop a creature that starts with 12 Hit Points.
  action init = {
    nondet casterHitPoints = Set(12, 200).oneOf()
    nondet companionHitPoints = Set(12, 200).oneOf()
    nondet bonded = Set(true, false).oneOf()
    qState' = {
      qTurnOf: CASTER,
      qActed: false,
      qRefused: false,
      qTravellers: {
        caster: creatureWith(casterHitPoints),
        companion: creatureWith(companionHitPoints),
        bonded: bonded,
      },
      qCasterPlace: WhereItWas,
      qCompanionPlace: WhereItWas,
    }
  }

  val bothAreUp =
    qState.qTravellers.caster.hitPoints > 0 and qState.qTravellers.companion.hitPoints > 0

  val casterCanAct = all {
    qState.qTurnOf == CASTER,
    not(qState.qActed),
    bothAreUp,
  }

  pure def companionAt(brings: bool, fromCasterFeet: int, fromDestinationFeet: int): TeleportCompanion =
    if (brings)
      TravelsWith({
        willing: true,
        distanceFromCasterFeet: fromCasterFeet,
        distanceFromDestinationFeet: fromDestinationFeet,
      })
    else TravelsAlone

  pure def damagedBy(
    travellers: TravellersTogether,
    brings: bool,
    companionFirst: bool,
    damage: int
  ): TravellersTogether =
    if (brings)
      travellersAfterBlockedArrival(
        travellers,
        if (companionFirst) CompanionFirst else CasterFirst,
        damage
      )
    else damageCaster(travellers, damage)

  action doTeleport = all {
    casterCanAct,
    nondet distanceFeet = Set(5, 500).oneOf()
    nondet brings = Set(true, false).oneOf()
    nondet casterSpaceBlocked = Set(true, false).oneOf()
    nondet companionSpaceBlocked = Set(true, false).oneOf()
    nondet companionFirst = Set(true, false).oneOf()
    nondet damage = 4.to(24).oneOf()
    val arrival = teleportArrival(casterSpaceBlocked, brings and companionSpaceBlocked)
    val place = travellerAfterTeleport(qState.qTravellers.caster, arrival, damage).place
    all {
      teleportIsLegal(distanceFeet, companionAt(brings, 5, 5), DIMENSION_DOOR),
      qState' = {
        qTurnOf: CASTER,
        qActed: true,
        qRefused: false,
        qTravellers:
          if (arrival == ArrivalBlocked) damagedBy(qState.qTravellers, brings, companionFirst, damage)
          else qState.qTravellers,
        qCasterPlace: place,
        qCompanionPlace: if (brings) place else WhereItWas,
      },
    }
  }

  action doRefusedTeleport = all {
    casterCanAct,
    nondet distanceFeet = Set(0, 5, 505).oneOf()
    nondet brings = Set(true, false).oneOf()
    nondet fromCasterFeet = Set(5, 10).oneOf()
    nondet fromDestinationFeet = Set(5, 10).oneOf()
    all {
      not(teleportIsLegal(
        distanceFeet,
        companionAt(brings, fromCasterFeet, fromDestinationFeet),
        DIMENSION_DOOR
      )),
      qState' = {
        ...qState,
        qRefused: true,
        qCasterPlace: WhereItWas,
        qCompanionPlace: WhereItWas,
      },
    }
  }

  action doEndTurn = all {
    bothAreUp,
    qState' = {
      ...qState,
      qTurnOf: if (qState.qTurnOf == CASTER) COMPANION else CASTER,
      qActed: false,
      qRefused: false,
      qCasterPlace: WhereItWas,
      qCompanionPlace: WhereItWas,
    },
  }

  // What follows a creature's drop to 0 Hit Points has other owners.
  action doRest = all {
    not(bothAreUp),
    qState' = qState,
  }

  action step = any {
    doTeleport,
    doRefusedTeleport,
    doEndTurn,
    doRest,
  }
}
