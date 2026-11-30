// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.attack-damage-reduction-zero-damage-redirect unit-feature.reaction-roll-or-damage-reduction
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS BATTLE.DAMAGE.ATTACK_BRANCHES

module unitFeatureReactionReductionCore {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import hitPointDamage.* from "./hit-point-damage"
  import actionTurnProcedures.* from "./action-turn-procedures"
  import unitFeatureMartialArtsCore as MartialArts from "./unit-feature-martial-arts-core"
  import unitFeaturePoolCostCore.* from "./unit-feature-pool-cost-core"

  // RAW anchors:
  // - classes.md: College of Lore Cutting Words.
  // - classes.md: Uncanny Dodge.
  // - classes.md: Monk's Focus, Deflect Attacks, and Deflect Energy.
  // - classes.md: Slow Fall.
  // - playing-the-game.md: Reactions and Damage Rolls.
  // - rules-glossary.md: Falling.
  // - rules-glossary.md: Reaction.
  // - UBIQUITOUS_LANGUAGE.md: Reaction, Offer, Decline, Damage, and Spend.

  type ReactionRollReductionKind =
    | CuttingWordsAttackRollReduction
    | CuttingWordsAbilityCheckReduction

  type CuttingWordsTriggerFacts = {
    creatureSeen: bool,
    creatureWithinSixtyFeet: bool,
  }

  type CuttingWordsRollFacts = {
    trigger: CuttingWordsTriggerFacts,
    kind: ReactionRollReductionKind,
    originalTotal: int,
    dc: int,
    bardicDieRoll: int,
  }

  type CuttingWordsDamageFacts = {
    trigger: CuttingWordsTriggerFacts,
    damageRoll: int,
    bardicDieRoll: int,
  }

  type UncannyDodgeFacts = {
    attackerSeen: bool,
    hitWithAttackRoll: bool,
    incomingDamage: int,
  }

  type DeflectAttacksReductionFacts = {
    incomingDamage: int,
    hitDamageTypes: Set[RuleDamageType],
    realizedDamageTypes: Set[RuleDamageType],
    deflectRoll: int,
    dexterityModifier: int,
    monkLevel: int,
  }

  type DeflectAttacksRedirectTargetFacts = {
    targetSeen: bool,
    attackWasMelee: bool,
    targetWithinFiveFeet: bool,
    targetWithinSixtyFeet: bool,
    targetBehindTotalCover: bool,
  }

  type DeflectRedirectTypeDecision =
    | NoRedirectTypeDecision
    | ChosenRedirectType(RuleDamageType)

  type DeflectRedirectDice =
    | AwaitingRedirectDice
    | RolledRedirectDice({ first: int, second: int })

  type DeflectRedirectSave =
    | RedirectSaveSucceeded
    | RedirectSaveFailed({ typeDecision: DeflectRedirectTypeDecision, dice: DeflectRedirectDice })

  type DeflectAttacksRedirectFacts = {
    target: DeflectAttacksRedirectTargetFacts,
    save: DeflectRedirectSave,
    dexterityModifier: int,
  }

  type SlowFallFacts = {
    incomingFallDamage: int,
    monkLevel: int,
  }

  type CuttingWordsReductionResult = {
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    reducedAmount: int,
  }

  type UncannyDodgeReductionResult = {
    turn: TurnProcedureState,
    reducedAmount: int,
  }

  type DeflectAttacksReductionAcceptance =
    | DeflectReductionRejected
    | DeflectReductionAccepted({ realizedDamageTypes: Set[RuleDamageType], martialArtsDieSize: int })

  type DeflectAttacksReductionResult = {
    turn: TurnProcedureState,
    acceptance: DeflectAttacksReductionAcceptance,
    reducedAmount: int,
  }

  type DeflectRedirectDiceRequest = {
    damageType: RuleDamageType,
    dieSize: int,
    pool: FeatureUsePool,
  }

  type DeflectAttacksRedirectResult =
    | DeflectRedirectRejected
    | DeflectRedirectMissingDamageType
    | DeflectRedirectNeedsType(Set[RuleDamageType])
    | DeflectRedirectNeedsDice(DeflectRedirectDiceRequest)
    | DeflectRedirectInvalidDice(DeflectRedirectDiceRequest)
    | DeflectRedirectSaved(FeatureUsePool)
    | DeflectRedirectDamage({ pool: FeatureUsePool, damageType: RuleDamageType, amount: int })

  type SlowFallReductionResult = {
    turn: TurnProcedureState,
    reducedFallDamage: int,
    fallingPronePrevented: bool,
  }

  pure def cuttingWordsRollTotalAfterReduction(facts: CuttingWordsRollFacts): int =
    nonnegative(facts.originalTotal - facts.bardicDieRoll)

  pure def cuttingWordsTurnsSuccessIntoFailure(facts: CuttingWordsRollFacts): bool = all {
    facts.originalTotal >= facts.dc,
    cuttingWordsRollTotalAfterReduction(facts) < facts.dc,
  }

  pure def cuttingWordsDamageAfterReduction(facts: CuttingWordsDamageFacts): int =
    nonnegative(facts.damageRoll - facts.bardicDieRoll)

  pure def cuttingWordsTriggerAvailable(trigger: CuttingWordsTriggerFacts): bool = all {
    trigger.creatureSeen,
    trigger.creatureWithinSixtyFeet,
  }

  pure def uncannyDodgeDamage(facts: UncannyDodgeFacts): int =
    if (facts.attackerSeen and facts.hitWithAttackRoll) nonnegative(facts.incomingDamage) / 2
    else nonnegative(facts.incomingDamage)

  pure def deflectAttacksDamageAfterReduction(
    incomingDamage: int,
    deflectRoll: int,
    dexterityModifier: int,
    monkLevel: int
  ): int =
    nonnegative(incomingDamage - (deflectRoll + dexterityModifier + monkLevel))

  pure def slowFallDamageReductionAmount(monkLevel: int): int =
    5 * monkLevel

  pure def slowFallDamageAfterReduction(facts: SlowFallFacts): int =
    nonnegative(facts.incomingFallDamage - slowFallDamageReductionAmount(facts.monkLevel))

  pure def slowFallPreventsFallingProne(reducedFallDamage: int): bool =
    reducedFallDamage == 0

  pure def deflectAttacksRedirectTargetEligible(facts: DeflectAttacksRedirectTargetFacts): bool =
    all {
      facts.targetSeen,
      if (facts.attackWasMelee)
        facts.targetWithinFiveFeet
      else
        all { facts.targetWithinSixtyFeet, not(facts.targetBehindTotalCover) },
    }

  pure val deflectAttacksPhysicalDamageTypes: Set[RuleDamageType] =
    Set(BludgeoningDamage, PiercingDamage, SlashingDamage)

  // Both type sets come from the selected Attack Roll hit.
  // Realized Damage Types describe that hit before this reduction.
  pure def resolveDeflectAttacksReductionReaction(
    turn: TurnProcedureState,
    facts: DeflectAttacksReductionFacts
  ): DeflectAttacksReductionResult = {
    val admitted = all {
      turn.reactionAvailable,
      if (facts.monkLevel >= 13) facts.hitDamageTypes.size() > 0
      else facts.hitDamageTypes.intersect(deflectAttacksPhysicalDamageTypes).size() > 0,
      facts.deflectRoll >= 1,
      facts.deflectRoll <= 10,
      facts.monkLevel >= 3,
    }
    {
      turn: if (admitted) spendReaction(turn) else turn,
      acceptance: if (admitted)
        DeflectReductionAccepted({
          realizedDamageTypes: facts.realizedDamageTypes,
          martialArtsDieSize: MartialArts::martialArtsDieSizeAtMonkLevel(facts.monkLevel),
        })
        else DeflectReductionRejected,
      reducedAmount:
        if (admitted)
          deflectAttacksDamageAfterReduction(
            facts.incomingDamage, facts.deflectRoll, facts.dexterityModifier, facts.monkLevel
          )
        else nonnegative(facts.incomingDamage),
    }
  }

  pure def resolveDeflectRedirectDice(
    pool: FeatureUsePool, damageType: RuleDamageType, dieSize: int,
    dice: DeflectRedirectDice, dexterityModifier: int
  ): DeflectAttacksRedirectResult = {
    val request: DeflectRedirectDiceRequest = { damageType: damageType, dieSize: dieSize, pool: pool }
    match dice {
      | AwaitingRedirectDice => DeflectRedirectNeedsDice(request)
      | RolledRedirectDice(rolls) =>
        if (Set(rolls.first, rolls.second).forall(face => face >= 1 and face <= dieSize))
          DeflectRedirectDamage({
            pool: spendFeatureUsePool(pool),
            damageType: damageType,
            amount: nonnegative(rolls.first + rolls.second + dexterityModifier),
          })
        else DeflectRedirectInvalidDice(request)
    }
  }

  // The caller elects the redirect. A78 gives the table the choice among
  // distinct types realized on the original hit after a failed save.
  pure def resolveDeflectAttacksZeroDamageRedirect(
    pool: FeatureUsePool,
    reduction: DeflectAttacksReductionResult,
    facts: DeflectAttacksRedirectFacts
  ): DeflectAttacksRedirectResult =
    match reduction.acceptance {
      | DeflectReductionRejected => DeflectRedirectRejected
      | DeflectReductionAccepted(accepted) => {
        val realizedDamageTypes = accepted.realizedDamageTypes
        val admitted = all {
          reduction.reducedAmount == 0,
          pool.usesRemaining > 0,
          deflectAttacksRedirectTargetEligible(facts.target),
        }
        if (not(admitted)) DeflectRedirectRejected
        else if (realizedDamageTypes.size() == 0) DeflectRedirectMissingDamageType
        else match facts.save {
          | RedirectSaveSucceeded => DeflectRedirectSaved(spendFeatureUsePool(pool))
          | RedirectSaveFailed(failed) =>
            match failed.typeDecision {
              | ChosenRedirectType(chosen) =>
                if (realizedDamageTypes.size() <= 1 or not(realizedDamageTypes.contains(chosen)))
                  DeflectRedirectRejected
                else resolveDeflectRedirectDice(
                  pool, chosen, accepted.martialArtsDieSize, failed.dice, facts.dexterityModifier
                )
              | NoRedirectTypeDecision =>
                if (realizedDamageTypes.size() > 1)
                  match failed.dice {
                    | AwaitingRedirectDice => DeflectRedirectNeedsType(realizedDamageTypes)
                    | RolledRedirectDice(_) => DeflectRedirectRejected
                  }
                else {
                  val missing: DeflectAttacksRedirectResult = DeflectRedirectMissingDamageType
                  realizedDamageTypes.fold(missing, (_, damageType) =>
                    resolveDeflectRedirectDice(
                      pool, damageType, accepted.martialArtsDieSize, failed.dice, facts.dexterityModifier
                    ))
                }
            }
        }
      }
    }

  pure def resolveSlowFallReaction(
    turn: TurnProcedureState,
    facts: SlowFallFacts
  ): SlowFallReductionResult = {
    val admitted = all {
      turn.reactionAvailable,
      facts.monkLevel >= 4,
    }
    val reducedFallDamage =
      if (admitted) slowFallDamageAfterReduction(facts)
      else nonnegative(facts.incomingFallDamage)
    {
      turn: if (admitted) spendReaction(turn) else turn,
      reducedFallDamage: reducedFallDamage,
      fallingPronePrevented: slowFallPreventsFallingProne(reducedFallDamage),
    }
  }

  pure def resolveCuttingWordsDamageReaction(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    facts: CuttingWordsDamageFacts
  ): CuttingWordsReductionResult = {
    val admitted = all {
      turn.reactionAvailable,
      pool.usesRemaining > 0,
      cuttingWordsTriggerAvailable(facts.trigger),
      facts.bardicDieRoll >= 1,
      facts.bardicDieRoll <= 12,
    }
    {
      turn: if (admitted) spendReaction(turn) else turn,
      pool: if (admitted) spendFeatureUsePool(pool) else pool,
      reducedAmount:
        if (admitted) cuttingWordsDamageAfterReduction(facts)
        else nonnegative(facts.damageRoll),
    }
  }

  pure def resolveCuttingWordsRollReaction(
    turn: TurnProcedureState,
    pool: FeatureUsePool,
    facts: CuttingWordsRollFacts
  ): CuttingWordsReductionResult = {
    val admitted = all {
      turn.reactionAvailable,
      pool.usesRemaining > 0,
      cuttingWordsTriggerAvailable(facts.trigger),
      facts.originalTotal >= facts.dc,
      facts.bardicDieRoll >= 1,
      facts.bardicDieRoll <= 12,
    }
    {
      turn: if (admitted) spendReaction(turn) else turn,
      pool: if (admitted) spendFeatureUsePool(pool) else pool,
      reducedAmount:
        if (admitted) cuttingWordsRollTotalAfterReduction(facts)
        else nonnegative(facts.originalTotal),
    }
  }

  pure def resolveUncannyDodgeReaction(
    turn: TurnProcedureState,
    facts: UncannyDodgeFacts
  ): UncannyDodgeReductionResult = {
    val admitted = all {
      turn.reactionAvailable,
      facts.attackerSeen,
      facts.hitWithAttackRoll,
    }
    {
      turn: if (admitted) spendReaction(turn) else turn,
      reducedAmount:
        if (admitted) uncannyDodgeDamage(facts)
        else nonnegative(facts.incomingDamage),
    }
  }
}
