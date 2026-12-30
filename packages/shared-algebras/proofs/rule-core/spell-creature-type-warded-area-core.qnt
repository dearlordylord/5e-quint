// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-type-warded-area

module spellCreatureTypeWardedAreaCore {
  // SRD 5.2.1 spells.md, Magic Circle: the circle affects each creature of the
  // chosen types. The caster can have its magic "operate in the reverse
  // direction, preventing a creature of the specified type from leaving the
  // Cylinder and protecting targets outside it."
  type Direction = | KeepsOut | KeepsIn

  type Crossing = | Forced | Willing | Magical

  type Creature = { ofWardedType: bool, inside: bool }

  // The creatures the ward still has to stop at its edge.
  pure def bars(direction: Direction, creature: Creature): bool =
    creature.ofWardedType and match direction {
      | KeepsOut => not(creature.inside)
      | KeepsIn => creature.inside
    }

  // "The creature has Disadvantage on attack rolls against targets within the
  // Cylinder. Targets within the Cylinder can't be possessed by or gain the
  // Charmed or Frightened condition from the creature." In reverse the ward
  // affects the creatures it holds, and protects the targets outside.
  pure def protects(direction: Direction, source: Creature, target: Creature): bool =
    source.ofWardedType and match direction {
      | KeepsOut => target.inside
      | KeepsIn => source.inside and not(target.inside)
    }

  // "The creature can't willingly enter the Cylinder by nonmagical means. If the
  // creature tries to use teleportation or interplanar travel to do so, it must
  // first succeed on a Charisma saving throw."
  pure def crossingNeedsSave(direction: Direction, creature: Creature, crossing: Crossing): bool =
    bars(direction, creature) and crossing == Magical

  pure def crosses(direction: Direction, creature: Creature, crossing: Crossing, saved: bool): bool =
    match crossing {
      | Forced => true
      | Willing => not(bars(direction, creature))
      | Magical => not(bars(direction, creature)) or saved
    }

  pure def creatureAfterCrossing(
    direction: Direction,
    creature: Creature,
    crossing: Crossing,
    saved: bool
  ): Creature =
    if (crosses(direction, creature, crossing, saved)) { ...creature, inside: not(creature.inside) }
    else creature

  // "The duration increases by 1 hour for each spell slot level above 3."
  pure val baseSpellLevel = 3
  pure val roundsPerHour = 600

  pure def durationRounds(slotLevel: int): int =
    (1 + slotLevel - baseSpellLevel) * roundsPerHour

  pure def standsAfterRounds(slotLevel: int, rounds: int): bool =
    rounds < durationRounds(slotLevel)
}
