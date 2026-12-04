// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-damage-save-or-attack

module battleRuntimeSaveGatedDamageResolutionTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeSaveGatedDamageResolution.* from "./battle-runtime-save-gated-damage-resolution"
  import battleRuntimeSacredFlameCast.* from "./battle-runtime-sacred-flame-cast"
  import battleRuntimeTimedEffects.* from "./battle-runtime-timed-effects"
  import damageComponentAdjustments as Damage from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import coverDefenseCore as Cover from "../shared-algebras/proofs/rule-core/cover-defense-core"

  pure val acidSplashFailedSave: AcidSplashTargetResolution = {
    savingThrowSucceeded: false,
    adjustments: Damage::noDamageAdjustmentFacts,
    concentrationSaveSucceeded: true,
  }
  pure val acidSplashSuccessfulSave: AcidSplashTargetResolution = {
    ...acidSplashFailedSave,
    savingThrowSucceeded: true,
  }

  run test_mind_spike_failed_save_starts_duration_bearing_concentration = {
    val spiked = resolveMindSpike(initialState, false, 8, true)
    all {
      assert(spiked.goblin.hp == initialState.goblin.hp - 8),
      assert(spiked.fighter.concentrating),
      assert(spiked.fighter.activeEffects.contains(MindSpikeConcentrationDuration({ durationTicks: mindSpikeDurationTicks }))),
      assert(spiked.goblin.activeEffects == initialState.goblin.activeEffects),
      assert(battleActorHasCommittedSpellSlotUse(spiked, Fighter)),
    }
  }

  run test_mind_spike_failed_save_concentration_expires_after_one_hour_duration = {
    val spiked = resolveMindSpike(initialState, false, 12, true)
    val expiring = {
      ...spiked,
      fighter: {
        ...spiked.fighter,
        activeEffects: Set(MindSpikeConcentrationDuration({ durationTicks: 1 })),
      },
    }
    val expired = tickRoundDurationSpellEffects(expiring)
    all {
      assert(not(expired.fighter.concentrating)),
      assert(expired.fighter.activeEffects == Set()),
    }
  }

  run test_mind_spike_successful_save_breaks_prior_concentration_without_starting_new_effect = {
    val concentrating = { ...initialState, fighter: { ...initialState.fighter, concentrating: true, activeEffects: Set(GuidanceAbilityCheckBonus({ skill: StealthSkill })) } }
    val spiked = resolveMindSpike(concentrating, true, 12, true)
    all {
      assert(spiked.goblin.hp == initialState.goblin.hp - 6),
      assert(not(spiked.fighter.concentrating)),
      assert(spiked.fighter.activeEffects == Set()),
      assert(battleActorHasCommittedSpellSlotUse(spiked, Fighter)),
    }
  }

  run test_mind_spike_self_target_breaks_prior_concentration_before_damage_lifecycle = {
    val concentrating = { ...initialState, fighter: { ...initialState.fighter, concentrating: true, activeEffects: Set(GuidanceAbilityCheckBonus({ skill: StealthSkill })) } }
    val spiked = resolveSelfMindSpike(concentrating, false, 4, false)
    all {
      assert(not(saveGatedSelfTargetDamageRequiresConcentrationSaveAfterCastBreak(concentrating, MindSpikeSaveGate, false, 4))),
      assert(spiked.fighter.hp == initialState.fighter.hp - 4),
      assert(spiked.fighter.concentrating),
      assert(spiked.fighter.activeEffects == Set(MindSpikeConcentrationDuration({ durationTicks: mindSpikeDurationTicks }))),
      assert(battleActorHasCommittedSpellSlotUse(spiked, Fighter)),
    }
  }

  run test_acid_splash_damage_applies_only_to_failed_saving_throw_targets = {
    val result = resolveAcidSplash(initialState, acidSplashSuccessfulSave, acidSplashFailedSave, 4)
    all {
      assert(result.actionAvailable == false),
      assert(result.fighter.hp == 12),
      assert(result.goblin.hp == 6),
    }
  }

  run test_acid_splash_shares_one_roll_after_automatic_failure_and_applies_typed_target_adjustments = {
    val sleepingTarget = {
      ...initialState,
      goblin: { ...initialState.goblin, unconscious: true },
    }
    val resistantCaster = {
      ...acidSplashFailedSave,
      adjustments: Damage::noDamageAdjustmentFacts.with("resistances", Set(Damage::AcidDamage)),
    }
    val vulnerableSleepingTarget = {
      ...acidSplashSuccessfulSave,
      adjustments: {
        ...Damage::noDamageAdjustmentFacts,
        vulnerabilities: Set(Damage::AcidDamage),
        immunities: Set(Damage::FireDamage),
      },
    }
    val result = resolveAcidSplash(sleepingTarget, resistantCaster, vulnerableSleepingTarget, 3)
    all {
      assert(result.fighter.hp == 11),
      assert(result.goblin.hp == 4),
      assert(not(result.actionAvailable)),
      assert(not(battleActorHasCommittedSpellSlotUse(result, Fighter))),
    }
  }

  run test_acid_splash_immunity_preserves_target_and_concentration = {
    val concentratingTarget = {
      ...initialState,
      goblin: { ...initialState.goblin, concentrating: true },
    }
    val immuneTarget = {
      ...acidSplashFailedSave,
      adjustments: Damage::noDamageAdjustmentFacts.with("immunities", Set(Damage::AcidDamage)),
      concentrationSaveSucceeded: false,
    }
    val result = resolveAcidSplash(concentratingTarget, acidSplashSuccessfulSave, immuneTarget, 3)
    all {
      assert(result.goblin == concentratingTarget.goblin),
      assert(not(result.actionAvailable)),
    }
  }

  run test_burning_hands_area_save_damage_halves_success_and_spends_slot = {
    val result = resolveBurningHands(initialState, false, true, 6, true, true)
    all {
      assert(result.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(result, Fighter)),
      assert(result.fighter.hp == 6),
      assert(result.goblin.hp == 7),
    }
  }

  run test_burning_hands_empty_area_spends_slot_without_damage = {
    val result = resolveBurningHandsEmptyArea(initialState)
    all {
      assert(result.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(result, Fighter)),
      assert(result.fighter.hp == 12),
      assert(result.goblin.hp == 10),
    }
  }

  run test_fireball_area_save_damage_halves_success_and_spends_slot = {
    val result = resolveFireball(initialState, false, true, 8, true, true)
    all {
      assert(result.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(result, Fighter)),
      assert(result.fighter.hp == 4),
      assert(result.goblin.hp == 6),
    }
  }

  run test_fireball_empty_area_spends_slot_without_damage = {
    val result = resolveFireballEmptyArea(initialState)
    all {
      assert(result.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(result, Fighter)),
      assert(result.fighter.hp == 12),
      assert(result.goblin.hp == 10),
    }
  }

  run test_ice_knife_critical_doubles_only_primary_piercing_attack_damage = {
    val noReaction = { ...initialState, goblin: { ...initialState.goblin, reactionAvailable: false } }
    val result = resolveIceKnife(noReaction, 20, 20, 5, false, false, false, 6, true, true)
    all {
      assert(result.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(result, Fighter)),
      assert(result.attackRollMadeThisTurn),
      assert(result.goblin.hp == 0),
      assert(result.fighter.hp == 12),
    }
  }

  run test_ice_knife_miss_still_resolves_primary_target_burst_save = {
    val failed = resolveIceKnife(initialState, 1, 1, 5, false, false, false, 6, true, true)
    val succeeded = resolveIceKnife(initialState, 1, 1, 5, true, false, false, 6, true, true)
    all {
      assert(failed.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(failed, Fighter)),
      assert(failed.goblin.hp == 4),
      assert(succeeded.actionAvailable == false),
      assert(battleActorHasCommittedSpellSlotUse(succeeded, Fighter)),
      assert(succeeded.goblin.hp == 10),
    }
  }

  run test_ice_knife_burst_can_include_caster_but_primary_target_is_always_included = {
    val result = resolveIceKnife(initialState, 1, 1, 5, false, true, false, 6, true, true)
    val casterSucceeded = resolveIceKnife(initialState, 1, 1, 5, false, true, true, 6, true, true)
    all {
      assert(result.goblin.hp == 4),
      assert(result.fighter.hp == 6),
      assert(casterSucceeded.goblin.hp == 4),
      assert(casterSucceeded.fighter.hp == 12),
    }
  }

  run test_ice_knife_combines_attack_and_burst_damage_for_concentration = {
    val concentratingGoblin = { ...initialState, goblin: { ...initialState.goblin, concentrating: true, reactionAvailable: false, activeEffects: Set(GuidanceAbilityCheckBonus({ skill: StealthSkill })) } }
    val result = resolveIceKnife(concentratingGoblin, 15, 10, 4, false, false, false, 6, false, true)
    all {
      assert(result.goblin.hp == 0),
      assert(not(result.goblin.concentrating)),
      assert(not(result.goblin.activeEffects.contains(GuidanceAbilityCheckBonus({ skill: StealthSkill })))),
    }
  }

  pure val sacredFlameTargetAtRange: SacredFlameTarget = {
    distanceFeet: 60,
    visible: true,
    cover: Cover::NoCover,
  }

  pure val sacredFlameFailedSaveCast: SacredFlameCast = {
    hasSpellAccess: true,
    canProvideVerbalAndSomaticComponents: true,
    target: SacredFlameTargetChosen(sacredFlameTargetAtRange),
    characterLevel: 1,
    saveDc: 10,
    save: SacredFlameRolledSave({ naturalD20: 9, nonCoverModifier: 0 }),
    damage: SacredFlameDamageRoll([7]),
  }

  pure val sacredFlameSuccessfulSaveCast: SacredFlameCast = {
    ...sacredFlameFailedSaveCast,
    save: SacredFlameRolledSave({ naturalD20: 1, nonCoverModifier: 9 }),
    damage: NoSacredFlameDamageRoll,
  }

  run test_sacred_flame_applies_radiant_damage_only_on_failed_saving_throw = {
    val failed = resolveSacredFlame(initialState, sacredFlameFailedSaveCast, true)
    val succeeded = resolveSacredFlame(initialState, sacredFlameSuccessfulSaveCast, true)
    val extraneousRoll = { ...sacredFlameSuccessfulSaveCast, damage: SacredFlameDamageRoll([7]) }
    all {
      assert(not(failed.actionAvailable)),
      assert(failed.goblin.hp == 3),
      assert(not(battleActorHasSpellSlotUse(failed, Fighter))),
      assert(not(succeeded.actionAvailable)),
      assert(succeeded.goblin.hp == 10),
      assert(not(battleActorHasSpellSlotUse(succeeded, Fighter))),
      assert(resolveSacredFlame(initialState, extraneousRoll, true) == initialState),
    }
  }

  run test_sacred_flame_requires_spell_access_and_components = {
    val noAccess = { ...sacredFlameFailedSaveCast, hasSpellAccess: false }
    val missingComponents = { ...sacredFlameFailedSaveCast, canProvideVerbalAndSomaticComponents: false }
    all {
      assert(resolveSacredFlame(initialState, noAccess, true) == initialState),
      assert(resolveSacredFlame(initialState, missingComponents, true) == initialState),
    }
  }

  run test_sacred_flame_requires_visible_target_within_range_and_clear_path = {
    val cast = sacredFlameFailedSaveCast
    val far = { ...cast, target: SacredFlameTargetChosen({ ...sacredFlameTargetAtRange, distanceFeet: 61 }) }
    val unseen = { ...cast, target: SacredFlameTargetChosen({ ...sacredFlameTargetAtRange, visible: false }) }
    val blocked = { ...cast, target: SacredFlameTargetChosen({ ...sacredFlameTargetAtRange, cover: Cover::TotalCover }) }
    all {
      assert(resolveSacredFlame(initialState, cast, true).goblin.hp == 3),
      assert(resolveSacredFlame(initialState, far, true) == initialState),
      assert(resolveSacredFlame(initialState, unseen, true) == initialState),
      assert(resolveSacredFlame(initialState, blocked, true) == initialState),
    }
  }

  run test_sacred_flame_uses_signed_save_total_without_cover_or_attack_roll_rules = {
    val negative = {
      ...sacredFlameFailedSaveCast,
      saveDc: 0,
      save: SacredFlameRolledSave({ naturalD20: 20, nonCoverModifier: -21 }),
    }
    val equal = {
      ...sacredFlameSuccessfulSaveCast,
      saveDc: 0,
      save: SacredFlameRolledSave({ naturalD20: 1, nonCoverModifier: -1 }),
    }
    val invalidLow = { ...negative, save: SacredFlameRolledSave({ naturalD20: 0, nonCoverModifier: -1 }) }
    val invalidHigh = { ...negative, save: SacredFlameRolledSave({ naturalD20: 21, nonCoverModifier: -22 }) }
    val missing = { ...negative, save: NoSacredFlameSaveRoll }
    all {
      assert(resolveSacredFlame(initialState, negative, true).goblin.hp == 3),
      assert(resolveSacredFlame(initialState, equal, true) == { ...initialState, actionAvailable: false }),
      assert(resolveSacredFlame(initialState, invalidLow, true) == initialState),
      assert(resolveSacredFlame(initialState, invalidHigh, true) == initialState),
      assert(resolveSacredFlame(initialState, missing, true) == initialState),
      Set(Cover::HalfCover, Cover::ThreeQuartersCover).forall(cover => {
        val cast = sacredFlameFailedSaveCast
        val covered = { ...cast, target: SacredFlameTargetChosen({ ...sacredFlameTargetAtRange, cover: cover }) }
        assert(resolveSacredFlame(initialState, covered, true).goblin.hp == 3)
      }),
    }
  }

  run test_sacred_flame_unconscious_target_automatically_fails_dexterity_save = {
    val unconscious = { ...initialState, goblin: applyKnockOut(initialState.goblin) }
    val cast = {
      ...sacredFlameSuccessfulSaveCast,
      save: SacredFlameRolledSave({ naturalD20: 20, nonCoverModifier: 10 }),
      damage: SacredFlameDamageRoll([1]),
    }
    val suppliedSuccess = resolveSacredFlame(unconscious, cast, true)
    val automaticFailure = { ...cast, save: NoSacredFlameSaveRoll }
    val actionSpent = { ...unconscious, actionAvailable: false }
    all {
      assert(suppliedSuccess.goblin.hp == 0),
      assert(not(suppliedSuccess.actionAvailable)),
      assert(not(battleActorHasSpellSlotUse(suppliedSuccess, Fighter))),
      assert(resolveSacredFlame(unconscious, automaticFailure, true) == suppliedSuccess),
      assert(resolveSacredFlame(actionSpent, cast, true) == actionSpent),
    }
  }

  run test_sacred_flame_voluntary_failure_rolls_exact_d8_faces_at_total_character_level = {
    val cast = { ...sacredFlameFailedSaveCast, save: SacredFlameVoluntaryFailure }
    val exactTiers = Set(
      { level: 4, faces: [1] },
      { level: 5, faces: [1, 1] },
      { level: 10, faces: [1, 1] },
      { level: 11, faces: [1, 1, 1] },
      { level: 16, faces: [1, 1, 1] },
      { level: 17, faces: [1, 1, 1, 1] },
    )
    all {
      exactTiers.forall(tier => {
        val atTier = { ...cast, characterLevel: tier.level }
        val resolved = resolveSacredFlame(initialState, { ...atTier, damage: SacredFlameDamageRoll(tier.faces) }, true)
        all {
          assert(resolved.goblin.hp == 10 - tier.faces.length()),
          assert(not(resolved.actionAvailable)),
          assert(resolveSacredFlame(initialState, { ...atTier, damage: SacredFlameDamageRoll(tier.faces.append(1)) }, true) == initialState),
        }
      }),
      assert(resolveSacredFlame(initialState, { ...cast, damage: SacredFlameDamageRoll([8]) }, true).goblin.hp == 2),
      assert(resolveSacredFlame(initialState, { ...cast, damage: SacredFlameDamageRoll([0]) }, true) == initialState),
      assert(resolveSacredFlame(initialState, { ...cast, damage: SacredFlameDamageRoll([9]) }, true) == initialState),
      assert(resolveSacredFlame(initialState, { ...cast, damage: SacredFlameDamageRoll([]) }, true) == initialState),
      assert(resolveSacredFlame(initialState, { ...cast, damage: NoSacredFlameDamageRoll }, true) == initialState),
    }
  }

  run test_inflict_wounds_spends_slot_and_halves_damage_on_successful_saving_throw = {
    val failed = resolveInflictWounds(initialState, false, 10, true)
    val succeeded = resolveInflictWounds(initialState, true, 10, true)
    val alreadySpent = commitActorSpellSlotUse(initialState, Fighter)
    all {
      assert(failed.actionAvailable == false),
      assert(failed.goblin.hp == 0),
      assert(battleActorHasCommittedSpellSlotUse(failed, Fighter)),
      assert(succeeded.actionAvailable == false),
      assert(succeeded.goblin.hp == 5),
      assert(battleActorHasCommittedSpellSlotUse(succeeded, Fighter)),
      assert(resolveInflictWounds(alreadySpent, false, 10, true) == alreadySpent),
    }
  }

  run test_acid_splash_damage_can_break_target_concentration = {
    val concentratingGoblin = { ...initialState, goblin: { ...initialState.goblin, concentrating: true, activeEffects: Set(GuidanceAbilityCheckBonus({ skill: StealthSkill })) } }
    val result = resolveAcidSplash(
      concentratingGoblin,
      acidSplashSuccessfulSave,
      { ...acidSplashFailedSave, concentrationSaveSucceeded: false },
      4,
    )
    all {
      assert(result.goblin.hp == 6),
      assert(not(result.goblin.concentrating)),
      assert(result.goblin.activeEffects == Set()),
    }
  }

}
