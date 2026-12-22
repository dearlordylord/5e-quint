// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.UNHINDERED_MOVEMENT
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-unhindered-movement

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Freedom of Movement": "For the duration,
//   the target's movement is unaffected by Difficult Terrain, and spells and
//   other magical effects can neither reduce the target's Speed nor cause the
//   target to have the Paralyzed or Restrained conditions. The target also has
//   a Swim Speed equal to its Speed. In addition, the target can spend 5 feet
//   of movement to automatically escape from nonmagical restraints, such as
//   manacles or a creature imposing the Grappled condition on it."
// - .references/srd-5.2.1/rules-glossary.md, "Magical Effect": "An effect is
//   magical if it is created by a spell, a magic item, or a phenomenon that a
//   rule labels as magical."
// - .references/srd-5.2.1/rules-glossary.md, "Difficult Terrain": "every foot
//   of movement in that space costs 1 extra foot."
// - .references/srd-5.2.1/rules-glossary.md, "Grappled": "Your Speed is 0 and
//   can't increase."
//
// Scope: which of a creature's Speed changes and conditions the spell stops,
// what a foot of its movement costs, and what escaping a grapple takes
// (ASSUMPTIONS.md A113). How the Speed changes that remain combine is
// speed-collector-core's.

module spellUnhinderedMovement {
  import speedCollectorCore.* from "./speed-collector-core"

  type MovementCondition =
    | ParalyzedCondition
    | RestrainedCondition
    | OtherCondition(str)

  type ConditionSource = {
    condition: MovementCondition,
    // Given by a spell or another magical effect.
    magical: bool,
  }

  pure def changeReduces(change: SpeedChange): bool =
    match change {
      | Delta(feet) => feet < 0
      | RatioChange(ratio) => ratio.numerator < ratio.denominator
      | Zero => true
    }

  // Of the Speed modifiers, those that come from spells are the ones that
  // overlap as castings do.
  pure def fromSpell(modifier: SpeedModifier): bool =
    match modifier.overlap {
      | SameSpell(_) => true
      | MostRecentOnly(_) => false
      | ReductionCap(_) => false
      | EachApplies(_) => false
    }

  // A spell's reductions don't reach the creature, so they don't take part in
  // combining castings either.
  pure def freedModifiers(modifiers: List[SpeedModifier]): List[SpeedModifier] =
    modifiers.select(modifier =>
      not(fromSpell(modifier) and changeReduces(modifier.change)))

  // A save-gated turn constraint's ratio is a spell's too (Slow).
  pure def freedSpeedCircumstances(c: SpeedCircumstances): SpeedCircumstances =
    {
      ...c,
      modifiers: freedModifiers(c.modifiers),
      ratios: c.ratios.select(ratio => ratio.numerator >= ratio.denominator),
    }

  pure def stopsCondition(source: ConditionSource): bool =
    source.magical and (match source.condition {
      | ParalyzedCondition => true
      | RestrainedCondition => true
      | OtherCondition(_) => false
    })

  // Only stopped while the spell lasts: the source stays, and gives its
  // condition again if it outlasts the spell.
  pure def conditionsHad(
    sources: Set[ConditionSource],
    freed: bool,
  ): Set[MovementCondition] =
    sources
      .filter(source => not(freed and stopsCondition(source)))
      .map(source => source.condition)

  // What each foot costs: 1, 1 more for crawling and 1 more in Difficult
  // Terrain, all of it doubled where a spell halves the creature's Speed.
  pure def footCost(
    crawling: bool,
    difficultTerrain: bool,
    speedHalvedBySpell: bool,
    freed: bool,
  ): int = {
    val extra = (if (crawling) 1 else 0) + (if (difficultTerrain and not(freed)) 1 else 0)
    (1 + extra) * (if (speedHalvedBySpell and not(freed)) 2 else 1)
  }

  type GrappledCreature = {
    // Its Speed with no creature grappling it.
    speedUngrappled: int,
    spentFeet: int,
    grapplers: int,
  }

  // Grappled holds Speed at 0, so the feet come from the movement the
  // creature has left without being Grappled. Each grappler is one restraint.
  pure def canEscapeWithMovement(
    creature: GrappledCreature,
    freed: bool,
    costFeet: int,
  ): bool = and {
    freed,
    creature.grapplers > 0,
    creature.spentFeet + costFeet <= creature.speedUngrappled,
  }

  pure def afterEscapeWithMovement(
    creature: GrappledCreature,
    freed: bool,
    costFeet: int,
  ): GrappledCreature =
    if (canEscapeWithMovement(creature, freed, costFeet))
      {
        ...creature,
        spentFeet: creature.spentFeet + costFeet,
        grapplers: creature.grapplers - 1,
      }
    else creature
}
