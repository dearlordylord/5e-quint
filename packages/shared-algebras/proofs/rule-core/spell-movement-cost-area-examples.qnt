// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-movement-cost-area

module spellMovementCostAreaExamples {
  import spellMovementCostArea.* from "./spell-movement-cost-area"

  pure val overgrown: str -> int = Map("thicket" -> 4, "brambles" -> 4)
  pure def walkOf(feet: int, inside: str -> int): Walk =
    { feet: feet, difficultTerrain: false, inside: inside }

  run test_a_foot_inside_costs_four_and_one_outside_costs_one = all {
    assert(walkCost(overgrown, walkOf(5, Map("thicket" -> 5))) == 20),
    assert(walkCost(overgrown, walkOf(15, Map("thicket" -> 5))) == 30),
    assert(walkCost(overgrown, walkOf(15, Map())) == 15),
    assert(walkCost(overgrown, walkOf(7, Map("thicket" -> 4, "brambles" -> 2))) == 25),
  }

  run test_difficult_terrain_adds_its_own_foot = {
    val walk = { ...walkOf(5, Map("thicket" -> 5)), difficultTerrain: true }
    assert(walkCost(overgrown, walk) == 25)
  }

  run test_a_report_names_areas_that_are_there_and_no_more_feet_than_the_walk = all {
    assert(walkReportIsValid(overgrown, walkOf(5, Map("thicket" -> 3, "brambles" -> 2)))),
    assert(not(walkReportIsValid(overgrown, walkOf(5, Map("thicket" -> 3, "brambles" -> 3))))),
    assert(not(walkReportIsValid(overgrown, walkOf(5, Map("hedge" -> 1))))),
    assert(not(walkReportIsValid(overgrown, walkOf(5, Map("thicket" -> 0))))),
  }
}
