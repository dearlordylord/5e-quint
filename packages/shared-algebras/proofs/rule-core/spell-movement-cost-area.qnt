// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MOVEMENT_COST_AREA
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-movement-cost-area

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Plant Growth": "A creature moving through
//   that area must spend 4 feet of movement for every 1 foot it moves."
// - .references/srd-5.2.1/rules-glossary.md, "Difficult Terrain": "every foot of
//   movement in that space costs 1 extra foot".
//
// Scope: what a walk costs through areas with a price of their own, and which
// reports of it are refused (ASSUMPTIONS.md A217). The table says where the areas
// are. Climbing, crawling and dragging add their extra feet as Difficult Terrain does.

module spellMovementCostArea {
  type Walk = {
    feet: int,
    // Whether the whole walk is in Difficult Terrain, for the ground's own reasons.
    difficultTerrain: bool,
    // The feet inside each area. A foot inside two areas counts in one.
    inside: str -> int,
  }

  pure def sumOver(names: Set[str], value: (str) => int): int =
    names.fold(0, (sum, name) => sum + value(name))

  pure def walkReportIsValid(areas: str -> int, walk: Walk): bool = and {
    walk.feet > 0,
    walk.inside.keys().subseteq(areas.keys()),
    walk.inside.keys().forall(name => walk.inside.get(name) > 0),
    sumOver(walk.inside.keys(), name => walk.inside.get(name)) <= walk.feet,
  }

  // `areas` maps each area to the feet that one foot of movement costs there.
  pure def walkCost(areas: str -> int, walk: Walk): int =
    walk.feet
      + (if (walk.difficultTerrain) walk.feet else 0)
      + sumOver(
        walk.inside.keys(),
        name => walk.inside.get(name) * (areas.get(name) - 1)
      )
}
