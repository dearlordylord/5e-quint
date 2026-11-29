// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.COMPOSITION.TURN_BOUNDARY_EFFECT_LIFECYCLE_ORDERING

module battleRuntimeTurnAdvancement {
  import attackActionAdditionalAttacks.* from "../shared-algebras/proofs/rule-core/attack-action-additional-attacks"
  import battleRuntimeMovementBridge.* from "./battle-runtime-movement-bridge"
  import battleRuntimeFighterOngoingFeatureLifecycle.* from "./battle-runtime-fighter-ongoing-feature-lifecycle"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeTimedEffects.* from "./battle-runtime-timed-effects"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"

  pure def actorIsDead(state: BattleState, actor: Actor): bool =
    match actor {
      | Fighter => combatantIsDead(state.fighter)
      | Goblin => combatantIsDead(state.goblin)
    }

  // What ends at the start of the Fighter's turn besides its effects: Help it
  // gave, and the spell or movement it readied.
  pure def expireFighterStartOfTurnHelpAndReadied(state: BattleState): BattleState = {
    ...state,
    fighterHelpAttackGoblinForGoblin: false,
    fighter: { ...state.fighter, readiedSpellHeld: false, readiedMovementHeld: false },
  }

  // ASSUMPTIONS.md A73: a dead creature takes no turn. Its turn passes with
  // only what ends at its start and end, and nothing asked of it. `state` has
  // the Initiative order on the passed turn.
  pure def passDeadActorTurn(state: BattleState): BattleState = {
    val passedActor = currentActor(state)
    val startEnded = expireStartOfTurnSpellEffects(expireFighterStartOfTurnOngoingFeatures(state, passedActor), passedActor)
    val helpAndReadiedEnded =
      if (passedActor == Fighter) expireFighterStartOfTurnHelpAndReadied(startEnded)
      else startEnded
    expireFighterEndOfTurnOngoingFeatures(expireEndOfTurnSpellEffects(helpAndReadiedEnded))
  }

  // A terminal actor advances to the next living participant's pending start.
  // The two-participant slice can move only if the other participant is alive.
  pure def passDeadCurrentActor(state: BattleState): BattleState = {
    val following = nextInitiative(state.initiative)
    if (actorIsDead(state, currentActor(state)) and not(actorIsDead(state, following.stillToAct.actor))) {
      val ended = expireFighterEndOfTurnOngoingFeatures(expireEndOfTurnSpellEffects(state))
      {
        ...ended,
        initiative: following,
        lastTurnActor: if (currentActor(state) == Fighter) LastTurnFighter else LastTurnGoblin,
        legendaryActionWindowConsumed: false,
      }
    } else state
  }

  // With nobody alive, the order stays where it is (A73).
  pure def endTurn(state: BattleState): BattleState =
    if (actorIsDead(state, Fighter) and actorIsDead(state, Goblin)) state
    else endTurnToNextLivingActor(state)

  pure def endTurnToNextLivingActor(state: BattleState): BattleState = {
    val outgoing = normalizeFighterEarlyEndedOngoingFeatures(expireFighterEndOfTurnOngoingFeatures(expireEndOfTurnSpellEffects(state)))
    if (actorIsDead(outgoing, Fighter) and actorIsDead(outgoing, Goblin)) outgoing
    else startNextLivingActorTurn(outgoing)
  }

  pure def startNextLivingActorTurn(outgoing: BattleState): BattleState = {
    val followingInitiative = nextInitiative(outgoing.initiative)
    // The outgoing turn has settled before the next participant is chosen.
    val passesDeadTurn = actorIsDead(outgoing, followingInitiative.stillToAct.actor)
    val featureChecked =
      if (passesDeadTurn) passDeadActorTurn({ ...outgoing, initiative: followingInitiative }).with("initiative", outgoing.initiative)
      else outgoing
    val advancedInitiative =
      if (passesDeadTurn) nextInitiative(followingInitiative)
      else followingInitiative
    val nextActor = advancedInitiative.stillToAct.actor
    val startTimingsEnded = expireStartOfTurnSpellEffects(expireFighterStartOfTurnOngoingFeatures(featureChecked, nextActor), nextActor)
    val featureAdvanced = applyStartOfTurnSpellEffects(startTimingsEnded, nextActor)
    val spellDurationAdvanced = if (advancedInitiative.round > featureChecked.initiative.round)
      tickRoundDurationSpellEffects(featureAdvanced)
    else
      featureAdvanced
    val turnAdvanced = { ...spellDurationAdvanced, initiative: advancedInitiative }
    val nextActorStep =
      if (nextActor == Fighter)
        battleRuntimeStartTurn(movementProjectionForFighter(turnAdvanced, WalkSpeedKind))
      else
        battleRuntimeStartTurn(movementProjectionForGrappledGoblin(turnAdvanced))
    val advancedFighter = if (nextActor == Fighter)
      { ...spellDurationAdvanced.fighter, reactionAvailable: nextActorStep.reactionAvailable, movementSpent: nextActorStep.movementSpentFeet, dodging: nextActorStep.dodging }
    else
      spellDurationAdvanced.fighter
    val advancedGoblin = if (nextActor == Goblin)
      { ...spellDurationAdvanced.goblin, reactionAvailable: nextActorStep.reactionAvailable, movementSpent: nextActorStep.movementSpentFeet, dodging: nextActorStep.dodging }
    else
      spellDurationAdvanced.goblin
    {
      ...spellDurationAdvanced,
      initiative: advancedInitiative,
      actionAvailable: nextActorStep.actionAvailable,
      bonusActionAvailable: nextActorStep.bonusActionAvailable,
      spellSlotUsesThisTurn: Set(),
      levelOnePlusSpellCastsThisTurn: Set(),
      quickenedLevelOnePlusSpellCastsThisTurn: Set(),
      attackRollMadeThisTurn: false,
      dashMovementBonus: nextActorStep.dashMovementBonus,
      jumpDistanceMultiplier: 1,
      disengaged: nextActorStep.disengaged,
      lightWeaponAttackMade: false,
      fighterHelpAttackGoblinForGoblin: if (nextActor == Fighter) nextActorStep.helpAttackHeld else spellDurationAdvanced.fighterHelpAttackGoblinForGoblin,
      fighter: {
        ...advancedFighter,
        readiedSpellHeld: if (spellDurationAdvanced.fighter.readiedSpellHeld and nextActor == Fighter) false else spellDurationAdvanced.fighter.readiedSpellHeld,
        readiedMovementHeld: if (nextActor == Fighter) nextActorStep.readiedMovementHeld else spellDurationAdvanced.fighter.readiedMovementHeld,
        sneakAttackUsedThisTurn: false,
        // Extra Attack grants attacks only within the current Attack action;
        // unspent slots cannot cross the canonical End Turn boundary.
        extraAttackSlotsRemaining: NoAdditionalAttacks,
        cleaveExtraAttackUsedThisTurn: false,
      },
      goblin: {
        ...advancedGoblin,
        legendaryUsesRemaining: if (nextActor == Goblin) 2 else spellDurationAdvanced.goblin.legendaryUsesRemaining,
        multiattackDispatchesRemaining: 0,
      },
      lastTurnActor: if (currentActor(featureChecked) == Fighter) LastTurnFighter else LastTurnGoblin,
      legendaryActionWindowConsumed: false,
    }
  }

}
