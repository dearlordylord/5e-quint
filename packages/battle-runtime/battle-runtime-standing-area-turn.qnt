// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE
//
// A turn in a battle with an area that stays where it was cast. Insect Plague,
// Sleet Storm and Web share these rules, in .references/srd-5.2.1:
//
// - spells.md:3379, 5035 and 5921: who can save now, and once per turn. For
//   Sleet Storm and Web, docs/assumptions/space-sight-movement-and-areas.md,
//   A147, reads the once.
// - rules-glossary.md:725 and 509: what a foot in the area costs.
// - playing-the-game.md:877: a round is 6 seconds, one tick here.
//
// The table knows who stands where, so it reports every entry and every turn
// that starts or ends in the area.

module battleRuntimeStandingAreaTurn {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"

  // In Initiative order.
  type AreaCreature = AreaCaster | FirstCreature | SecondCreature

  type AreaTurn = {
    acting: AreaCreature,
    actionAvailable: bool,
    movementSpentFeet: int,
    // The area was cast on this turn, which had started before.
    areaAppeared: bool,
    savedThisTurn: Set[AreaCreature],
  }

  pure val AREA_CREATURES: Set[AreaCreature] = Set(AreaCaster, FirstCreature, SecondCreature)

  pure def newAreaTurn(creature: AreaCreature): AreaTurn = {
    acting: creature,
    actionAvailable: true,
    movementSpentFeet: 0,
    areaAppeared: false,
    savedThisTurn: Set(),
  }

  pure def nextAreaCreature(creature: AreaCreature): AreaCreature =
    match creature {
      | AreaCaster => FirstCreature
      | FirstCreature => SecondCreature
      | SecondCreature => AreaCaster
    }

  // The casting takes an action. Nobody has saved against a new area yet.
  pure def afterAreaCast(turn: AreaTurn): AreaTurn =
    { ...turn, actionAvailable: false, areaAppeared: true, savedThisTurn: Set() }

  pure def isAreaTriggerTime(
    turn: AreaTurn,
    creature: AreaCreature,
    timing: AreaEffectTriggerTiming,
  ): bool =
    match timing {
      | AreaAppearsInSpace => turn.areaAppeared
      | CreatureEntersArea => true
      | CreatureStartsTurnInArea => creature == turn.acting and not(turn.areaAppeared)
      | CreatureEndsTurnInArea => creature == turn.acting
      | _ => false
    }

  // One save a turn across all triggers of the spell.
  pure def areaSavesDue(
    turn: AreaTurn,
    timings: Set[AreaEffectTriggerTiming],
  ): Set[(AreaCreature, AreaEffectTriggerTiming)] =
    tuples(AREA_CREATURES, timings).filter(((creature, timing)) =>
      areaEffectTriggerCanResolve(
        true,
        isAreaTriggerTime(turn, creature, timing),
        onceAcrossQualifiedAreaTriggersProfile(timings, turn.savedThisTurn.contains(creature)),
        timing,
      )
    )

  pure def afterAreaSave(turn: AreaTurn, creature: AreaCreature): AreaTurn =
    { ...turn, savedThisTurn: turn.savedThisTurn.union(Set(creature)) }

  // Some feet through the area and then some outside it. rules-glossary.md:725:
  // each foot in Difficult Terrain "costs 1 extra foot", and :509: so does each
  // foot of a crawl, the only way for a Prone creature (:1187). The proof in
  // battle-runtime-standing-area-turn-tests.qnt compares this with the path cost
  // of movement-spatial-grapple.qnt, which has too many imports for a driver.
  pure def areaMovementCostFeet(prone: bool, areaFeet: int, openFeet: int): int = {
    val crawling = if (prone) 1 else 0
    areaFeet * (1 + 1 + crawling) + openFeet * (1 + crawling)
  }

  // playing-the-game.md:939: "you can move a distance equal to your Speed or
  // less."
  pure def movementLeftFeet(turn: AreaTurn, speedFeet: int): int =
    if (speedFeet > turn.movementSpentFeet) speedFeet - turn.movementSpentFeet else 0

  pure def afterMovement(turn: AreaTurn, costFeet: int): AreaTurn =
    { ...turn, movementSpentFeet: turn.movementSpentFeet + costFeet }

  // A round has passed when the caster's turn comes again.
  pure def areaTicksLeft(turn: AreaTurn, durationTicks: int): int =
    if (turn.acting == AreaCaster) durationTicks - 1 else durationTicks
}
