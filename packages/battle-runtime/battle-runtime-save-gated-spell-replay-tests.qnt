// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-condition-save

module battleRuntimeSaveGatedSpellReplayTests {
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeSaveGatedSpellReplay.* from "./battle-runtime-save-gated-spell-replay"
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"
  import battleRuntimeSacredFlameCast.* from "./battle-runtime-sacred-flame-cast"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import coverDefenseCore as Cover from "../shared-algebras/proofs/rule-core/cover-defense-core"

  run test_acid_splash_replay_asks_for_saving_throw_outcomes_then_damage_on_failure = {
    all {
      assert(acidSplashReplayHoles(true, false, false) == Set(SavingThrowOutcome)),
      assert(acidSplashReplayHoles(true, true, true) == Set(DamageRoll)),
      assert(acidSplashReplayHoles(true, true, false) == Set()),
      assert(acidSplashReplayHoles(false, false, false) == Set()),
    }
  }

  run test_single_target_save_damage_replay_asks_for_target_then_saving_throw_then_damage = {
    all {
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(InflictWoundsSaveGate), true, true, true, true) == Set(DamageRoll)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(MindSpikeSaveGate), true, false, false, false) == Set(TargetChoice)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(MindSpikeSaveGate), true, true, true, true) == Set(DamageRoll)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(BurningHandsSaveGate), true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(BurningHandsSaveGate), true, true, true, true) == Set(DamageRoll)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(FireballSaveGate), true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedDamageReplayHoles(saveGatedTargeting(FireballSaveGate), true, true, true, true) == Set(DamageRoll)),
      assert(saveGatedConditionReplayHoles(ColorSpraySaveGate, true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionReplayHoles(ColorSpraySaveGate, true, true, false, true) == Set()),
      assert(saveGatedConditionReplayHoles(ColorSpraySaveGate, true, false, false, true) == Set()),
      assert(saveGatedConditionReplayHoles(EntangleSaveGate, true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionReplayHoles(EntangleSaveGate, true, true, false, true) == Set()),
      assert(saveGatedConditionReplayHoles(CharmPersonSaveGate, true, false, false, false) == Set(SpellTargetList)),
      assert(saveGatedConditionReplayHoles(CharmPersonSaveGate, true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionReplayHoles(CharmPersonSaveGate, true, true, false, true) == Set()),
      assert(saveGatedConditionReplayHoles(BlindnessDeafnessSaveGate, true, false, false, false) == Set(SpellTargetList)),
      assert(saveGatedConditionReplayHoles(BlindnessDeafnessSaveGate, true, true, false, false) == Set(ConditionChoice)),
      assert(saveGatedConditionReplayHoles(BlindnessDeafnessSaveGate, true, true, true, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionReplayHoles(BlindnessDeafnessSaveGate, true, true, true, true) == Set()),
      assert(saveGatedConditionReplayHoles(HoldPersonSaveGate, true, false, false, false) == Set(SpellTargetList)),
      assert(saveGatedConditionReplayHoles(HoldPersonSaveGate, true, true, false, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionReplayHoles(HoldPersonSaveGate, true, true, false, true) == Set()),
      assert(saveGatedAttackRollAdvantageReplayHoles(FaerieFireSaveGate, true, false) == Set(SavingThrowOutcome)),
      assert(saveGatedAttackRollAdvantageReplayHoles(FaerieFireSaveGate, true, true) == Set()),
      assert(saveGatedConditionImmunityReplayHoles(true, false) == Set(SavingThrowOutcome)),
      assert(saveGatedConditionImmunityReplayHoles(true, true) == Set()),
    }
  }

  pure val sacredFlameReplayTarget: SacredFlameTarget = {
    distanceFeet: 60,
    visible: true,
    cover: Cover::NoCover,
  }

  pure val sacredFlameReplayCast: SacredFlameCast = {
    hasSpellAccess: true,
    canProvideVerbalAndSomaticComponents: true,
    target: SacredFlameTargetChosen(sacredFlameReplayTarget),
    characterLevel: 1,
    saveDc: 10,
    save: NoSacredFlameSaveRoll,
    damage: NoSacredFlameDamageRoll,
  }

  run test_sacred_flame_replay_reaches_damage_without_a_save_for_an_unconscious_target = {
    val cast = sacredFlameReplayCast
    val unconscious = { ...initialState, goblin: applyKnockOut(initialState.goblin) }
    val noTarget = { ...cast, target: NoSacredFlameTargetChosen }
    val damageFilled = { ...cast, damage: SacredFlameDamageRoll([1]) }
    val highSave = { ...cast, save: SacredFlameRolledSave({ naturalD20: 20, nonCoverModifier: 4 }) }
    all {
      assert(sacredFlameReplayHoles(unconscious, noTarget) == Set(TargetChoice)),
      assert(sacredFlameReplayHoles(unconscious, cast) == Set(DamageRoll)),
      assert(sacredFlameReplayHoles(unconscious, highSave) == Set(DamageRoll)),
      assert(sacredFlameReplayHoles(unconscious, damageFilled) == Set()),
    }
  }

  run test_sacred_flame_replay_observes_conscious_target_save_and_damage_admission = {
    val cast = sacredFlameReplayCast
    val succeeded = { ...cast, save: SacredFlameRolledSave({ naturalD20: 1, nonCoverModifier: 9 }) }
    val declined = { ...cast, save: SacredFlameVoluntaryFailure }
    val hit = { ...declined, damage: SacredFlameDamageRoll([6]) }
    val invalidFace = { ...cast, save: SacredFlameRolledSave({ naturalD20: 21, nonCoverModifier: 0 }) }
    all {
      assert(sacredFlameReplayHoles(initialState, cast) == Set(SavingThrowOutcome)),
      assert(sacredFlameReplayHoles(initialState, succeeded) == Set()),
      assert(sacredFlameReplayHoles(initialState, declined) == Set(DamageRoll)),
      assert(sacredFlameReplayHoles(initialState, hit) == Set()),
      assert(sacredFlameReplayHoles(initialState, invalidFace) == Set()),
    }
  }

  run test_sacred_flame_replay_rejects_unavailable_cast_or_ineligible_target = {
    val cast = sacredFlameReplayCast
    val blocked = {
      ...cast, target: SacredFlameTargetChosen({ ...sacredFlameReplayTarget, cover: Cover::TotalCover }),
    }
    val unseen = {
      ...cast, target: SacredFlameTargetChosen({ ...sacredFlameReplayTarget, visible: false }),
    }
    val far = {
      ...cast, target: SacredFlameTargetChosen({ ...sacredFlameReplayTarget, distanceFeet: 61 }),
    }
    val actionSpent = { ...initialState, actionAvailable: false }
    val accessAbsent = { ...cast, hasSpellAccess: false }
    val componentsAbsent = { ...cast, canProvideVerbalAndSomaticComponents: false }
    all {
      assert(sacredFlameReplayHoles(initialState, blocked) == Set()),
      assert(sacredFlameReplayHoles(initialState, unseen) == Set()),
      assert(sacredFlameReplayHoles(initialState, far) == Set()),
      assert(sacredFlameReplayHoles(actionSpent, cast) == Set()),
      assert(sacredFlameReplayHoles(initialState, accessAbsent) == Set()),
      assert(sacredFlameReplayHoles(initialState, componentsAbsent) == Set()),
    }
  }

  run test_sacred_flame_replay_rejects_fills_for_unrequested_steps = {
    val cast = sacredFlameReplayCast
    val noTarget = { ...cast, target: NoSacredFlameTargetChosen }
    val damage = SacredFlameDamageRoll([1])
    val unconscious = { ...initialState, goblin: applyKnockOut(initialState.goblin) }
    all {
      assert(sacredFlameReplayHoles(initialState, { ...noTarget, save: SacredFlameVoluntaryFailure }) == Set()),
      assert(sacredFlameReplayHoles(unconscious, { ...noTarget, damage: damage }) == Set()),
      assert(sacredFlameReplayHoles(initialState, { ...cast, damage: damage }) == Set()),
    }
  }

  run test_ice_knife_replay_asks_for_attack_damage_then_mandatory_burst = {
    all {
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, false, false, false, false, false, false) == Set(TargetChoice)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, true, false, false, false, false, false) == Set(AttackRoll)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, true, true, true, false, false, false) == Set(DamageRoll)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, true, true, false, false, false, false) == Set(SavingThrowOutcome)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, true, true, true, true, false, false) == Set(SavingThrowOutcome)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, true, true, true, false, false, true, true) == Set(SpellDamageRoll)),
      assert(attackBurstSaveDamageReplayHoles(IceKnifeAttackBurstSaveDamage, false, false, false, false, false, false, false) == Set()),
    }
  }

}
