// -*- mode: Bluespec; -*-

module unitFeatureReactionReductionCoreExamples {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import actionTurnProcedures.* from "./action-turn-procedures"
  import unitFeatureReactionReductionCore.* from "./unit-feature-reaction-reduction-core"

  run test_cutting_words_spends_reaction_and_bardic_pool_for_damage_reduction = {
    val result = resolveCuttingWordsDamageReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      {
        trigger: { creatureSeen: true, creatureWithinSixtyFeet: true },
        damageRoll: 9,
        bardicDieRoll: 4,
      }
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.pool.usesRemaining == 2),
      assert(result.reducedAmount == 5),
    }
  }

  run test_cutting_words_roll_reduction_can_turn_success_into_failure = {
    val facts = {
      trigger: { creatureSeen: true, creatureWithinSixtyFeet: true },
      kind: CuttingWordsAttackRollReduction,
      originalTotal: 17,
      dc: 15,
      bardicDieRoll: 3,
    }
    val result = resolveCuttingWordsRollReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      facts
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.pool.usesRemaining == 2),
      assert(result.reducedAmount == 14),
      assert(cuttingWordsRollTotalAfterReduction(facts) == 14),
      assert(cuttingWordsTurnsSuccessIntoFailure(facts)),
    }
  }

  run test_cutting_words_preserves_signed_check_totals = {
    val facts = {
      trigger: { creatureSeen: true, creatureWithinSixtyFeet: true },
      kind: CuttingWordsAbilityCheckReduction,
      originalTotal: 5,
      dc: 5,
      bardicDieRoll: 6,
    }
    val pool = { usesRemaining: 1, maximumUses: 1 }
    val reduced = resolveCuttingWordsRollReaction(initialTurnProcedureState, pool, facts)
    val failed = resolveCuttingWordsRollReaction(initialTurnProcedureState, pool, facts.with("originalTotal", -2))
    all {
      assert(reduced.reducedAmount == -1),
      assert(failed.reducedAmount == -2),
      assert(failed.pool == pool),
    }
  }

  run test_cutting_words_ability_check_reduction_can_leave_success_intact = {
    val facts = {
      trigger: { creatureSeen: true, creatureWithinSixtyFeet: true },
      kind: CuttingWordsAbilityCheckReduction,
      originalTotal: 18,
      dc: 15,
      bardicDieRoll: 2,
    }
    val result = resolveCuttingWordsRollReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      facts
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.pool.usesRemaining == 2),
      assert(result.reducedAmount == 16),
      assert(not(cuttingWordsTurnsSuccessIntoFailure(facts))),
    }
  }

  run test_cutting_words_requires_seen_in_range_trigger_and_prior_success = {
    val unseenDamage = resolveCuttingWordsDamageReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      {
        trigger: { creatureSeen: false, creatureWithinSixtyFeet: true },
        damageRoll: 9,
        bardicDieRoll: 4,
      }
    )
    val outOfRangeDamage = resolveCuttingWordsDamageReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      {
        trigger: { creatureSeen: true, creatureWithinSixtyFeet: false },
        damageRoll: 9,
        bardicDieRoll: 4,
      }
    )
    val failedRoll = resolveCuttingWordsRollReaction(
      initialTurnProcedureState,
      { usesRemaining: 3, maximumUses: 3 },
      {
        trigger: { creatureSeen: true, creatureWithinSixtyFeet: true },
        kind: CuttingWordsAbilityCheckReduction,
        originalTotal: 12,
        dc: 15,
        bardicDieRoll: 4,
      }
    )
    all {
      assert(unseenDamage.turn.reactionAvailable),
      assert(unseenDamage.pool.usesRemaining == 3),
      assert(unseenDamage.reducedAmount == 9),
      assert(outOfRangeDamage.turn.reactionAvailable),
      assert(outOfRangeDamage.pool.usesRemaining == 3),
      assert(outOfRangeDamage.reducedAmount == 9),
      assert(failedRoll.turn.reactionAvailable),
      assert(failedRoll.pool.usesRemaining == 3),
      assert(failedRoll.reducedAmount == 12),
    }
  }

  run test_uncanny_dodge_spends_reaction_and_halves_visible_attack_damage = {
    val result = resolveUncannyDodgeReaction(
      initialTurnProcedureState,
      {
        attackerSeen: true,
        hitWithAttackRoll: true,
        incomingDamage: 9,
      }
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.reducedAmount == 4),
    }
  }

  pure val deflectFocus = { usesRemaining: 3, maximumUses: 3 }

  pure val meleeRedirect: DeflectAttacksRedirectFacts = {
    target: {
      targetSeen: true,
      attackWasMelee: true,
      targetWithinFiveFeet: true,
      targetWithinSixtyFeet: false,
      targetBehindTotalCover: true,
    },
    save: RedirectSaveFailed({
      typeDecision: NoRedirectTypeDecision,
      dice: RolledRedirectDice({ first: 5, second: 5 }),
    }),
    dexterityModifier: 0,
  }

  pure val levelThreeSlashingReduction =
    resolveDeflectAttacksReductionReaction(initialTurnProcedureState, {
      incomingDamage: 8,
      hitDamageTypes: Set(SlashingDamage),
      realizedDamageTypes: Set(SlashingDamage),
      deflectRoll: 5,
      dexterityModifier: 0,
      monkLevel: 3,
    })

  pure def deflectLevelThresholdHit(
    monkLevel: int,
    hitDamageTypes: Set[RuleDamageType],
    realizedDamageTypes: Set[RuleDamageType]
  ): DeflectAttacksReductionResult =
    resolveDeflectAttacksReductionReaction(initialTurnProcedureState, {
      incomingDamage: 16,
      hitDamageTypes: hitDamageTypes,
      realizedDamageTypes: realizedDamageTypes,
      deflectRoll: 1,
      dexterityModifier: 3,
      monkLevel: monkLevel,
    })

  run test_deflect_attacks_zero_damage_redirect_spends_focus_and_deals_failed_save_damage = {
    val reduction = levelThreeSlashingReduction
    val redirect = resolveDeflectAttacksZeroDamageRedirect(deflectFocus, reduction, meleeRedirect)
    all {
      assert(not(reduction.turn.reactionAvailable)),
      assert(reduction.reducedAmount == 0),
      assert(redirect == DeflectRedirectDamage({
        pool: { usesRemaining: 2, maximumUses: 3 },
        damageType: SlashingDamage,
        amount: 10,
      })),
    }
  }

  run test_deflect_attacks_ranged_redirect_requires_no_total_cover = {
    val target = {
      ...meleeRedirect.target,
      attackWasMelee: false,
      targetWithinFiveFeet: false,
      targetWithinSixtyFeet: true,
    }
    val blocked = resolveDeflectAttacksZeroDamageRedirect(
      deflectFocus, levelThreeSlashingReduction, { ...meleeRedirect, target: target }
    )
    assert(blocked == DeflectRedirectRejected)
  }

  run test_deflect_energy_widens_the_trigger_at_monk_level_thirteen = {
    val forceAtTwelve = deflectLevelThresholdHit(12, Set(ForceDamage), Set(ForceDamage))
    val forceAtThirteen = deflectLevelThresholdHit(13, Set(ForceDamage), Set(ForceDamage))
    val slashingAtTwelve = deflectLevelThresholdHit(12, Set(SlashingDamage), Set(SlashingDamage))
    val slashingAtThirteen = deflectLevelThresholdHit(13, Set(SlashingDamage), Set(SlashingDamage))
    val noType = deflectLevelThresholdHit(13, Set(), Set())
    all {
      assert(forceAtTwelve.turn == initialTurnProcedureState),
      assert(forceAtTwelve.reducedAmount == 16),
      assert(not(forceAtThirteen.turn.reactionAvailable)),
      assert(forceAtThirteen.reducedAmount == 0),
      assert(not(slashingAtTwelve.turn.reactionAvailable)),
      assert(slashingAtTwelve.reducedAmount == 0),
      assert(not(slashingAtThirteen.turn.reactionAvailable)),
      assert(slashingAtThirteen.reducedAmount == 0),
      assert(noType.turn == initialTurnProcedureState),
      assert(noType.reducedAmount == 16),
    }
  }

  run test_deflect_energy_redirects_force_and_respects_force_resistance = {
    val force = Set(ForceDamage)
    val reduction = deflectLevelThresholdHit(13, force, force)
    val facts = { ...meleeRedirect, dexterityModifier: 3 }
    val failed = resolveDeflectAttacksZeroDamageRedirect(deflectFocus, reduction, facts)
    val saved = resolveDeflectAttacksZeroDamageRedirect(
      deflectFocus, reduction, { ...facts, save: RedirectSaveSucceeded }
    )
    all {
      assert(match failed {
        | DeflectRedirectDamage(damage) => all {
          damage.amount == 13,
          damage.damageType == ForceDamage,
          damage.pool.usesRemaining == 2,
          damageAmountAfterTargetAdjustments(damage.amount, damage.damageType, {
            resistances: force,
            immunities: Set(),
            vulnerabilities: Set(),
          }) == 6,
        }
        | _ => false
      }),
      assert(saved == DeflectRedirectSaved({ usesRemaining: 2, maximumUses: 3 })),
    }
  }

  pure def deflectFailedSaveWithTableFacts(
    reduction: DeflectAttacksReductionResult,
    decision: DeflectRedirectTypeDecision,
    dice: DeflectRedirectDice
  ): DeflectAttacksRedirectResult =
    resolveDeflectAttacksZeroDamageRedirect(deflectFocus, reduction, {
      ...meleeRedirect, save: RedirectSaveFailed({ typeDecision: decision, dice: dice }),
    })

  run test_deflect_attacks_failed_mixed_save_uses_a_realized_type_chosen_by_the_table = {
    val mixed = Set(PiercingDamage, PoisonDamage)
    val reduction = deflectLevelThresholdHit(12, Set(PiercingDamage), mixed)
    val saved = resolveDeflectAttacksZeroDamageRedirect(
      deflectFocus, reduction, { ...meleeRedirect, save: RedirectSaveSucceeded }
    )
    val rolls = RolledRedirectDice({ first: 5, second: 5 })
    all {
      assert(not(reduction.turn.reactionAvailable)),
      assert(reduction.reducedAmount == 0),
      assert(reduction.acceptance == DeflectReductionAccepted({ realizedDamageTypes: mixed, martialArtsDieSize: 10 })),
      assert(saved == DeflectRedirectSaved({ usesRemaining: 2, maximumUses: 3 })),
      assert(deflectFailedSaveWithTableFacts(reduction, NoRedirectTypeDecision, AwaitingRedirectDice) == DeflectRedirectNeedsType(mixed)),
      assert(deflectFailedSaveWithTableFacts(reduction, NoRedirectTypeDecision, rolls) == DeflectRedirectRejected),
      assert(deflectFailedSaveWithTableFacts(reduction, ChosenRedirectType(ForceDamage), AwaitingRedirectDice) == DeflectRedirectRejected),
      assert(mixed.forall(t =>
        deflectFailedSaveWithTableFacts(reduction, ChosenRedirectType(t), AwaitingRedirectDice) ==
          DeflectRedirectNeedsDice({ damageType: t, dieSize: 10, pool: deflectFocus }))),
      assert(mixed.forall(t => deflectFailedSaveWithTableFacts(reduction, ChosenRedirectType(t), rolls) == DeflectRedirectDamage({
        pool: { usesRemaining: 2, maximumUses: 3 }, damageType: t, amount: 10,
      }))),
    }
  }

  run test_deflect_energy_redirect_uses_the_reacting_monks_damage_die = {
    val singleton = deflectLevelThresholdHit(13, Set(ForceDamage), Set(ForceDamage))
    val mixedTypes = Set(ForceDamage, ColdDamage)
    val mixed = deflectLevelThresholdHit(13, mixedTypes, mixedTypes)
    val chosen = ChosenRedirectType(ForceDamage)
    val request = { damageType: ForceDamage, dieSize: 10, pool: deflectFocus }
    val firstOutside = RolledRedirectDice({ first: 11, second: 10 })
    val secondOutside = RolledRedirectDice({ first: 10, second: 11 })
    val maximum = RolledRedirectDice({ first: 10, second: 10 })
    val settled = DeflectRedirectDamage({
      pool: { usesRemaining: 2, maximumUses: 3 }, damageType: ForceDamage, amount: 20,
    })
    all {
      assert(not(mixed.turn.reactionAvailable)),
      assert(deflectFailedSaveWithTableFacts(mixed, chosen, AwaitingRedirectDice) == DeflectRedirectNeedsDice(request)),
      assert(deflectFailedSaveWithTableFacts(mixed, chosen, firstOutside) == DeflectRedirectInvalidDice(request)),
      assert(deflectFailedSaveWithTableFacts(mixed, chosen, secondOutside) == DeflectRedirectInvalidDice(request)),
      assert(deflectFailedSaveWithTableFacts(singleton, NoRedirectTypeDecision, secondOutside) ==
        DeflectRedirectInvalidDice(request)),
      assert(deflectFailedSaveWithTableFacts(mixed, chosen, maximum) == settled),
      assert(deflectFailedSaveWithTableFacts(singleton, NoRedirectTypeDecision, maximum) == settled),
    }
  }

  run test_deflect_attacks_redirect_requires_realized_damage_type_evidence = {
    val reduction = deflectLevelThresholdHit(12, Set(PiercingDamage), Set())
    assert(resolveDeflectAttacksZeroDamageRedirect(deflectFocus, reduction, meleeRedirect) ==
      DeflectRedirectMissingDamageType)
  }

  run test_deflect_attacks_rejects_redirect_from_unaccepted_zero_reduction = {
    val reduction = resolveDeflectAttacksReductionReaction(initialTurnProcedureState, {
      incomingDamage: 0,
      hitDamageTypes: Set(SlashingDamage),
      realizedDamageTypes: Set(SlashingDamage),
      deflectRoll: 0,
      dexterityModifier: 0,
      monkLevel: 3,
    })
    all {
      assert(reduction.reducedAmount == 0),
      assert(reduction.turn == initialTurnProcedureState),
      assert(resolveDeflectAttacksZeroDamageRedirect(deflectFocus, reduction, meleeRedirect) == DeflectRedirectRejected),
    }
  }

  run test_slow_fall_spends_reaction_and_reduces_fall_damage_by_monk_level = {
    val result = resolveSlowFallReaction(
      initialTurnProcedureState,
      {
        incomingFallDamage: 28,
        monkLevel: 5,
      }
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.reducedFallDamage == 3),
      assert(not(result.fallingPronePrevented)),
    }
  }

  run test_slow_fall_caps_fall_damage_at_zero_and_prevents_falling_prone = {
    val result = resolveSlowFallReaction(
      initialTurnProcedureState,
      {
        incomingFallDamage: 18,
        monkLevel: 4,
      }
    )
    all {
      assert(not(result.turn.reactionAvailable)),
      assert(result.reducedFallDamage == 0),
      assert(result.fallingPronePrevented),
    }
  }
}
