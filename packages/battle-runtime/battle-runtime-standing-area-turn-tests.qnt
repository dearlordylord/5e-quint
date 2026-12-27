// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE

module battleRuntimeStandingAreaTurnTests {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import movementSpatialGrapple as Movement from "../shared-algebras/proofs/rule-core/movement-spatial-grapple"

  run test_standing_area_movement_costs_what_the_shared_path_costs =
    assert(
      tuples(Set(true, false), 0.to(30), 0.to(30)).forall(((prone, areaFeet, openFeet)) =>
        areaMovementCostFeet(prone, areaFeet, openFeet) ==
          Movement::movementPathCostFeet(
            Movement::markedMovementPath(prone, areaFeet + openFeet, areaFeet, true, 0)
          )
      )
    )

  // An area that was cast on this turn appeared after the turn had started.
  run test_standing_area_start_of_turn_waits_for_a_later_turn = {
    val timings = Set(CreatureStartsTurnInArea)
    val cast = afterAreaCast(newAreaTurn(AreaCaster))
    all {
      assert(areaSavesDue(cast, timings) == Set()),
      assert(areaSavesDue(newAreaTurn(AreaCaster), timings) == Set((AreaCaster, CreatureStartsTurnInArea))),
      assert(areaSavesDue(afterAreaSave(newAreaTurn(AreaCaster), AreaCaster), timings) == Set()),
    }
  }
}
