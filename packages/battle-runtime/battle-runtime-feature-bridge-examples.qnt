// -*- mode: Bluespec; -*-

module battleRuntimeFeatureBridgeExamples {
  import battleRuntimeSavingThrowRollMode.* from "./battle-runtime-saving-throw-roll-mode"
  import actionTurnProcedures.* from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import reactionsContinuationsConcentration.* from "../shared-algebras/proofs/rule-core/reactions-continuations-concentration"
  import attackActionAdditionalAttacks.* from "../shared-algebras/proofs/rule-core/attack-action-additional-attacks"
  import unitFeaturePoolCostCore.* from "../shared-algebras/proofs/rule-core/unit-feature-pool-cost-core"
  import unitFeatureActionCountCore.* from "../shared-algebras/proofs/rule-core/unit-feature-action-count-core"
  import unitFeatureRageRecklessCore.* from "../shared-algebras/proofs/rule-core/unit-feature-rage-reckless-core"
  import unitFeatureAttackRiderCore.* from "../shared-algebras/proofs/rule-core/unit-feature-attack-rider-core"
  import unitFeatureSaveDamageCore.* from "../shared-algebras/proofs/rule-core/unit-feature-save-damage-core"
  import unitFeatureReactionReductionCore.* from "../shared-algebras/proofs/rule-core/unit-feature-reaction-reduction-core"
  import unitFeatureMartialArtsCore.* from "../shared-algebras/proofs/rule-core/unit-feature-martial-arts-core"
  import battleRuntimeFeatureBridge.* from "./battle-runtime-feature-bridge"

  run test_rage_runtime_projection_uses_feature_profile = {
    all {
      assert(battleRuntimeRageDamageBonus(1) == 2),
      assert(battleRuntimeRageDamageBonus(9) == 3),
      assert(battleRuntimeRageDamageBonus(16) == 4),
      assert(battleRuntimeChampionCriticalThreshold(false) == 20),
      assert(battleRuntimeChampionCriticalThreshold(true) == 19),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterAttackAction(true, OneAdditionalAttack)) == 1),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterAttackAction(true, TwoAdditionalAttacks)) == 2),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterAttackAction(true, ThreeAdditionalAttacks)) == 3),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterAttackAction(true, NoAdditionalAttacks)) == 0),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterExtraAttack(OneAdditionalAttack)) == 0),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterExtraAttack(TwoAdditionalAttacks)) == 1),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterExtraAttack(ThreeAdditionalAttacks)) == 2),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterEndTurn(OneAdditionalAttack)) == 0),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterEndTurn(TwoAdditionalAttacks)) == 0),
      assert(attackActionAdditionalAttackCount(battleRuntimeExtraAttackSlotsAfterEndTurn(ThreeAdditionalAttacks)) == 0),
      assert(battleRuntimeRagePreventsSpellcasting(true)),
      assert(not(battleRuntimeRagePreventsSpellcasting(false))),
      assert(battleRuntimeRageGrantsResistance(true, RageBludgeoningDamage)),
      assert(not(battleRuntimeRageGrantsResistance(true, RageOtherDamage))),
    }
  }

  run test_fighter_level_projects_into_paid_attack_action = {
    val initial = initialAttackActionAttackCountState
    val bands = Map(
      1 -> NoAdditionalAttacks,
      4 -> NoAdditionalAttacks,
      5 -> OneAdditionalAttack,
      10 -> OneAdditionalAttack,
      11 -> TwoAdditionalAttacks,
      19 -> TwoAdditionalAttacks,
      20 -> ThreeAdditionalAttacks
    )
    val first = battleRuntimeTakeFighterAttackAction(initial, 20, NoAdditionalAttacks)
    val second = resolveExtraAttackSlot(first.state)
    val third = resolveExtraAttackSlot(second.state)
    val fourth = resolveExtraAttackSlot(third.state)
    val overrun = resolveExtraAttackSlot(fourth.state)
    val unpaid = battleRuntimeTakeFighterAttackAction(fourth.state, 20, NoAdditionalAttacks)
    all {
      assert(bands.keys().forall(level => {
        val attack = battleRuntimeTakeFighterAttackAction(initial, level, NoAdditionalAttacks)
        attack.actionWasSpent and attack.attackWasResolved and
          not(attack.state.actionAvailable) and attack.state.attacksResolved == 1 and
          attack.state.additionalAttacksRemaining == bands.get(level)
      })),
      assert(not(second.actionWasSpent) and not(third.actionWasSpent) and not(fourth.actionWasSpent)),
      assert(second.attackWasResolved and third.attackWasResolved and fourth.attackWasResolved),
      assert(fourth.state.attacksResolved == 4),
      assert(not(overrun.attackWasResolved) and overrun.state == fourth.state),
      assert(not(unpaid.actionWasSpent) and not(unpaid.attackWasResolved) and unpaid.state == fourth.state),
    }
  }

  run test_fighter_attack_count_overlap_and_invalid_levels = {
    val initial = initialAttackActionAttackCountState
    all {
      assert(battleRuntimeTakeFighterAttackAction(initial, 4, OneAdditionalAttack).state.additionalAttacksRemaining == OneAdditionalAttack),
      assert(battleRuntimeTakeFighterAttackAction(initial, 5, OneAdditionalAttack).state.additionalAttacksRemaining == OneAdditionalAttack),
      assert(battleRuntimeTakeFighterAttackAction(initial, 11, OneAdditionalAttack).state.additionalAttacksRemaining == TwoAdditionalAttacks),
      assert(Set(0, 21).forall(level => {
        val rejected = battleRuntimeTakeFighterAttackAction(initial, level, TwoAdditionalAttacks)
        projectFighterAttackCount(level, TwoAdditionalAttacks) == InvalidFighterClassLevel and
          not(rejected.actionWasSpent) and not(rejected.attackWasResolved) and rejected.state == initial
      })),
    }
  }

  run test_fighter_selects_strongest_applicable_attack_count = {
    val initial = initialAttackActionAttackCountState
    // The other count is supplied after its eligibility has been determined.
    val fighterGrantOnly = battleRuntimeTakeFighterAttackAction(initial, 5, NoAdditionalAttacks)
    val strongerOtherGrant = battleRuntimeTakeFighterAttackAction(initial, 5, TwoAdditionalAttacks)
    all {
      assert(fighterGrantOnly.state.additionalAttacksRemaining == OneAdditionalAttack),
      assert(strongerOtherGrant.state.additionalAttacksRemaining == TwoAdditionalAttacks),
    }
  }

  run test_reckless_attack_runtime_projection_uses_feature_profile = {
    all {
      assert(battleRuntimeRecklessAttackActivates(false, false, true)),
      assert(not(battleRuntimeRecklessAttackActivates(true, false, true))),
      assert(not(battleRuntimeRecklessAttackActivates(false, true, true))),
      assert(battleRuntimeRecklessAttackGrantsIncomingAttackAdvantage(true)),
      assert(not(battleRuntimeRecklessAttackGrantsIncomingAttackAdvantage(false))),
    }
  }

  run test_tactical_master_runtime_projection_uses_mastery_replacement_profile = {
    all {
      assert(battleRuntimeTacticalMasterEligible(9, true)),
      assert(not(battleRuntimeTacticalMasterEligible(8, true))),
      assert(not(battleRuntimeTacticalMasterEligible(9, false))),
      assert(battleRuntimeTacticalMasterReplacementResult(
        RuntimeMasterySap,
        TacticalMasterReplacePush
      ) == RuntimeMasteryPush),
      assert(battleRuntimeTacticalMasterReplacementResult(
        RuntimeMasterySap,
        TacticalMasterReplaceSap
      ) == RuntimeMasterySap),
      assert(battleRuntimeTacticalMasterReplacementResult(
        RuntimeMasterySap,
        TacticalMasterReplaceSlow
      ) == RuntimeMasterySlow),
      assert(battleRuntimeTacticalMasterReplacementResult(
        RuntimeMasterySap,
        TacticalMasterDeclineReplacement
      ) == RuntimeMasterySap),
      assert(battleRuntimeWeaponMasteryPushDistanceValid(0)),
      assert(battleRuntimeWeaponMasteryPushDistanceValid(10)),
      assert(not(battleRuntimeWeaponMasteryPushDistanceValid(11))),
      assert(battleRuntimeWeaponMasteryPushTargetSizeEligible(TacticalMasterLarge)),
      assert(not(battleRuntimeWeaponMasteryPushTargetSizeEligible(TacticalMasterHuge))),
      assert(battleRuntimeWeaponMasterySlowDeltaFeet == -10),
      assert(battleRuntimeWeaponMasterySlowMaximumReductionFeet == 10),
    }
  }

  run test_frenzy_runtime_projection_uses_rage_and_reckless_profiles = {
    all {
      assert(battleRuntimeFrenzyDamageDice(true, true, true, true, false, 3) == 2),
      assert(battleRuntimeFrenzyDamageDice(true, true, true, true, false, 16) == 4),
      assert(battleRuntimeFrenzyDamageDice(false, true, true, true, false, 3) == 0),
      assert(battleRuntimeFrenzyDamageDice(true, false, true, true, false, 3) == 0),
      assert(battleRuntimeFrenzyDamageDice(true, true, true, false, false, 3) == 0),
      assert(battleRuntimeFrenzyDamageDice(true, true, true, true, true, 3) == 0),
    }
  }

  run test_passive_saving_throw_roll_mode_runtime_projection_uses_feature_profile = {
    all {
      assert(battleRuntimePassiveSavingThrowRollMode(
        DexterityNotIncapacitatedSavingThrowAdvantageProfile,
        DexteritySavingThrowFact,
        NoSavingThrowConditionFact,
        false
      ) == AdvantageSavingThrowMode),
      assert(battleRuntimePassiveSavingThrowRollMode(
        DexterityNotIncapacitatedSavingThrowAdvantageProfile,
        DexteritySavingThrowFact,
        NoSavingThrowConditionFact,
        true
      ) == NormalSavingThrowMode),
      assert(battleRuntimePassiveSavingThrowRollMode(
        DexterityNotIncapacitatedSavingThrowAdvantageProfile,
        ConstitutionSavingThrowFact,
        NoSavingThrowConditionFact,
        false
      ) == NormalSavingThrowMode),
      assert(battleRuntimePassiveSavingThrowRollMode(
        PoisonedConditionSavingThrowAdvantageProfile,
        ConstitutionSavingThrowFact,
        PoisonedSavingThrowConditionFact,
        false
      ) == AdvantageSavingThrowMode),
      assert(battleRuntimePassiveSavingThrowRollMode(
        PoisonedConditionSavingThrowAdvantageProfile,
        ConstitutionSavingThrowFact,
        NoSavingThrowConditionFact,
        false
      ) == NormalSavingThrowMode),
    }
  }

  run test_ability_filtered_saving_throw_projection_preserves_unsuppressed_scope = {
    val profile = SavingThrowAbilitiesAdvantageProfile({
      ability: IntelligenceSavingThrowFact,
      additionalAbilities: Set(WisdomSavingThrowFact, CharismaSavingThrowFact),
    })
    all {
      assert(Set(IntelligenceSavingThrowFact, WisdomSavingThrowFact, CharismaSavingThrowFact)
        .forall(ability => Set(true, false).forall(incapacitated =>
          battleRuntimePassiveSavingThrowRollMode(
            profile, ability, NoSavingThrowConditionFact, incapacitated
          ) == AdvantageSavingThrowMode
        ))),
      assert(Set(StrengthSavingThrowFact, DexteritySavingThrowFact, ConstitutionSavingThrowFact)
        .forall(ability => battleRuntimePassiveSavingThrowRollMode(
          profile, ability, NoSavingThrowConditionFact, false
        ) == NormalSavingThrowMode)),
    }
  }

  run test_passive_ability_check_roll_mode_runtime_projection_uses_feature_profile = {
    all {
      assert(battleRuntimePassiveAbilityCheckRollMode(
        GrappledConditionEndAbilityCheckAdvantageProfile,
        GrappledAbilityCheckConditionEndFact
      ) == AdvantageAbilityCheckMode),
      assert(battleRuntimePassiveAbilityCheckRollMode(
        GrappledConditionEndAbilityCheckAdvantageProfile,
        NoAbilityCheckConditionEndFact
      ) == NormalAbilityCheckMode),
    }
  }

  run test_innate_sorcery_runtime_projection_uses_feature_profile = {
    val active = battleRuntimeActivateInnateSorcery(true, 2, false)
    val exhausted = battleRuntimeActivateInnateSorcery(true, 0, false)
    val noBonusAction = battleRuntimeActivateInnateSorcery(false, 2, false)
    all {
      assert(active.occurrence == InnateSorceryOneMinuteDuration),
      assert(active.pool.usesRemaining == 1),
      assert(not(active.turn.bonusActionAvailable)),
      assert(exhausted.occurrence == NoInnateSorceryOccurrence),
      assert(noBonusAction.occurrence == NoInnateSorceryOccurrence),
    }
  }

  run test_reaction_modifier_runtime_projection_uses_feature_profile = {
    val reduction = resolveDeflectAttacksReductionReaction(initialTurnProcedureState, {
      incomingDamage: 8,
      hitDamageTypes: Set(SlashingDamage),
      realizedDamageTypes: Set(SlashingDamage),
      deflectRoll: 5,
      dexterityModifier: 0,
      monkLevel: 3,
    })
    val failed = RedirectSaveFailed({ typeDecision: NoRedirectTypeDecision, dice: RolledRedirectDice({ first: 5, second: 5 }) })
    val redirect = battleRuntimeDeflectAttacksRedirectProjection(reduction, 3, true, failed, 0)
    all {
      assert(battleRuntimeCuttingWordsRollTotal(12, 3) == 9),
      assert(battleRuntimeCuttingWordsAbilityCheckAdmitted(15, 14, 3, true, true, true, 1)),
      assert(battleRuntimeUncannyDodgeDamage(9) == 4),
      assert(battleRuntimeDeflectAttacksDamage(8, 2, 3, 3) == 0),
      assert(battleRuntimeDeflectAttacksRedirectTargetEligible(true, true, true, false, true)),
      assert(not(battleRuntimeDeflectAttacksRedirectTargetEligible(true, false, false, true, true))),
      assert(redirect == DeflectRedirectDamage({
        pool: { usesRemaining: 2, maximumUses: 3 },
        damageType: SlashingDamage,
        amount: 10,
      })),
    }
  }

  run test_martial_arts_runtime_projection_preserves_supplied_attack_choices = {
    val normalUnarmed: MartialArtsAttackProjectionFacts = {
      eligibility: { unarmored: true, wieldingShield: false, attackForm: MartialArtsUnarmedStrike },
      unarmedOrWieldingOnlyMonkWeapons: true,
      selection: { damage: KeepOrdinaryDamage, ability: RetainStrength },
      monkLevel: 1,
      strengthModifier: 1,
      dexterityModifier: 3,
      normalDamageDice: 0,
      normalDamageDieSize: 1,
      proficiencyBonus: 2,
    }
    val highLevelMonkWeapon = {
      ...normalUnarmed,
      eligibility: { ...normalUnarmed.eligibility, attackForm: MartialArtsMonkWeapon },
      selection: { damage: UseMartialArtsDie, ability: UseDexterousAttacks },
      monkLevel: 17,
      normalDamageDice: 1,
      normalDamageDieSize: 4,
      proficiencyBonus: 6,
    }
    all {
      assert(battleRuntimeMartialArtsAttackProjection(normalUnarmed) ==
        ResolvedMartialArtsAttackProjection({
          eligible: true, attackAbilityModifier: 1, damageAbilityModifier: 1,
          damageDice: 0, damageDieSize: 1, unarmedStrikeSaveDc: 11,
        })),
      assert(battleRuntimeMartialArtsAttackProjection({
        ...normalUnarmed, selection: { ...normalUnarmed.selection, damage: UseMartialArtsDie },
      }) == ResolvedMartialArtsAttackProjection({
        eligible: true, attackAbilityModifier: 1, damageAbilityModifier: 1,
        damageDice: 1, damageDieSize: 6, unarmedStrikeSaveDc: 11,
      })),
      assert(battleRuntimeMartialArtsAttackProjection({
        ...highLevelMonkWeapon, selection: { ...highLevelMonkWeapon.selection, damage: KeepOrdinaryDamage },
      }) == ResolvedMartialArtsAttackProjection({
        eligible: true, attackAbilityModifier: 3, damageAbilityModifier: 3,
        damageDice: 1, damageDieSize: 4, unarmedStrikeSaveDc: 17,
      })),
      assert(battleRuntimeMartialArtsAttackProjection(highLevelMonkWeapon) ==
        ResolvedMartialArtsAttackProjection({
          eligible: true, attackAbilityModifier: 3, damageAbilityModifier: 3,
          damageDice: 1, damageDieSize: 12, unarmedStrikeSaveDc: 17,
        })),
      assert(battleRuntimeMartialArtsAttackProjection({
        ...highLevelMonkWeapon, unarmedOrWieldingOnlyMonkWeapons: false,
      }) == RejectedMartialArtsAttackSelection),
      assert(battleRuntimeMartialArtsAttackProjection({
        ...highLevelMonkWeapon, eligibility: { ...highLevelMonkWeapon.eligibility, wieldingShield: true },
      }) == RejectedMartialArtsAttackSelection),
      assert(battleRuntimeMartialArtsBonusUnarmedStrikeAdmitted(true, true, false, MartialArtsUnarmedStrike)),
      assert(not(battleRuntimeMartialArtsBonusUnarmedStrikeAdmitted(false, true, false, MartialArtsUnarmedStrike))),
      assert(not(battleRuntimeMartialArtsBonusUnarmedStrikeAdmitted(true, true, true, MartialArtsUnarmedStrike))),
      assert(not(battleRuntimeMartialArtsBonusUnarmedStrikeAdmitted(true, true, false, MartialArtsOtherWeapon))),
    }
  }
}
