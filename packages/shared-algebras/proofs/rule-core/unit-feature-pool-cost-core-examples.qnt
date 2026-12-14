// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.bonus-action-healing-movement-rider
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.activation-alternate-cost

module unitFeaturePoolCostCoreExamples {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"
  import actionTurnProcedures.* from "./action-turn-procedures"
  import unitFeaturePoolCostCore.* from "./unit-feature-pool-cost-core"
  import heroicInspirationRerollCore.* from "./heroic-inspiration-reroll-core"
  import secondWindHeroicInspiration.* from "./second-wind-heroic-inspiration"

  run test_second_wind_spends_bonus_action_and_heals = {
    val result = resolveSecondWind(
      initialTurnProcedureState,
      { usesRemaining: 2, maximumUses: 2 },
      {
        kind: PlayerCharacter,
        hitPoints: 3,
        hitPointMaximum: 20,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: false,
      },
      resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 6, fighterLevel: 4 }
    )
    all {
      assert(not(result.turn.bonusActionAvailable)),
      assert(result.pool.usesRemaining == 1),
      assert(result.recovery.vitals.hitPoints == 13),
      assert(legalHitPointRecoveryState(
        result.recovery.vitals,
        result.recovery.deathSavingThrows,
        result.recovery.positiveHitPointUnconsciousRecovery
      )),
    }
  }

  run test_second_wind_heroic_inspiration_uses_lower_replacement = {
    val original = { healingRoll: 9, fighterLevel: 5 }
    val chosen = resolveSecondWindHeroicInspiration(
      true, original, HeroicInspirationAvailable, RerollSecondWindDie(2)
    )
    val declined = resolveSecondWindHeroicInspiration(
      true, original, HeroicInspirationAvailable, KeepSecondWindDie
    )
    all {
      assert(chosen.valid),
      assert(chosen.effective == { healingRoll: 2, fighterLevel: 5 }),
      assert(chosen.inspirationAfter == NoHeroicInspiration),
      assert(declined.valid),
      assert(declined.effective == original),
      assert(declined.inspirationAfter == HeroicInspirationAvailable),
    }
  }

  run test_second_wind_heroic_inspiration_rejects_invalid_replacement_or_source = {
    val original = { healingRoll: 9, fighterLevel: 5 }
    val wrongFace = resolveSecondWindHeroicInspiration(
      true, original, HeroicInspirationAvailable, RerollSecondWindDie(11)
    )
    val noInspiration = resolveSecondWindHeroicInspiration(
      true, original, NoHeroicInspiration, RerollSecondWindDie(2)
    )
    val notPlayer = resolveSecondWindHeroicInspiration(
      false, original, HeroicInspirationAvailable, RerollSecondWindDie(2)
    )
    all {
      assert(not(wrongFace.valid)),
      assert(wrongFace.effective == original),
      assert(wrongFace.inspirationAfter == HeroicInspirationAvailable),
      assert(not(noInspiration.valid)),
      assert(notPlayer.effective == original),
      assert(not(notPlayer.valid)),
    }
  }

  run test_second_wind_non_admission_preserves_recovery_lifecycle = {
    val lifecycle = resetDeathSavingThrowLifecycle
    val result = resolveSecondWind(
      initialTurnProcedureState,
      { usesRemaining: 0, maximumUses: 2 },
      {
        kind: PlayerCharacter,
        hitPoints: 5,
        hitPointMaximum: 20,
        temporaryHitPoints: 0,
        dead: false,
        unconscious: true,
      },
      lifecycle,
      EndsWhenHitPointsRegained,
      { healingRoll: 6, fighterLevel: 4 }
    )
    all {
      assert(result.turn == initialTurnProcedureState),
      assert(result.pool.usesRemaining == 0),
      assert(result.recovery.vitals.hitPoints == 5),
      assert(result.recovery.deathSavingThrows == lifecycle),
      assert(result.recovery.positiveHitPointUnconsciousRecovery == EndsWhenHitPointsRegained),
      assert(result.recovery.hitPointsRegained == 0),
    }
  }

  run test_tactical_shift_movement_is_optional_and_atomic_with_second_wind = {
    val vitals = {
      kind: PlayerCharacter,
      hitPoints: 4,
      hitPointMaximum: 30,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val pool = { usesRemaining: 3, maximumUses: 3 }
    val healing = { healingRoll: 3, fighterLevel: 5 }
    val chosen = {
      featureAvailable: true,
      chooseMove: true,
      movementFillPresent: true,
      speedFeet: 30,
      movementCostFeet: 10,
      travelDistanceFeet: 10,
      provokesOpportunityAttacks: false,
    }
    val moved = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, chosen, 5
    )
    val declined = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, chooseMove: false, movementFillPresent: false, movementCostFeet: 0, travelDistanceFeet: 0 }, 5
    )
    val declineWithZeroDistanceFill = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, chooseMove: false, movementCostFeet: 0, travelDistanceFeet: 0 }, 5
    )
    val declineWithMovement = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, chooseMove: false }, 5
    )
    val overCap = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, movementCostFeet: 20 }, 5
    )
    val provoking = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, provokesOpportunityAttacks: true }, 5
    )
    val unqualified = resolveSecondWindWithTacticalShift(
      initialTurnProcedureState, pool, vitals,
      resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery,
      healing, { ...chosen, featureAvailable: false }, 5
    )
    all {
      assert(moved.admitted),
      assert(moved.secondWind.recovery.vitals.hitPoints == 12),
      assert(moved.secondWind.pool.usesRemaining == 2),
      assert(not(moved.secondWind.turn.bonusActionAvailable)),
      assert(moved.tacticalShiftMovementCostFeet == 10),
      assert(moved.tacticalShiftTravelDistanceFeet == 10),
      assert(moved.ordinaryMovementSpentFeet == 5),
      assert(not(moved.opportunityAttackWindow)),
      assert(declined.admitted),
      assert(declined.tacticalShiftMovementCostFeet == 0),
      assert(declined.tacticalShiftTravelDistanceFeet == 0),
      assert(declined.secondWind.pool.usesRemaining == 2),
      assert(not(declineWithMovement.admitted)),
      assert(not(declineWithZeroDistanceFill.admitted)),
      assert(declineWithMovement.secondWind.pool.usesRemaining == 3),
      assert(not(overCap.admitted)),
      assert(overCap.secondWind.pool.usesRemaining == 3),
      assert(overCap.secondWind.recovery.vitals.hitPoints == 4),
      assert(not(provoking.admitted)),
      assert(not(unqualified.admitted)),
    }
  }

  run test_tactical_shift_spike_growth_order_changes_hit_points = {
    val vitals = {
      kind: PlayerCharacter,
      hitPoints: 4,
      hitPointMaximum: 30,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val movement = {
      featureAvailable: true,
      chooseMove: true,
      movementFillPresent: true,
      speedFeet: 30,
      movementCostFeet: 15,
      travelDistanceFeet: 10,
      provokesOpportunityAttacks: false,
    }
    val healedBeforeMoving = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 }, movement, 0,
      { distanceFeet: 5, damage: 6 }, HealFirst
    )
    val movedBeforeHealing = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 }, movement, 0,
      { distanceFeet: 5, damage: 6 }, MoveFirst
    )
    all {
      assert(healedBeforeMoving.admitted),
      assert(movedBeforeHealing.admitted),
      assert(healedBeforeMoving.vitals.hitPoints == 6),
      assert(movedBeforeHealing.vitals.hitPoints == 8),
      assert(healedBeforeMoving.pool.usesRemaining == 2),
      assert(movedBeforeHealing.pool.usesRemaining == 2),
      assert(not(healedBeforeMoving.turn.bonusActionAvailable)),
      assert(not(movedBeforeHealing.turn.bonusActionAvailable)),
      assert(healedBeforeMoving.ordinaryMovementSpentFeet == 0),
      assert(movedBeforeHealing.ordinaryMovementSpentFeet == 0),
      assert(healedBeforeMoving.tacticalShiftMovementCostFeet == 15),
      assert(healedBeforeMoving.tacticalShiftTravelDistanceFeet == 10),
      assert(movedBeforeHealing.tacticalShiftMovementCostFeet == 15),
      assert(movedBeforeHealing.tacticalShiftTravelDistanceFeet == 10),
      assert(not(healedBeforeMoving.opportunityAttackWindow)),
      assert(not(movedBeforeHealing.opportunityAttackWindow)),
    }
  }

  run test_tactical_shift_spike_growth_requires_movement_and_valid_damage = {
    val vitals = {
      kind: PlayerCharacter,
      hitPoints: 4,
      hitPointMaximum: 30,
      temporaryHitPoints: 0,
      dead: false,
      unconscious: false,
    }
    val declinedMovement = {
      featureAvailable: true,
      chooseMove: false,
      movementFillPresent: false,
      speedFeet: 30,
      movementCostFeet: 0,
      travelDistanceFeet: 0,
      provokesOpportunityAttacks: false,
    }
    val noTraversal = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 }, declinedMovement, 0,
      { distanceFeet: 0, damage: 0 }, HealFirst
    )
    val contradictoryDamage = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 }, declinedMovement, 0,
      { distanceFeet: 5, damage: 6 }, MoveFirst
    )
    val impossibleFiveFootDamage = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 },
      { ...declinedMovement, chooseMove: true, movementFillPresent: true, movementCostFeet: 5, travelDistanceFeet: 5 },
      0, { distanceFeet: 5, damage: 0 }, HealFirst
    )
    val impossibleOneFootDamage = resolveSecondWindWithTacticalShiftSpikeGrowth(
      initialTurnProcedureState, { usesRemaining: 3, maximumUses: 3 },
      vitals, resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      { healingRoll: 3, fighterLevel: 5 },
      { ...declinedMovement, chooseMove: true, movementFillPresent: true, movementCostFeet: 1, travelDistanceFeet: 1 },
      0, { distanceFeet: 1, damage: 100 }, HealFirst
    )
    all {
      assert(noTraversal.admitted),
      assert(noTraversal.vitals.hitPoints == 12),
      assert(noTraversal.pool.usesRemaining == 2),
      assert(noTraversal.tacticalShiftMovementCostFeet == 0),
      assert(noTraversal.tacticalShiftTravelDistanceFeet == 0),
      assert(not(contradictoryDamage.admitted)),
      assert(not(impossibleFiveFootDamage.admitted)),
      assert(not(impossibleOneFootDamage.admitted)),
      assert(contradictoryDamage.vitals.hitPoints == 4),
      assert(contradictoryDamage.pool.usesRemaining == 3),
      assert(contradictoryDamage.turn.bonusActionAvailable),
    }
  }

  run test_cunning_action_spends_bonus_action_for_dash_disengage_or_hide = {
    val dash = resolveCunningAction(initialTurnProcedureState, {
      choice: CunningDash,
      speedFeet: 30,
      hideFacts: { prerequisiteSatisfied: false, checkTotal: 0, dc: 10 },
    })
    val disengage = resolveCunningAction(initialTurnProcedureState, {
      choice: CunningDisengage,
      speedFeet: 30,
      hideFacts: { prerequisiteSatisfied: false, checkTotal: 0, dc: 10 },
    })
    val hide = resolveCunningAction(initialTurnProcedureState, {
      choice: CunningHide,
      speedFeet: 30,
      hideFacts: { prerequisiteSatisfied: true, checkTotal: 18, dc: 15 },
    })
    all {
      assert(not(dash.bonusActionAvailable)),
      assert(dash.dashMovementBonusFeet == 30),
      assert(not(disengage.bonusActionAvailable)),
      assert(disengage.disengaged),
      assert(not(hide.bonusActionAvailable)),
      assert(hide.hidden),
    }
  }

  run test_innate_sorcery_spends_bonus_action_and_long_rest_use = {
    val state = {
      turn: initialTurnProcedureState,
      pool: { usesRemaining: 2, maximumUses: 2 },
      occurrence: NoInnateSorceryOccurrence,
    }
    val active = activateInnateSorcery(state)
    val exhausted = activateInnateSorcery(state.with("pool", { usesRemaining: 0, maximumUses: 2 }))
    val alreadyActive = activateInnateSorcery(active)
    all {
      assert(not(active.turn.bonusActionAvailable)),
      assert(active.pool.usesRemaining == 1),
      assert(active.occurrence == InnateSorceryOneMinuteDuration),
      assert(exhausted.occurrence == NoInnateSorceryOccurrence),
      assert(exhausted.pool.usesRemaining == 0),
      assert(alreadyActive.pool.usesRemaining == 1),
    }
  }

  run test_innate_sorcery_point_cost_only_once_uses_are_gone = {
    val exhausted = {
      turn: initialTurnProcedureState,
      pool: { usesRemaining: 0, maximumUses: 2 },
      occurrence: NoInnateSorceryOccurrence,
    }
    val paid = activateInnateSorceryWithPointCost({ feature: exhausted, pointsRemaining: 3 }, 2)
    val short = activateInnateSorceryWithPointCost({ feature: exhausted, pointsRemaining: 1 }, 2)
    val withUse = activateInnateSorceryWithPointCost(
      { feature: exhausted.with("pool", { usesRemaining: 1, maximumUses: 2 }), pointsRemaining: 3 },
      2,
    )
    val alreadyActive = activateInnateSorceryWithPointCost(paid, 2)
    all {
      assert(not(paid.feature.turn.bonusActionAvailable)),
      assert(paid.feature.pool.usesRemaining == 0),
      assert(paid.feature.occurrence == InnateSorceryOneMinuteDuration),
      assert(paid.pointsRemaining == 1),
      assert(short.feature.occurrence == NoInnateSorceryOccurrence),
      assert(short.pointsRemaining == 1),
      assert(withUse.feature.occurrence == NoInnateSorceryOccurrence),
      assert(withUse.pointsRemaining == 3),
      assert(alreadyActive.pointsRemaining == 1),
    }
  }

  run test_adrenaline_rush_spends_bonus_action_dash_use_and_applies_temporary_hit_points = {
    val result = resolveBonusActionDashTemporaryHitPoints(
      initialTurnProcedureState,
      { usesRemaining: 2, maximumUses: 2 },
      {
        speedFeet: 30,
        proficiencyBonus: 3,
        existingTemporaryHitPoints: 1,
        chooseNewTemporaryHitPoints: true,
      }
    )
    all {
      assert(not(result.turn.bonusActionAvailable)),
      assert(result.turn.dashMovementBonusFeet == 30),
      assert(result.pool.usesRemaining == 1),
      assert(result.temporaryHitPoints == 3),
    }
  }

  run test_adrenaline_rush_can_keep_higher_existing_temporary_hit_points = {
    val result = resolveBonusActionDashTemporaryHitPoints(
      initialTurnProcedureState,
      { usesRemaining: 1, maximumUses: 2 },
      {
        speedFeet: 30,
        proficiencyBonus: 2,
        existingTemporaryHitPoints: 5,
        chooseNewTemporaryHitPoints: false,
      }
    )
    all {
      assert(result.turn.dashMovementBonusFeet == 30),
      assert(result.pool.usesRemaining == 0),
      assert(result.temporaryHitPoints == 5),
    }
  }

  run test_adrenaline_rush_gains_temporary_hit_points_when_none_are_held = {
    val result = resolveBonusActionDashTemporaryHitPoints(
      initialTurnProcedureState,
      { usesRemaining: 2, maximumUses: 2 },
      {
        speedFeet: 30,
        proficiencyBonus: 3,
        existingTemporaryHitPoints: 0,
        chooseNewTemporaryHitPoints: false,
      }
    )
    all {
      assert(result.pool.usesRemaining == 1),
      assert(result.temporaryHitPoints == 3),
    }
  }

  run test_adrenaline_rush_requires_available_bonus_action = {
    val turn = initialTurnProcedureState.with("bonusActionAvailable", false)
    val result = resolveBonusActionDashTemporaryHitPoints(
      turn,
      { usesRemaining: 2, maximumUses: 2 },
      {
        speedFeet: 30,
        proficiencyBonus: 3,
        existingTemporaryHitPoints: 1,
        chooseNewTemporaryHitPoints: true,
      }
    )
    all {
      assert(result.turn == turn),
      assert(result.pool.usesRemaining == 2),
      assert(result.temporaryHitPoints == 1),
    }
  }
}
