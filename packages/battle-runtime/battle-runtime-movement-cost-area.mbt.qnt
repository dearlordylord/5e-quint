// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOVEMENT_COST_AREA

// Replays the movement cost area core against a battle of two casters who take
// turns. Both have Plant Growth and a Speed of 30 feet. One step is one casting, one
// walk or the end of a turn.
//
// Left out: climbing, crawling, dragging, Freedom of Movement and a dead caster.
// They have runtime tests.

module battleRuntimeMovementCostAreaMbt {
  import spellMovementCostArea.* from "../shared-algebras/proofs/rule-core/spell-movement-cost-area"

  pure val NAMES: Set[str] = Set("thicket", "brambles")
  pure val CREATURES: Set[str] = Set("druid", "ranger")
  pure val SPEED: int = 30

  var qAreas: str -> int
  var qActing: str
  // The Magic action, and with it the one casting of the turn.
  var qHasCast: bool
  var qSpentFeet: int
  // Whether the battle took the last walk that was tried.
  var qWalkTaken: bool

  pure def other(creature: str): str = if (creature == "druid") "ranger" else "druid"

  action init = all {
    qAreas' = Map(),
    qActing' = "druid",
    qHasCast' = false,
    qSpentFeet' = 0,
    qWalkTaken' = true,
  }

  action doPlantGrowth = {
    nondet name = NAMES.oneOf()
    all {
      not(qHasCast),
      not(qAreas.keys().contains(name)),
      qAreas' = qAreas.put(name, 4),
      qHasCast' = true,
      qActing' = qActing,
      qSpentFeet' = qSpentFeet,
      qWalkTaken' = qWalkTaken,
    }
  }

  action doWalk = {
    nondet feet = Set(5, 10).oneOf()
    nondet difficultTerrain = Set(true, false).oneOf()
    nondet thicketFeet = 0.to(6).oneOf()
    nondet bramblesFeet = Set(0, 3).oneOf()
    // The question asks for the feet inside once an area is there.
    val asked = qAreas.keys().size() > 0
    val inside = Map("thicket" -> thicketFeet, "brambles" -> bramblesFeet)
    val walk = {
      feet: feet,
      difficultTerrain: difficultTerrain,
      inside: NAMES.filter(name => asked and inside.get(name) > 0).mapBy(name => inside.get(name)),
    }
    val taken = walkReportIsValid(qAreas, walk)
      and qSpentFeet + walkCost(qAreas, walk) <= SPEED
    all {
      qSpentFeet' = if (taken) qSpentFeet + walkCost(qAreas, walk) else qSpentFeet,
      qWalkTaken' = taken,
      qAreas' = qAreas,
      qHasCast' = qHasCast,
      qActing' = qActing,
    }
  }

  action doEndTurn = all {
    qActing' = other(qActing),
    qHasCast' = false,
    qSpentFeet' = 0,
    qWalkTaken' = qWalkTaken,
    qAreas' = qAreas,
  }

  action step = any {
    doPlantGrowth,
    doWalk,
    doWalk,
    doEndTurn,
  }
}
