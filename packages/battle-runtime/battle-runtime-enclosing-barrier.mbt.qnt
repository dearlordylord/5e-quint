// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.ENCLOSING_BARRIER

module battleRuntimeEnclosingBarrierMbt {
  import creatureSizeOrder.* from "../shared-algebras/proofs/rule-core/creature-size-order"
  import spellEnclosingBarrier.* from "../shared-algebras/proofs/rule-core/spell-enclosing-barrier"

  // RAW anchor: .references/srd-5.2.1/spells.md, Resilient Sphere, Misty Step
  // and Dispel Magic.
  //
  // Two spellcasters and an ally take turns. A spellcaster can enclose anybody,
  // itself among them, teleport, cast Dispel Magic at a barrier or end its
  // Concentration, and whoever is enclosed can roll its barrier. The runtime
  // refuses the targets that the model refuses, offers each creature the targets
  // that the model lets it reach and a spell with a lasting area only outside
  // another caster's barrier, and moves it as far as the model says. Some traces
  // open with the wizard's barrier around the ally already, so that they reach
  // what a second casting does to the first.

  pure val WIZARD = "wizard"
  pure val SORCERER = "sorcerer"
  pure val ALLY = "ally"
  pure val INITIATIVE = [WIZARD, SORCERER, ALLY]
  pure val CREATURES = Set(WIZARD, SORCERER, ALLY)
  pure val SPELLCASTERS = Set(WIZARD, SORCERER)
  pure val SPEED = 30
  pure val BARRIER_LEVEL = 4

  type BarrierWitnessState = {
    qTurnOf: int,
    qActed: bool,
    // One spell with a slot on each turn.
    qSlotSpent: bool,
    qBarriers: Barriers,
    qRefused: bool,
    qEnclosed: Set[str],
    qCastTargets: Set[str],
    qPlacesArea: bool,
    qAttackTargets: Set[str],
    qDispelBarriers: Set[str],
    qDispelCreatures: Set[str],
    qConcentrating: Set[str],
    qOwnMovementFeet: int,
    qRollFeet: int,
  }

  var qState: BarrierWitnessState

  pure def actor(state: BarrierWitnessState): str = INITIATIVE[state.qTurnOf]

  // Whether the creature whose turn it is can still take the Magic action.
  pure def canCast(state: BarrierWitnessState): bool = and {
    SPELLCASTERS.contains(actor(state)),
    not(state.qActed),
    not(state.qSlotSpent),
  }

  // Resilient Sphere and Web need Concentration, so the caster's earlier barrier
  // is gone "the moment you start casting" (rules-glossary.md:455). It no longer
  // stands between the caster and the targets or the area that it then picks.
  pure def afterCastingStarts(state: BarrierWitnessState): Barriers =
    afterConcentrationEnds(state.qBarriers, actor(state))

  pure def observed(state: BarrierWitnessState): BarrierWitnessState = {
    val turnOf = actor(state)
    val barriers = state.qBarriers
    val casts = canCast(state)
    {
      ...state,
      qEnclosed: CREATURES.filter(creature => isEnclosed(barriers, creature)),
      qCastTargets: CREATURES.filter(creature =>
        casts and canTarget(afterCastingStarts(state), turnOf, creature, MediumSize)
      ),
      qPlacesArea: casts and canPlaceArea(afterCastingStarts(state), turnOf),
      qAttackTargets: CREATURES.exclude(Set(turnOf)).filter(creature =>
        not(state.qActed) and reaches(barriers, turnOf, creature)
      ),
      qDispelBarriers: CREATURES.filter(creature =>
        casts and canDispel(barriers, turnOf, BarrierAround(creature))
      ),
      qDispelCreatures: CREATURES.filter(creature =>
        casts and canDispel(barriers, turnOf, EffectsOn(creature))
      ),
      qConcentrating: CREATURES.filter(creature => isConcentrating(barriers, creature)),
      qOwnMovementFeet: movementFeet(barriers, turnOf, OwnMovement, SPEED),
      qRollFeet: if (state.qActed) 0 else movementFeet(barriers, turnOf, RollBarrier, SPEED),
    }
  }

  action init = {
    nondet allyIsEnclosed = Set(true, false).oneOf()
    qState' = observed({
      qTurnOf: 0,
      qActed: false,
      qSlotSpent: false,
      qBarriers: if (allyIsEnclosed) afterCast(Map(), WIZARD, ALLY, Willing) else Map(),
      qRefused: false,
      qEnclosed: Set(),
      qCastTargets: Set(),
      qPlacesArea: false,
      qAttackTargets: Set(),
      qDispelBarriers: Set(),
      qDispelCreatures: Set(),
      qConcentrating: Set(),
      qOwnMovementFeet: 0,
      qRollFeet: 0,
    })
  }

  action doCast = all {
    canCast(qState),
    nondet target = CREATURES.oneOf()
    // The caster is willing to enclose itself.
    nondet willing = Set(true, false).oneOf()
    nondet succeeds = Set(true, false).oneOf()
    val answer =
      if (willing or target == actor(qState)) Willing
      else if (succeeds) SaveSucceeded
      else SaveFailed
    val casts = canTarget(afterCastingStarts(qState), actor(qState), target, MediumSize)
    qState' = observed({
      ...qState,
      qActed: casts,
      qSlotSpent: casts,
      qRefused: not(casts),
      qBarriers:
        if (casts) afterCast(qState.qBarriers, actor(qState), target, answer)
        else qState.qBarriers,
    }),
  }

  // A casting that its target resists, by a caster whose first barrier stands.
  action doResistedRecast = all {
    qState.qConcentrating.contains(actor(qState)),
    qState.qCastTargets.exclude(Set(actor(qState))) != Set(),
    nondet target = qState.qCastTargets.exclude(Set(actor(qState))).oneOf()
    qState' = observed({
      ...qState,
      qActed: true,
      qSlotSpent: true,
      qRefused: false,
      qBarriers: afterCast(qState.qBarriers, actor(qState), target, SaveSucceeded),
    }),
  }

  action doRoll = all {
    qState.qRollFeet > 0,
    qState' = observed({
      ...qState,
      qActed: true,
      qRefused: false,
      qBarriers: afterMovement(qState.qBarriers, actor(qState), RollBarrier),
    }),
  }

  // Misty Step takes a Bonus Action.
  action doTeleport = all {
    SPELLCASTERS.contains(actor(qState)),
    not(qState.qSlotSpent),
    qState' = observed({
      ...qState,
      qSlotSpent: true,
      qRefused: false,
      qBarriers: afterMovement(qState.qBarriers, actor(qState), Teleportation),
    }),
  }

  action doDispel = all {
    qState.qDispelBarriers != Set(),
    nondet creature = qState.qDispelBarriers.oneOf()
    nondet slotLevel = Set(3, 4).oneOf()
    // The check that a spell above the slot's level asks for.
    nondet checkBeatsDc = Set(true, false).oneOf()
    val ends = slotLevel >= BARRIER_LEVEL or checkBeatsDc
    qState' = observed({
      ...qState,
      qActed: true,
      qSlotSpent: true,
      qRefused: false,
      qBarriers: if (ends) withoutBarrier(qState.qBarriers, creature) else qState.qBarriers,
    }),
  }

  action doEndConcentration = all {
    qState.qConcentrating.contains(actor(qState)),
    qState' = observed({
      ...qState,
      qRefused: false,
      qBarriers: afterConcentrationEnds(qState.qBarriers, actor(qState)),
    }),
  }

  action doEndTurn =
    qState' = observed({
      ...qState,
      qTurnOf: (qState.qTurnOf + 1) % 3,
      qActed: false,
      qSlotSpent: false,
      qRefused: false,
    })

  action step = any {
    doCast,
    doResistedRecast,
    doRoll,
    doTeleport,
    doDispel,
    doEndConcentration,
    doEndTurn,
  }
}
