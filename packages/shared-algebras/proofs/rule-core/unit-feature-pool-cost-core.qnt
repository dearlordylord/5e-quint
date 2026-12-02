// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.alternate-action-cost unit-feature.bonus-action-dash-temporary-hit-points unit-feature.bonus-action-healing-movement-rider unit-feature.innate-sorcery-activation unit-feature.self-bonus-action-healing
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeaturePoolCostCore {
  import hitPointDamage.* from "./hit-point-damage"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"
  import hitPointRecovery.* from "./hit-point-recovery"
  import actionTurnProcedures.* from "./action-turn-procedures"
  import heroicInspirationRerollCore.* from "./heroic-inspiration-reroll-core"

  // RAW anchors:
  // - classes.md: Second Wind and Tactical Shift. Tactical Mind is owned by
  //   d20-test-failed-test-added-dice-core.qnt.
  // - rules-glossary.md: Heroic Inspiration may reroll any die immediately
  //   after rolling it. The new result must be used.
  // - classes.md: Cunning Action.
  // - classes.md: Innate Sorcery activation.
  // - character-origins.md: Orc Adrenaline Rush.
  // - playing-the-game.md: Bonus Actions and Temporary Hit Points.
  // - rules-glossary.md: Dash, Disengage, Hide, and Ability Check.
  // - UBIQUITOUS_LANGUAGE.md: Bonus Action and Temporary Hit Points.

  type FeatureUsePool = {
    usesRemaining: int,
    maximumUses: int,
  }

  type InnateSorceryOccurrence =
    | NoInnateSorceryOccurrence
    | InnateSorceryOneMinuteDuration

  type InnateSorceryState = {
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    occurrence: InnateSorceryOccurrence,
  }

  type SecondWindFacts = {
    healingRoll: int,
    fighterLevel: int,
  }

  type SecondWindResult = {
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    recovery: HitPointRecoveryResult,
  }

  type SecondWindRerollChoice =
    | KeepSecondWindDie
    | RerollSecondWindDie(int)

  type SecondWindRerollResult = {
    valid: bool,
    effective: SecondWindFacts,
    inspirationAfter: HeroicInspiration,
  }

  type TacticalShiftMovementFacts = {
    featureAvailable: bool,
    chooseMove: bool,
    movementFillPresent: bool,
    speedFeet: int,
    movementCostFeet: int,
    travelDistanceFeet: int,
    provokesOpportunityAttacks: bool,
  }

  type SecondWindWithTacticalShiftResult = {
    admitted: bool,
    secondWind: SecondWindResult,
    tacticalShiftMovementCostFeet: int,
    tacticalShiftTravelDistanceFeet: int,
    ordinaryMovementSpentFeet: int,
    opportunityAttackWindow: bool,
  }

  type TacticalShiftEffectOrder = HealFirst | MoveFirst

  type TacticalShiftSpikeGrowthTraversal = {
    distanceFeet: int,
    damage: int,
  }

  type TacticalShiftSpikeGrowthResult = {
    admitted: bool,
    vitals: CreatureVitals,
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    tacticalShiftMovementCostFeet: int,
    tacticalShiftTravelDistanceFeet: int,
    ordinaryMovementSpentFeet: int,
    opportunityAttackWindow: bool,
  }

  type CunningActionChoice =
    | CunningDash
    | CunningDisengage
    | CunningHide

  type CunningActionFacts = {
    choice: CunningActionChoice,
    speedFeet: int,
    hideFacts: HideProcedureFacts,
  }

  type BonusActionDashTemporaryHitPointsFacts = {
    speedFeet: int,
    proficiencyBonus: int,
    existingTemporaryHitPoints: int,
    chooseNewTemporaryHitPoints: bool,
  }

  type BonusActionDashTemporaryHitPointsResult = {
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    temporaryHitPoints: int,
  }

  pure def legalFeatureUsePool(pool: FeatureUsePool): bool = all {
    pool.maximumUses >= 0,
    pool.maximumUses <= 6,
    pool.usesRemaining >= 0,
    pool.usesRemaining <= pool.maximumUses,
  }

  pure def spendFeatureUsePool(pool: FeatureUsePool): FeatureUsePool =
    if (pool.usesRemaining <= 0) pool
    else pool.with("usesRemaining", pool.usesRemaining - 1)

  // playing-the-game.md, "They Don't Stack": "If you have Temporary Hit Points
  // and receive more of them, you decide whether to keep the ones you have or to
  // gain the new ones." The choice exists only while some are held; with none
  // there is nothing to keep, so the creature gains the new ones whatever the
  // choice says.
  pure def resolveTemporaryHitPointsChoice(
    existingTemporaryHitPoints: int,
    newTemporaryHitPoints: int,
    chooseNewTemporaryHitPoints: bool
  ): int =
    if (existingTemporaryHitPoints <= 0 or chooseNewTemporaryHitPoints) newTemporaryHitPoints
    else existingTemporaryHitPoints

  pure def resolveBonusActionDashTemporaryHitPoints(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    facts: BonusActionDashTemporaryHitPointsFacts
  ): BonusActionDashTemporaryHitPointsResult = {
    val admitted = all {
      legalFeatureUsePool(pool),
      pool.usesRemaining > 0,
      canSpendBonusAction(turn),
      facts.speedFeet >= 0,
      facts.proficiencyBonus >= 2,
      facts.proficiencyBonus <= 6,
      facts.existingTemporaryHitPoints >= 0,
    }
    val dashed =
      if (admitted) resolveDash(turn, facts.speedFeet, BonusActionCost) else turn
    {
      turn: dashed,
      pool: if (admitted) spendFeatureUsePool(pool) else pool,
      temporaryHitPoints:
        if (admitted) resolveTemporaryHitPointsChoice(
          facts.existingTemporaryHitPoints,
          facts.proficiencyBonus,
          facts.chooseNewTemporaryHitPoints
        ) else facts.existingTemporaryHitPoints,
    }
  }

  pure def legalInnateSorceryState(state: InnateSorceryState): bool = all {
    legalFeatureUsePool(state.pool),
    state.occurrence.in(Set(NoInnateSorceryOccurrence, InnateSorceryOneMinuteDuration)),
    state.occurrence == NoInnateSorceryOccurrence or state.pool.usesRemaining < state.pool.maximumUses,
  }

  pure def activateInnateSorcery(state: InnateSorceryState): InnateSorceryState = {
    val admitted = all {
      legalInnateSorceryState(state),
      canSpendBonusAction(state.turn),
      state.pool.usesRemaining > 0,
      state.occurrence == NoInnateSorceryOccurrence,
    }
    {
      turn: if (admitted) spendActionCost(state.turn, BonusActionCost).turn else state.turn,
      pool: if (admitted) spendFeatureUsePool(state.pool) else state.pool,
      occurrence: if (admitted) InnateSorceryOneMinuteDuration else state.occurrence,
    }
  }

  pure def legalSecondWindFacts(facts: SecondWindFacts): bool = all {
    facts.healingRoll >= 1,
    facts.healingRoll <= 10,
    facts.fighterLevel >= 1,
    facts.fighterLevel <= 20,
  }

  pure def resolveSecondWindHeroicInspiration(
    playerCharacter: bool,
    original: SecondWindFacts,
    inspiration: HeroicInspiration,
    choice: SecondWindRerollChoice,
  ): SecondWindRerollResult =
    match choice {
      | KeepSecondWindDie => {
          valid: legalSecondWindFacts(original),
          effective: original,
          inspirationAfter: inspiration,
        }
      | RerollSecondWindDie(replacement) => {
          val replacementFacts = { ...original, healingRoll: replacement }
          val admitted = all {
            playerCharacter,
            inspiration == HeroicInspirationAvailable,
            legalSecondWindFacts(original),
            legalSecondWindFacts(replacementFacts),
          }
          {
            valid: admitted,
            effective: if (admitted) replacementFacts else original,
            inspirationAfter: if (admitted) NoHeroicInspiration else inspiration,
          }
        }
    }

  pure def resolveSecondWind(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    positiveHitPointUnconsciousRecovery: PositiveHitPointUnconsciousRecovery,
    facts: SecondWindFacts
  ): SecondWindResult = {
    val admitted = all {
      legalSecondWindFacts(facts),
      canSpendBonusAction(turn),
      pool.usesRemaining > 0,
    }
    val spentTurn = if (admitted) spendActionCost(turn, BonusActionCost).turn else turn
    val spentPool = if (admitted) spendFeatureUsePool(pool) else pool
    {
      turn: spentTurn,
      pool: spentPool,
      recovery:
        if (admitted) applyHitPointHealing(
          vitals,
          deathSavingThrows,
          positiveHitPointUnconsciousRecovery,
          facts.healingRoll + facts.fighterLevel
        ) else {
          vitals: vitals,
          deathSavingThrows: deathSavingThrows,
          positiveHitPointUnconsciousRecovery: positiveHitPointUnconsciousRecovery,
          hitPointsRegained: 0,
        },
    }
  }

  pure def legalTacticalShiftMovement(facts: TacticalShiftMovementFacts): bool =
    if (not(facts.featureAvailable)) {
      all {
        not(facts.chooseMove),
        not(facts.movementFillPresent),
        facts.movementCostFeet == 0,
        facts.travelDistanceFeet == 0,
        not(facts.provokesOpportunityAttacks),
      }
    } else if (facts.chooseMove) {
      all {
        facts.speedFeet >= 0,
        facts.movementFillPresent,
        facts.movementCostFeet > 0,
        facts.movementCostFeet <= facts.speedFeet / 2,
        facts.travelDistanceFeet > 0,
        facts.travelDistanceFeet <= facts.movementCostFeet,
        not(facts.provokesOpportunityAttacks),
      }
    } else {
      all {
        facts.movementCostFeet == 0,
        facts.travelDistanceFeet == 0,
        not(facts.movementFillPresent),
        not(facts.provokesOpportunityAttacks),
      }
    }

  pure def resolveSecondWindWithTacticalShift(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    positiveHitPointUnconsciousRecovery: PositiveHitPointUnconsciousRecovery,
    healing: SecondWindFacts,
    movement: TacticalShiftMovementFacts,
    ordinaryMovementSpentFeet: int,
  ): SecondWindWithTacticalShiftResult = {
    val requestAdmitted = legalTacticalShiftMovement(movement)
    val resolved =
      if (requestAdmitted) {
        resolveSecondWind(
          turn, pool, vitals, deathSavingThrows,
          positiveHitPointUnconsciousRecovery, healing
        )
      } else {
        {
          turn: turn,
          pool: pool,
          recovery: {
            vitals: vitals,
            deathSavingThrows: deathSavingThrows,
            positiveHitPointUnconsciousRecovery: positiveHitPointUnconsciousRecovery,
            hitPointsRegained: 0,
          },
        }
      }
    val activationSucceeded = all {
      requestAdmitted,
      legalSecondWindFacts(healing),
      canSpendBonusAction(turn),
      pool.usesRemaining > 0,
    }
    {
      admitted: activationSucceeded,
      secondWind: resolved,
      tacticalShiftMovementCostFeet:
        if (activationSucceeded and movement.chooseMove) movement.movementCostFeet else 0,
      tacticalShiftTravelDistanceFeet:
        if (activationSucceeded and movement.chooseMove) movement.travelDistanceFeet else 0,
      ordinaryMovementSpentFeet: ordinaryMovementSpentFeet,
      opportunityAttackWindow: false,
    }
  }

  // SRD 5.2.1 classes.md:4794-4800,4830-4832; spells.md:5145;
  // rules-glossary.md:1295-1297. The turn owner orders simultaneous healing
  // and the damage caused by movement through the hazardous area.
  pure def legalTacticalShiftSpikeGrowthTraversal(
    movement: TacticalShiftMovementFacts,
    traversal: TacticalShiftSpikeGrowthTraversal
  ): bool = {
    val fiveFootSegments = traversal.distanceFeet / 5
    if (movement.chooseMove) all {
      traversal.distanceFeet >= 0,
      traversal.distanceFeet <= movement.travelDistanceFeet,
      traversal.damage >= fiveFootSegments * 2,
      traversal.damage <= fiveFootSegments * 8,
    } else all {
      traversal.distanceFeet == 0,
      traversal.damage == 0,
    }
  }

  pure def resolveSecondWindWithTacticalShiftSpikeGrowth(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    vitals: CreatureVitals,
    deathSavingThrows: DeathSavingThrowLifecycle,
    positiveHitPointUnconsciousRecovery: PositiveHitPointUnconsciousRecovery,
    healing: SecondWindFacts,
    movement: TacticalShiftMovementFacts,
    ordinaryMovementSpentFeet: int,
    traversal: TacticalShiftSpikeGrowthTraversal,
    order: TacticalShiftEffectOrder
  ): TacticalShiftSpikeGrowthResult = {
    val traversalAdmitted = legalTacticalShiftSpikeGrowthTraversal(movement, traversal)
    val vitalsBeforeHealing =
      if (traversalAdmitted and order == MoveFirst) {
        applyResolvedDamageToPositiveHitPoints(vitals, traversal.damage).vitals
      } else vitals
    val resolved = resolveSecondWindWithTacticalShift(
      turn, pool, vitalsBeforeHealing, deathSavingThrows,
      positiveHitPointUnconsciousRecovery, healing, movement,
      ordinaryMovementSpentFeet
    )
    val vitalsAfterMovement =
      if (resolved.admitted and traversalAdmitted and order == HealFirst) {
        applyResolvedDamageToPositiveHitPoints(
          resolved.secondWind.recovery.vitals, traversal.damage
        ).vitals
      } else if (resolved.admitted and traversalAdmitted) {
        resolved.secondWind.recovery.vitals
      } else vitals
    {
      admitted: resolved.admitted and traversalAdmitted,
      vitals: vitalsAfterMovement,
      turn: if (traversalAdmitted) resolved.secondWind.turn else turn,
      pool: if (traversalAdmitted) resolved.secondWind.pool else pool,
      tacticalShiftMovementCostFeet:
        if (traversalAdmitted) resolved.tacticalShiftMovementCostFeet else 0,
      tacticalShiftTravelDistanceFeet:
        if (traversalAdmitted) resolved.tacticalShiftTravelDistanceFeet else 0,
      ordinaryMovementSpentFeet: resolved.ordinaryMovementSpentFeet,
      opportunityAttackWindow: resolved.opportunityAttackWindow,
    }
  }

  pure def resolveCunningAction(
    turn: TurnProcedureState,
    facts: CunningActionFacts
  ): TurnProcedureState =
    if (facts.choice == CunningDash) {
      resolveDash(turn, facts.speedFeet, BonusActionCost)
    } else if (facts.choice == CunningDisengage) {
      resolveDisengage(turn, BonusActionCost)
    } else {
      resolveHide(turn, facts.hideFacts, BonusActionCost)
    }
}
