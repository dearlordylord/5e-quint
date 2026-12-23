// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.BURNING_ON_HIT

// RAW anchors:
// - monsters-A-Z.md, Fire Elemental, Burn: "If the target is a creature or a
//   flammable object, it starts burning." Magmin, Touch: "If the target is a
//   creature or a flammable object that isn't being worn or carried, it starts
//   burning." Barbed Devil and Horned Devil, Hurl Flame: "If the target is a
//   flammable object that isn't being worn or carried, it starts burning."
// - rules-glossary.md, "Burning [Hazard]": "A burning creature or object takes
//   1d4 Fire damage at the start of each of its turns. As an action, you can
//   extinguish fire on yourself by giving yourself the Prone condition and
//   rolling on the ground. The fire also goes out if it is doused, submerged, or
//   suffocated."
// - ASSUMPTIONS.md A144: a creature burns once at most, one that is already Prone
//   can roll the fire out, and one that can't be Prone can't.
module statBlockBurningOnHit {
  type FlammableObjects =
    | AnyFlammableObject
    | FlammableObjectNotWornOrCarried

  type FireRider = { creaturesAreUnaffected: bool, objects: FlammableObjects }

  type AttackTarget =
    | CreatureTarget
    | ObjectTarget({ flammable: bool, wornOrCarried: bool })

  type CreatureState = {
    burning: bool,
    prone: bool,
    canHaveProne: bool,
  }

  type FireEvent =
    | RollsOnTheGround({ hasAction: bool })
    | DousedSubmergedOrSuffocated

  pure def hitStartsFire(rider: FireRider, target: AttackTarget): bool =
    match target {
      | CreatureTarget => not(rider.creaturesAreUnaffected)
      | ObjectTarget(object) =>
          object.flammable and (rider.objects == AnyFlammableObject or not(object.wornOrCarried))
    }

  /// Burning is a state, so a second fire changes nothing.
  pure def creatureAfterAttack(rider: FireRider, creature: CreatureState, hit: bool): CreatureState =
    if (hit and hitStartsFire(rider, CreatureTarget)) { ...creature, burning: true } else creature

  /// The most one d4 can deal, before the creature's Resistance or Immunity.
  pure def greatestTurnStartFireDamage(creature: CreatureState): int =
    if (creature.burning) 4 else 0

  pure def eventPutsFireOut(creature: CreatureState, event: FireEvent): bool =
    match event {
      | RollsOnTheGround(attempt) =>
          creature.burning and attempt.hasAction and creature.canHaveProne
      | DousedSubmergedOrSuffocated => creature.burning
    }

  pure def eventGivesProne(creature: CreatureState, event: FireEvent): bool =
    match event {
      | RollsOnTheGround(_) => eventPutsFireOut(creature, event)
      | DousedSubmergedOrSuffocated => false
    }

  pure def creatureAfterEvent(creature: CreatureState, event: FireEvent): CreatureState = {
    burning: creature.burning and not(eventPutsFireOut(creature, event)),
    prone: creature.prone or eventGivesProne(creature, event),
    canHaveProne: creature.canHaveProne,
  }
}
