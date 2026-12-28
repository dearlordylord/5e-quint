// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ENCLOSING_BARRIER
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-enclosing-barrier

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Resilient Sphere": "A shimmering sphere
//   encloses a Large or smaller creature or object within range. An unwilling
//   creature must succeed on a Dexterity saving throw or be enclosed for the
//   duration."
// - Same entry: "Nothing—not physical objects, energy, or other spell
//   effects—can pass through the barrier, in or out, though a creature in the
//   sphere can breathe there. The sphere is immune to all damage, and a creature
//   or object inside can't be damaged by attacks or effects originating from
//   outside, nor can a creature inside the sphere damage anything outside it."
// - Same entry: "An enclosed creature can take an action to push against the
//   sphere's walls and thus roll the sphere at up to half the creature's Speed."
//
// Scope: whom a casting encloses, what then can't get from one creature to
// another, how an enclosed creature moves, and what ends the enclosure and with
// it the spell (ASSUMPTIONS.md A175). Objects, and others who move the sphere,
// are the table's.

module spellEnclosingBarrier {
  import creatureSizeOrder.* from "./creature-size-order"

  // The enclosed creatures, each with the caster who concentrates on the
  // barrier around it. A barrier holds the one creature it was cast on.
  type Barriers = str -> str

  type TargetAnswer =
    | Willing
    | SaveSucceeded
    | SaveFailed

  pure def isEnclosed(barriers: Barriers, creature: str): bool =
    barriers.keys().contains(creature)

  // Whether an attack, a spell, an aura, a grapple, a Reaction or any other
  // effect can get from one creature to the other.
  pure def reaches(barriers: Barriers, source: str, target: str): bool =
    or {
      source == target,
      not(isEnclosed(barriers, source)) and not(isEnclosed(barriers, target)),
    }

  pure def canTarget(
    barriers: Barriers,
    caster: str,
    target: str,
    targetSize: RuleSize,
  ): bool = and {
    reaches(barriers, caster, target),
    sizeRank(targetSize) <= sizeRank(LargeSize),
  }

  // Whether the caster can put down an area that stays there, and affects who
  // comes near it later. One from inside a barrier would have to pass it.
  pure def canPlaceArea(barriers: Barriers, caster: str): bool =
    not(isEnclosed(barriers, caster))

  pure def isConcentrating(barriers: Barriers, caster: str): bool =
    barriers.keys().exists(creature => barriers.get(creature) == caster)

  pure def withoutBarrier(barriers: Barriers, creature: str): Barriers =
    barriers.keys().exclude(Set(creature)).mapBy(other => barriers.get(other))

  // The caster's Concentration ends: by choice, by damage, for another spell or
  // when the minute is over.
  pure def afterConcentrationEnds(barriers: Barriers, caster: str): Barriers =
    barriers.keys()
      .filter(creature => barriers.get(creature) != caster)
      .mapBy(creature => barriers.get(creature))

  // A casting ends its caster's earlier one even if its target resists it, since
  // starting a spell that needs Concentration ends the Concentration on another
  // (.references/srd-5.2.1/rules-glossary.md, "Concentration"). Its barrier
  // takes the place of another caster's around the same creature.
  pure def afterCast(
    barriers: Barriers,
    caster: str,
    target: str,
    answer: TargetAnswer,
  ): Barriers = {
    val others = afterConcentrationEnds(barriers, caster)
    if (answer == SaveSucceeded) others else others.put(target, caster)
  }

  type Movement =
    | OwnMovement
    | StandUp
    | RollBarrier
    | Teleportation

  // How far each way to move can take a creature with this Speed.
  pure def movementFeet(
    barriers: Barriers,
    creature: str,
    movement: Movement,
    speed: int,
  ): int =
    match movement {
      | OwnMovement => if (isEnclosed(barriers, creature)) 0 else speed
      | StandUp => 0
      | RollBarrier => if (isEnclosed(barriers, creature)) speed / 2 else 0
      | Teleportation => speed
    }

  // Teleportation takes the creature out without passing the barrier, which
  // then has nothing to enclose. A roll takes the barrier along.
  pure def afterMovement(
    barriers: Barriers,
    creature: str,
    movement: Movement,
  ): Barriers =
    if (movement == Teleportation) withoutBarrier(barriers, creature)
    else barriers

  type DispelTarget =
    | BarrierAround(str)
    | EffectsOn(str)

  // The barrier can be a target from outside. What is behind it can't.
  pure def canDispel(
    barriers: Barriers,
    dispeller: str,
    target: DispelTarget,
  ): bool =
    match target {
      | BarrierAround(creature) => and {
          isEnclosed(barriers, creature),
          creature == dispeller or not(isEnclosed(barriers, dispeller)),
        }
      | EffectsOn(creature) => reaches(barriers, dispeller, creature)
    }
}
