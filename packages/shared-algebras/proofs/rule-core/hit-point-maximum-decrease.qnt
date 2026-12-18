// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.HIT_POINTS.MAXIMUM_DECREASE
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-failed-save-hit-point-maximum-decrease

// A drain: damage that also reduces the Hit Point maximum by the damage the
// creature took.
//
// RAW anchors (SRD 5.2.1):
//   - playing-the-game.md, "Hit Point Maximum of 0": "A creature dies if its
//     Hit Point maximum reaches 0. Certain effects drain life energy,
//     reducing a creature's Hit Point maximum."
//   - rules-glossary.md, "Hit Points": "You can't have more Hit Points than
//     your Hit Point maximum."
//   - spells.md, "Harm": "its Hit Point maximum is reduced by an amount equal
//     to the Necrotic damage it took ... This spell can't reduce a target's
//     Hit Point maximum below 1."
//   - spells.md, "Aura of Life": "your Hit Point maximums can't be reduced."
module hitPointMaximumDecrease {
  // The creature after the damage: its Hit Points, its Hit Point maximum and
  // how much drains have reduced that maximum.
  type DrainedCreature = {
    hitPoints: int,
    hitPointMaximum: int,
    reduction: int,
  }

  type Drain = {
    damageTaken: int,
    floor: int,
    // An aura keeps the creature's maximum from being reduced.
    maximumProtected: bool,
  }

  type DrainOutcome = {
    creature: DrainedCreature,
    dies: bool,
  }

  pure def nonNegative(value: int): int = if (value > 0) value else 0

  pure def smaller(left: int, right: int): int = if (left < right) left else right

  // The reduction the drain adds: the damage taken, but not below the floor,
  // and none for a protected creature.
  pure def drainReduction(creature: DrainedCreature, drain: Drain): int =
    if (drain.maximumProtected) 0
    else smaller(
      nonNegative(drain.damageTaken),
      nonNegative(creature.hitPointMaximum - drain.floor),
    )

  pure def drained(creature: DrainedCreature, drain: Drain): DrainOutcome = {
    val reduction = drainReduction(creature, drain)
    val hitPointMaximum = creature.hitPointMaximum - reduction
    {
      creature: {
        hitPoints: smaller(creature.hitPoints, hitPointMaximum),
        hitPointMaximum: hitPointMaximum,
        reduction: creature.reduction + reduction,
      },
      dies: hitPointMaximum == 0,
    }
  }
}
