// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ACCOMPANIED_TELEPORTATION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-accompanied-teleportation

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Dimension Door": "You can also teleport
//   one willing creature. The creature must be within 5 feet of you when you
//   teleport, and it teleports to a space within 5 feet of your destination
//   space. If you, the other creature, or both would arrive in a space occupied
//   by a creature or completely filled by one or more objects, you and any
//   creature traveling with you each take 4d6 Force damage, and the
//   teleportation fails."
// - .references/srd-5.2.1/rules-glossary.md, "Simultaneous Effects": "the
//   person at the game table [...] whose turn it is decides the order in which
//   those things happen."
// - .references/srd-5.2.1/spells.md, "Warding Bond": "it has Resistance to all
//   damage. Also, each time it takes damage, you take the same amount of damage.
//   The spell ends if you drop to 0 Hit Points".
//
// Scope: which teleports the spell can make, and what each traveller comes out
// with. The damage is one roll for both, and the caster, whose turn it is, says
// who takes it first (ASSUMPTIONS.md A172). The model shows that the order
// matters with one effect between the two: the caster's Warding Bond on its
// companion. Other effects that one damage can end, and what the damage asks of
// each creature, are other owners', as is the casting's cost. Whether a creature
// is willing and whether a space is blocked are the table's facts.

module spellAccompaniedTeleportation {
  import hitPointDamage.* from "./hit-point-damage"
  import damageComponentAdjustments.* from "./damage-component-adjustments"

  type AccompaniedTeleportation = {
    maxDistanceFeet: int,
    companionWithinFeet: int,
    companionArrivesWithinFeet: int,
  }

  type TeleportCompanion =
    | TravelsAlone
    | TravelsWith({
        willing: bool,
        distanceFromCasterFeet: int,
        distanceFromDestinationFeet: int,
      })

  type TeleportArrival = ArrivalClear | ArrivalBlocked

  type TravellerPlace = AtDestination | WhereItWas

  type TravellerOutcome = { place: TravellerPlace, vitals: CreatureVitals }

  pure def companionCanTravel(companion: TeleportCompanion, teleport: AccompaniedTeleportation): bool =
    match companion {
      | TravelsAlone => true
      | TravelsWith(traveller) => all {
          traveller.willing,
          traveller.distanceFromCasterFeet <= teleport.companionWithinFeet,
          traveller.distanceFromDestinationFeet <= teleport.companionArrivesWithinFeet,
        }
    }

  pure def teleportIsLegal(
    distanceFeet: int,
    companion: TeleportCompanion,
    teleport: AccompaniedTeleportation
  ): bool = all {
    distanceFeet > 0,
    distanceFeet <= teleport.maxDistanceFeet,
    companionCanTravel(companion, teleport),
  }

  // One space that is blocked fails the teleportation of both.
  pure def teleportArrival(casterSpaceBlocked: bool, companionSpaceBlocked: bool): TeleportArrival =
    if (casterSpaceBlocked or companionSpaceBlocked) ArrivalBlocked else ArrivalClear

  // One traveller, whom nothing binds to the other.
  pure def travellerAfterTeleport(
    vitals: CreatureVitals,
    arrival: TeleportArrival,
    blockedArrivalDamage: int
  ): TravellerOutcome =
    match arrival {
      | ArrivalClear => { place: AtDestination, vitals: vitals }
      | ArrivalBlocked => {
          place: WhereItWas,
          vitals: applyResolvedDamageToPositiveHitPoints(vitals, blockedArrivalDamage).vitals,
        }
    }

  type DamagedFirst = CasterFirst | CompanionFirst

  // `bonded`: the caster's Warding Bond is on the companion.
  type TravellersTogether = { caster: CreatureVitals, companion: CreatureVitals, bonded: bool }

  pure def damageCaster(travellers: TravellersTogether, damage: int): TravellersTogether = {
    val caster = applyResolvedDamageToPositiveHitPoints(travellers.caster, damage).vitals
    { ...travellers, caster: caster, bonded: travellers.bonded and caster.hitPoints > 0 }
  }

  pure def damageCompanion(travellers: TravellersTogether, damage: int): TravellersTogether = {
    val resistances = if (travellers.bonded) Set(ForceDamage) else Set()
    val taken = damageAmountAfterTargetAdjustments(
      damage,
      ForceDamage,
      { ...noDamageAdjustmentFacts, resistances: resistances }
    )
    val damaged = {
      ...travellers,
      companion: applyResolvedDamageToPositiveHitPoints(travellers.companion, taken).vitals,
    }
    if (travellers.bonded) damageCaster(damaged, taken) else damaged
  }

  // Both take the same roll, each after what the other's damage has changed.
  pure def travellersAfterBlockedArrival(
    travellers: TravellersTogether,
    damagedFirst: DamagedFirst,
    blockedArrivalDamage: int
  ): TravellersTogether =
    match damagedFirst {
      | CasterFirst =>
          damageCompanion(damageCaster(travellers, blockedArrivalDamage), blockedArrivalDamage)
      | CompanionFirst =>
          damageCaster(damageCompanion(travellers, blockedArrivalDamage), blockedArrivalDamage)
    }
}
