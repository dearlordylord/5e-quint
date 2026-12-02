// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.RAY_OF_ENFEEBLEMENT_DAMAGE_PENALTY
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-ray-of-enfeeblement-damage-penalty

module battleRuntimeSaveGatedDamageResolution {
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"

  import battleRuntimeSpellAttackBurstBridge.* from "./battle-runtime-spell-attack-burst-bridge"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeArmorClass.* from "./battle-runtime-armor-class"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeDamageTypeAdjustment.* from "./battle-runtime-damage-type-adjustment"
  import battleRuntimeTurnOrder.* from "./battle-runtime-turn-order"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeReactionWindow.* from "./battle-runtime-reaction-window"
  import battleRuntimeConcentration.* from "./battle-runtime-concentration"

  import battleRuntimeFighterOngoingFeatures.* from "./battle-runtime-fighter-ongoing-features"
  import battleRuntimeFighterRageFacts.* from "./battle-runtime-fighter-rage-facts"
  import battleRuntimeAttackFacts.* from "./battle-runtime-attack-facts"
  import battleRuntimeHidden.* from "./battle-runtime-hidden"

  import battleRuntimeMirrorImage.* from "./battle-runtime-mirror-image"
  import battleRuntimeSaveGatedDamageTarget.* from "./battle-runtime-save-gated-damage-target"
  import damageComponentAdjustments as Damage from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import savingThrowModifierCollectorCore as Saves from "../shared-algebras/proofs/rule-core/saving-throw-modifier-collector-core"
  import coverDefenseCore as Cover from "../shared-algebras/proofs/rule-core/cover-defense-core"
  import unitFeatureD20TestNaturalOneRerollCore as D20 from "../shared-algebras/proofs/rule-core/unit-feature-d20-test-natural-one-reroll-core"

  pure def mindSpikeDurationTicks: int = 60 * 10
  pure def saveGatedDamageConcentrationDurationEffects(
    invocation: SaveGatedDamageInvocation,
  ): Set[ActiveEffect] =
    match invocation {
      | AcidSplashSaveGate => Set()
      | SacredFlameSaveGate => Set()
      | InflictWoundsSaveGate => Set()
      | BurningHandsSaveGate => Set()
      | FireballSaveGate => Set()
      | LightningBoltSaveGate => Set()
      | ViciousMockerySaveGate => Set()
      | DissonantWhispersSaveGate => Set()
      | HellishRebukeSaveGate => Set()
      | MindSpikeSaveGate => Set(MindSpikeConcentrationDuration({ durationTicks: mindSpikeDurationTicks }))
    }

  type AcidSplashTargetResolution = {
    savingThrowSucceeded: bool,
    adjustments: Damage::DamageAdjustmentFacts,
    concentrationSaveSucceeded: bool,
  }

  pure def acidSplashDamageTarget(
    target: Combatant,
    resolution: AcidSplashTargetResolution,
    damageRoll: int,
  ): Combatant = {
    val saveRequirement = Saves::savingThrowRequirement({
      ability: Saves::DexteritySave,
      dodgeBenefit: false,
      restrained: false,
      failsStrengthAndDexteritySaves: target.unconscious,
      succeedsAutomatically: false,
      otherAdvantageSources: 0,
      otherDisadvantageSources: 0,
      bonuses: [],
    })
    val savingThrowSucceeded =
      saveRequirement != Saves::AutomaticallyFailedSave and resolution.savingThrowSucceeded
    saveGatedTargetAfterDamageAmount(
      AcidSplashSaveGate,
      target,
      saveGatedDamageAmount(AcidSplashSaveGate, damageRoll, savingThrowSucceeded),
      resolution.adjustments,
      resolution.concentrationSaveSucceeded,
      Fighter,
    )
  }

  pure def dexHalfSaveDamageAfterReplacement(
    damageRoll: int,
    saveSucceeded: bool,
    replacementApplies: bool,
  ): int =
    if (replacementApplies and saveSucceeded) 0
    else if (replacementApplies or saveSucceeded) damageRoll / 2
    else damageRoll
  pure def resolveAcidSplash(
    state: BattleState,
    fighterTarget: AcidSplashTargetResolution,
    goblinTarget: AcidSplashTargetResolution,
    damageRoll: int,
  ): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state))
      state
    else
      {
        ...state,
        fighter: acidSplashDamageTarget(state.fighter, fighterTarget, damageRoll),
        goblin: acidSplashDamageTarget(state.goblin, goblinTarget, damageRoll),
        actionAvailable: false,
      }
  pure def resolveBurningHands(
    state: BattleState,
    fighterSavingThrowSucceeded: bool,
    goblinSavingThrowSucceeded: bool,
    damageRoll: int,
    fighterConcentrationSaveSucceeded: bool,
    goblinConcentrationSaveSucceeded: bool,
  ): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)))
      state
    else
      commitActorSpellSlotUse({
        ...state,
        fighter: saveGatedDamageTarget(BurningHandsSaveGate, state.fighter, fighterSavingThrowSucceeded, damageRoll, fighterConcentrationSaveSucceeded, Fighter),
        goblin: saveGatedDamageTarget(BurningHandsSaveGate, state.goblin, goblinSavingThrowSucceeded, damageRoll, goblinConcentrationSaveSucceeded, Fighter),
        actionAvailable: false,
      }, Fighter)
  pure def resolveBurningHandsEmptyArea(state: BattleState): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)))
      state
    else
      commitActorSpellSlotUse({
        ...state,
        actionAvailable: false,
      }, Fighter)
  pure def resolveFireball(
    state: BattleState,
    fighterSavingThrowSucceeded: bool,
    goblinSavingThrowSucceeded: bool,
    damageRoll: int,
    fighterConcentrationSaveSucceeded: bool,
    goblinConcentrationSaveSucceeded: bool,
  ): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)))
      state
    else
      commitActorSpellSlotUse({
        ...state,
        fighter: saveGatedDamageTarget(FireballSaveGate, state.fighter, fighterSavingThrowSucceeded, damageRoll, fighterConcentrationSaveSucceeded, Fighter),
        goblin: saveGatedDamageTarget(FireballSaveGate, state.goblin, goblinSavingThrowSucceeded, damageRoll, goblinConcentrationSaveSucceeded, Fighter),
        actionAvailable: false,
      }, Fighter)
  pure def resolveFireballEmptyArea(state: BattleState): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)))
      state
    else
      commitActorSpellSlotUse({
        ...state,
        actionAvailable: false,
      }, Fighter)
  pure def saveGatedDamageStateAfterCastConcentrationBreak(
    state: BattleState,
    invocation: SaveGatedDamageInvocation,
  ): BattleState =
    if (saveGatedDamageRequiresConcentration(invocation))
      breakConcentrationSpellEffects(state, Fighter)
    else
      state
  pure def saveGatedDamageStateAfterFailedSaveConcentrationStart(
    state: BattleState,
    invocation: SaveGatedDamageInvocation,
    savingThrowSucceeded: bool,
  ): BattleState =
    if (saveGatedDamageRequiresConcentration(invocation) and not(savingThrowSucceeded))
      {
        ...state,
        fighter: {
          ...state.fighter,
          concentrating: true,
          activeEffects: state.fighter.activeEffects.union(
            saveGatedDamageConcentrationDurationEffects(invocation)
          ),
        },
      }
    else
      state
  pure def resolveSingleTargetSaveGatedDamage(
    state: BattleState,
    invocation: SaveGatedDamageInvocation,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    if (
      not(state.actionAvailable) or
      currentActor(state) != Fighter or
      state.fighter.unconscious or
      state.fighter.incapacitated or
      fighterHasRage(state) or
      saveGatedTargeting(invocation) != SingleSaveTarget or
      (saveGatedDamageSpendsLevelOneSlot(invocation) and not(canExpendSpellSlotThisTurn(state)))
    )
      state
    else {
      val afterConcentrationBreak = saveGatedDamageStateAfterCastConcentrationBreak(state, invocation)
      val damaged = saveGatedDamageTarget(invocation, afterConcentrationBreak.goblin, savingThrowSucceeded, damageRoll, concentrationSaveSucceeded, Fighter)
      val resolved = {
        ...afterConcentrationBreak,
        goblin: damaged,
        actionAvailable: false,
      }
      val afterConcentrationStart = saveGatedDamageStateAfterFailedSaveConcentrationStart(resolved, invocation, savingThrowSucceeded)
      if (saveGatedDamageSpendsLevelOneSlot(invocation))
        commitActorSpellSlotUse(afterConcentrationStart, Fighter)
      else
        afterConcentrationStart
    }
  pure def resolveSelfTargetSaveGatedDamage(
    state: BattleState,
    invocation: SaveGatedDamageInvocation,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    if (
      not(state.actionAvailable) or
      currentActor(state) != Fighter or
      state.fighter.unconscious or
      state.fighter.incapacitated or
      fighterHasRage(state) or
      saveGatedTargeting(invocation) != SingleSaveTarget or
      (saveGatedDamageSpendsLevelOneSlot(invocation) and not(canExpendSpellSlotThisTurn(state)))
    )
      state
    else {
      val afterConcentrationBreak = saveGatedDamageStateAfterCastConcentrationBreak(state, invocation)
      val damaged = saveGatedDamageTarget(invocation, afterConcentrationBreak.fighter, savingThrowSucceeded, damageRoll, concentrationSaveSucceeded, Fighter)
      val resolved = {
        ...afterConcentrationBreak,
        fighter: damaged,
        actionAvailable: false,
      }
      val afterConcentrationStart = saveGatedDamageStateAfterFailedSaveConcentrationStart(resolved, invocation, savingThrowSucceeded)
      if (saveGatedDamageSpendsLevelOneSlot(invocation))
        commitActorSpellSlotUse(afterConcentrationStart, Fighter)
      else
        afterConcentrationStart
    }
  type SacredFlameSaveChoice =
    | NoSacredFlameSaveRoll
    | SacredFlameVoluntaryFailure
    | SacredFlameRolledSave({ naturalD20: int, nonCoverModifier: int })

  type SacredFlameDamageEvidence =
    | NoSacredFlameDamageRoll
    | SacredFlameDamageRoll(List[int])

  type SacredFlameCast = {
    hasSpellAccess: bool,
    canProvideVerbalAndSomaticComponents: bool,
    target: { distanceFeet: int, visible: bool, cover: Cover::CoverDegree },
    characterLevel: int,
    saveDc: int,
    save: SacredFlameSaveChoice,
    damage: SacredFlameDamageEvidence,
  }

  type SacredFlameSaveOutcome =
    | SacredFlameSaveUnresolved
    | SacredFlameSaveFailed
    | SacredFlameSaveSucceeded

  pure def sacredFlameSaveOutcome(
    target: Combatant,
    cover: Cover::CoverDegree,
    saveDc: int,
    save: SacredFlameSaveChoice,
  ): SacredFlameSaveOutcome = {
    // SRD spells.md:4696 and rules-glossary.md:1513 fix the saving throw
    // ability, cover exception, and automatic failure while Unconscious.
    val requirement = Saves::savingThrowRequirement({
      ability: Saves::DexteritySave,
      dodgeBenefit: false,
      restrained: false,
      failsStrengthAndDexteritySaves: combatantVitals(target).unconscious,
      succeedsAutomatically: false,
      otherAdvantageSources: 0,
      otherDisadvantageSources: 0,
      bonuses: [Cover::coverSavingThrowBonus(Cover::DexteritySave, true, cover)],
    })
    match requirement {
      | AutomaticallyFailedSave => SacredFlameSaveFailed
      | AutomaticallySucceededSave => SacredFlameSaveSucceeded
      | RolledSave(roll) =>
          match save {
            | NoSacredFlameSaveRoll => SacredFlameSaveUnresolved
            | SacredFlameVoluntaryFailure => SacredFlameSaveFailed
            | SacredFlameRolledSave(choice) =>
                if (not(D20::legalD20(choice.naturalD20))) SacredFlameSaveUnresolved
                else if (choice.naturalD20 + choice.nonCoverModifier + roll.bonus >= saveDc) SacredFlameSaveSucceeded
                else SacredFlameSaveFailed
          }
    }
  }

  // SRD spells.md:4698 and character-creation.md:935 scale by total character level.
  pure def sacredFlameDamageDice(characterLevel: int): int =
    if (characterLevel >= 17) 4
    else if (characterLevel >= 11) 3
    else if (characterLevel >= 5) 2
    else 1

  pure def resolveSacredFlame(
    state: BattleState,
    cast: SacredFlameCast,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    // This slice resolves the Fighter's cast at the Goblin. The caller supplies
    // Spell Access, V/S availability (spells.md:191–203,4694), and table geometry.
    if (not(all {
      cast.hasSpellAccess,
      cast.canProvideVerbalAndSomaticComponents,
      cast.target.visible,
      cast.target.distanceFeet >= 0,
      cast.target.distanceFeet <= 60,
      Cover::coverAllowsDirectTargeting(cast.target.cover),
      cast.characterLevel >= 1,
    })) state
    else
      match sacredFlameSaveOutcome(state.goblin, cast.target.cover, cast.saveDc, cast.save) {
        | SacredFlameSaveUnresolved => state
        | SacredFlameSaveSucceeded =>
            if (cast.damage == NoSacredFlameDamageRoll)
              resolveSingleTargetSaveGatedDamage(state, SacredFlameSaveGate, true, 0, concentrationSaveSucceeded)
            else state
        | SacredFlameSaveFailed =>
            match cast.damage {
              | NoSacredFlameDamageRoll => state
              | SacredFlameDamageRoll(faces) =>
                  if (faces.length() == sacredFlameDamageDice(cast.characterLevel) and faces.foldl(true, (legal, face) => legal and face >= 1 and face <= 8))
                    resolveSingleTargetSaveGatedDamage(state, SacredFlameSaveGate, false, faces.foldl(0, (sum, face) => sum + face), concentrationSaveSucceeded)
                  else state
            }
      }
  pure def resolveInflictWounds(
    state: BattleState,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    resolveSingleTargetSaveGatedDamage(state, InflictWoundsSaveGate, savingThrowSucceeded, damageRoll, concentrationSaveSucceeded)
  pure def resolveMindSpike(
    state: BattleState,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    resolveSingleTargetSaveGatedDamage(state, MindSpikeSaveGate, savingThrowSucceeded, damageRoll, concentrationSaveSucceeded)
  pure def applyIceKnifeDamageWithSingleConcentrationCheck(
    target: Combatant,
    attackDamage: int,
    burstDamage: int,
    concentrationSaveSucceeded: bool,
  ): Combatant = {
    val totalDamage = attackDamage + burstDamage
    val afterAttack = applyDamageFromSource(target, attackDamage, 1, true, OrdinaryDamage, Fighter)
    val afterBurst = applyDamageFromSource(afterAttack, burstDamage, 1, true, OrdinaryDamage, Fighter)
    if (target.concentrating and totalDamage > 0 and not(concentrationSaveSucceeded))
      breakConcentration(afterBurst)
    else
      afterBurst
  }
  pure def iceKnifeBurstTarget(
    target: Combatant,
    savingThrowSucceeded: bool,
    burstDamageRoll: int,
    concentrationSaveSucceeded: bool,
  ): Combatant = {
    val burstDamage = adjustedAttackBurstSaveDamage(
      battleRuntimeAttackBurstSaveDamageBurstAmount(
        battleRuntimeAttackBurstSaveDamageProfileForInvocation(IceKnifeAttackBurstSaveDamage),
        burstDamageRoll,
        savingThrowSucceeded,
      ),
      attackBurstSaveDamageBurstType(IceKnifeAttackBurstSaveDamage),
    )
    applyIceKnifeDamageWithSingleConcentrationCheck(target, 0, burstDamage, concentrationSaveSucceeded)
  }
  pure def resolveIceKnife(
    state: BattleState,
    attackTotal: int,
    naturalD20: int,
    attackDamageRoll: int,
    goblinSavingThrowSucceeded: bool,
    fighterIncludedInBurst: bool,
    fighterSavingThrowSucceeded: bool,
    burstDamageRoll: int,
    goblinConcentrationSaveSucceeded: bool,
    fighterConcentrationSaveSucceeded: bool,
  ): BattleState =
    resolveIceKnifeWithMirrorImageDuplicateRoll(
      state,
      attackTotal,
      naturalD20,
      attackDamageRoll,
      goblinSavingThrowSucceeded,
      fighterIncludedInBurst,
      fighterSavingThrowSucceeded,
      burstDamageRoll,
      goblinConcentrationSaveSucceeded,
      fighterConcentrationSaveSucceeded,
      0,
      false,
    )

  type IceKnifeShieldOfferBoundary = | IceKnifeShieldOfferPending | IceKnifeShieldOfferConsidered

  pure def resolveIceKnifeWithMirrorImageDuplicateRoll(state: BattleState, attackTotal: int, naturalD20: int, attackDamageRoll: int, goblinSavingThrowSucceeded: bool, fighterIncludedInBurst: bool, fighterSavingThrowSucceeded: bool, burstDamageRoll: int, goblinConcentrationSaveSucceeded: bool, fighterConcentrationSaveSucceeded: bool, mirrorImageDuplicateHighestRoll: int, attackerPerceivesTargetWithBlindsightOrTruesight: bool): BattleState = resolveIceKnifeWithMirrorImageDuplicateRollAtShieldOfferBoundary(state, attackTotal, naturalD20, attackDamageRoll, goblinSavingThrowSucceeded, fighterIncludedInBurst, fighterSavingThrowSucceeded, burstDamageRoll, goblinConcentrationSaveSucceeded, fighterConcentrationSaveSucceeded, mirrorImageDuplicateHighestRoll, attackerPerceivesTargetWithBlindsightOrTruesight, IceKnifeShieldOfferPending)

  pure def resolveIceKnifeWithMirrorImageDuplicateRollAtShieldOfferBoundary(state: BattleState, attackTotal: int, naturalD20: int, attackDamageRoll: int, goblinSavingThrowSucceeded: bool, fighterIncludedInBurst: bool, fighterSavingThrowSucceeded: bool, burstDamageRoll: int, goblinConcentrationSaveSucceeded: bool, fighterConcentrationSaveSucceeded: bool, mirrorImageDuplicateHighestRoll: int, attackerPerceivesTargetWithBlindsightOrTruesight: bool, shieldOfferBoundary: IceKnifeShieldOfferBoundary): BattleState =
    if (not(state.actionAvailable) or currentActor(state) != Fighter or state.fighter.unconscious or state.fighter.incapacitated or fighterHasRage(state) or not(canExpendSpellSlotThisTurn(state)))
      state
    else {
      val rolled = recordFighterAttackRoll(revealFighterHidden(state))
      val hit = attackHits(attackTotal, naturalD20, combatantArmorClass(state.goblin), 20)
      val mirrorImageRedirects = hit and mirrorImageRedirectsAttackRollHit(
        rolled.fighter.activeEffects,
        rolled.goblin.activeEffects,
        attackerPerceivesTargetWithBlindsightOrTruesight,
        mirrorImageDuplicateHighestRoll,
      )
      if (
        hit and
        not(mirrorImageRedirects) and
        shieldOfferBoundary == IceKnifeShieldOfferPending and
        not(state.goblin.activeEffects.contains(ShieldArmorClassBonus)) and
        shieldReactionWindowCanOpen(state, ShieldResumesIceKnife)
      ) {
        openShieldReactionWindow(rolled, ShieldResumesIceKnife)
      } else {
        val attackResolvedGoblin =
          if (mirrorImageRedirects)
            combatantAfterMirrorImageAttackRollHit(
              rolled.fighter.activeEffects,
              rolled.goblin,
              attackerPerceivesTargetWithBlindsightOrTruesight,
              mirrorImageDuplicateHighestRoll,
            )
          else
            rolled.goblin
        val attackDamage =
          if (hit and not(mirrorImageRedirects))
            adjustedAttackBurstSaveDamage(
              attackDamageRoll * (if (attackIsCritical(naturalD20, 20)) 2 else 1),
              attackBurstSaveDamageAttackType(IceKnifeAttackBurstSaveDamage),
            )
          else
            0
        val burstDamage =
          adjustedAttackBurstSaveDamage(
            battleRuntimeAttackBurstSaveDamageBurstAmount(
              battleRuntimeAttackBurstSaveDamageProfileForInvocation(IceKnifeAttackBurstSaveDamage),
              burstDamageRoll,
              goblinSavingThrowSucceeded,
            ),
            attackBurstSaveDamageBurstType(IceKnifeAttackBurstSaveDamage),
          )
        val damagedGoblin = applyIceKnifeDamageWithSingleConcentrationCheck(
          attackResolvedGoblin,
          attackDamage,
          burstDamage,
          goblinConcentrationSaveSucceeded,
        )
        val damagedFighter =
          if (fighterIncludedInBurst)
            iceKnifeBurstTarget(rolled.fighter, fighterSavingThrowSucceeded, burstDamageRoll, fighterConcentrationSaveSucceeded)
          else
            rolled.fighter
        commitActorSpellSlotUse({
          ...rolled,
          fighter: damagedFighter,
          goblin: damagedGoblin,
          actionAvailable: false,
        }, Fighter)
      }
    }
  pure def saveGatedSelfTargetDamageRequiresConcentrationSaveAfterCastBreak(
    state: BattleState,
    invocation: SaveGatedDamageInvocation,
    savingThrowSucceeded: bool,
    damageRoll: int,
  ): bool = {
    val afterConcentrationBreak = saveGatedDamageStateAfterCastConcentrationBreak(state, invocation)
    val adjustedDamage =
      damageAfterAdjustments(
        saveGatedDamageAmount(invocation, damageRoll, savingThrowSucceeded),
        saveGatedDamageType(invocation),
        Set(),
        Set(),
        Set()
      )
    afterConcentrationBreak.fighter.concentrating and adjustedDamage > 0
  }
  pure def resolveSelfMindSpike(
    state: BattleState,
    savingThrowSucceeded: bool,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    resolveSelfTargetSaveGatedDamage(state, MindSpikeSaveGate, savingThrowSucceeded, damageRoll, concentrationSaveSucceeded)
}
