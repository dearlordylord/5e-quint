// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.REACTION_CASTING_TIME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY
// UNIT-PROFILE-COVERAGE: qnt-owner spell.reaction-hellish-rebuke

module battleRuntimeHellishRebukeReaction {
  import battleRuntimeAfterDamageSaveReaction.* from "./battle-runtime-after-damage-save-reaction"
  import battleRuntimeInterruptBridge.* from "./battle-runtime-interrupt-bridge"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeReactionKinds.* from "./battle-runtime-reaction-kinds"
  import battleRuntimeReactionWindow.* from "./battle-runtime-reaction-window"
  import battleRuntimeSpellAccessCasting as SpellAccess from "./battle-runtime-spell-access-casting"
  import battleRuntimeSpellCastResources.* from "./battle-runtime-spell-cast-resources"
  import battleRuntimeActorCombatants.* from "./battle-runtime-actor-combatants"
  import battleRuntimeHitPoints.* from "./battle-runtime-hit-points"
  import battleRuntimeSaveGatedFacts.* from "./battle-runtime-save-gated-facts"
  import battleRuntimeSaveGatedDamageTarget.* from "./battle-runtime-save-gated-damage-target"
  import damageComponentAdjustments as Damage from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import d20TestRollMode.* from "../shared-algebras/proofs/rule-core/d20-test-roll-mode"
  import unitFeatureSaveDamageCore as SaveFeatures from "../shared-algebras/proofs/rule-core/unit-feature-save-damage-core"

  // spells.md, "Hellish Rebuke": "Level 1 Evocation (Warlock)".
  pure val HELLISH_REBUKE_SPELL_LEVEL: int = 1

  pure def hellishRebukeContinuation(
    damaged: Actor,
    payment: SpellAccess::SpellAccessPayment,
  ): HellishRebukeAfterDamageContinuation = {
    damaged: damaged,
    castLevel: SpellAccess::paymentCastLevel(payment, HELLISH_REBUKE_SPELL_LEVEL),
    expendsSpellSlot: SpellAccess::paymentExpendsSpellSlot(payment),
  }

  pure def hellishRebukeAfterDamageReactionEligible(
    triggerFacts: HellishRebukeAfterDamageTrigger,
    damagerIsAlive: bool,
    availability: HellishRebukeAfterDamageAvailability,
  ): bool =
    afterDamageSaveReactionEligible(
      triggerFacts == HellishRebukeDamageFromVisibleCreatureWithin60Feet,
      damagerIsAlive,
      availability.hellishRebukeAvailable,
      availability.reactionAvailable,
      availability.paymentAvailable,
    )

  // `hellishRebukeAvailable` says that the damaged creature has the spell with this
  // payment left. battle-runtime-spell-access-casting.qnt keeps the slots and the
  // free cast of Fiendish Legacy.
  pure def openHellishRebukeAfterDamageReactionWindow(
    state: BattleState,
    damager: Actor,
    damaged: Actor,
    triggerFacts: HellishRebukeAfterDamageTrigger,
    hellishRebukeAvailable: bool,
    payment: SpellAccess::SpellAccessPayment,
  ): BattleState =
    if (
      damager != damaged and
      hellishRebukeAfterDamageReactionEligible(
        triggerFacts,
        not(combatantIsDead(combatantForActor(state, damager))),
        {
          hellishRebukeAvailable: hellishRebukeAvailable,
          reactionAvailable: reactorCanReact(state, damaged),
          paymentAvailable: SpellAccess::paymentAllowedThisTurn(
            payment,
            canActorExpendSpellSlotThisTurn(state, damaged),
          ),
        },
      )
    )
      openReactionWindow(state, {
        request: AfterDamageHellishRebukeReactionRequest(
          hellishRebukeContinuation(damaged, payment)
        ),
      })
    else
      state

  // A cast without a slot leaves the turn's one slot to spend.
  pure def stateAfterHellishRebukePayment(
    state: BattleState,
    continuation: HellishRebukeAfterDamageContinuation,
  ): BattleState =
    if (continuation.expendsSpellSlot)
      commitActorSpellSlotUse(state, continuation.damaged)
    else
      commitActorLevelOnePlusSpellCast(state, continuation.damaged)

  pure def hellishRebukeDamageDice(castLevel: int): int =
    afterDamageSaveReactionDamageDice(castLevel, 2)

  // The upstream saving throw procedure qualifies automatic failures before this
  // occurrence, including conditions beyond the local Unconscious state.
  type HellishRebukeSaveOutcome =
    | AutomaticHellishRebukeSaveFailure
    | RolledHellishRebukeSave({
        otherSources: D20TestRollModeSources,
        mode: D20TestRollMode,
        succeeded: bool,
      })

  type HellishRebukeSavingThrow = {
    hasDangerSense: bool,
    hasEvasion: bool,
    outcome: HellishRebukeSaveOutcome,
  }

  pure def hellishRebukeSaveUsesDangerSense(
    target: Combatant,
    hasDangerSense: bool,
  ): bool =
    hasDangerSense and
    SaveFeatures::passiveSavingThrowRollMode({
      profile: SaveFeatures::DexterityNotIncapacitatedSavingThrowAdvantageProfile,
      savingThrowAbility: SaveFeatures::DexteritySavingThrowFact,
      savingThrowCondition: SaveFeatures::NoSavingThrowConditionFact,
      incapacitated: target.incapacitated or target.unconscious,
    }) == SaveFeatures::AdvantageSavingThrowMode

  pure def hellishRebukeSaveOutcomeMatchesTarget(
    target: Combatant,
    savingThrow: HellishRebukeSavingThrow,
  ): bool =
    match savingThrow.outcome {
      | AutomaticHellishRebukeSaveFailure => true
      | RolledHellishRebukeSave(roll) =>
          not(target.unconscious) and
          roll.mode == d20TestRollModeFromSources({
            ...roll.otherSources,
            advantage: roll.otherSources.advantage or
              hellishRebukeSaveUsesDangerSense(target, savingThrow.hasDangerSense),
          })
    }

  pure def hellishRebukeTargetAfterSavingThrow(
    target: Combatant,
    savingThrow: HellishRebukeSavingThrow,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
    damageSource: Actor,
  ): Combatant = {
    val savingThrowSucceeded = match savingThrow.outcome {
      | AutomaticHellishRebukeSaveFailure => false
      | RolledHellishRebukeSave(roll) => roll.succeeded
    }
    val damageAfterSave =
      if (savingThrow.hasEvasion)
        SaveFeatures::saveDamageAfterSuccessToZeroFailureToHalfReplacement({
          savingThrowAbility: SaveFeatures::DexteritySavingThrowFact,
          normalSuccessfulSavingThrowDamage: SaveFeatures::HalfDamageOnSuccessfulSavingThrow,
          savingThrowSucceeded: savingThrowSucceeded,
          incapacitated: target.incapacitated or target.unconscious,
        }, damageRoll)
      else
        saveGatedDamageAmount(HellishRebukeSaveGate, damageRoll, savingThrowSucceeded)
    saveGatedTargetAfterDamageAmount(
      HellishRebukeSaveGate,
      target,
      damageAfterSave,
      Damage::noDamageAdjustmentFacts,
      concentrationSaveSucceeded,
      damageSource,
    )
  }

  type HellishRebukeAfterDamageResolution =
    | HellishRebukeRejected
    | HellishRebukeResolved(BattleState)

  pure def resolveHellishRebukeAfterDamage(
    state: BattleState,
    continuation: HellishRebukeAfterDamageContinuation,
    savingThrow: HellishRebukeSavingThrow,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): HellishRebukeAfterDamageResolution = {
    val target = opposingActor(continuation.damaged)
    val targetCombatant = combatantForActor(state, target)
    val frame = { request: AfterDamageHellishRebukeReactionRequest(continuation) }
    if (
      not(reactionWindowCanOpen(state, frame)) or
      not(hellishRebukeSaveOutcomeMatchesTarget(targetCombatant, savingThrow))
    )
      HellishRebukeRejected
    else {
      val afterReactionSpend = spendReaction(state, continuation.damaged)
      val damagedTarget = hellishRebukeTargetAfterSavingThrow(
        targetCombatant,
        savingThrow,
        damageRoll,
        concentrationSaveSucceeded,
        continuation.damaged,
      )
      HellishRebukeResolved(stateAfterHellishRebukePayment(
        stateWithActorCombatant(afterReactionSpend, target, damagedTarget),
        continuation,
      ))
    }
  }

  type PendingHellishRebukeReactionOption =
    | NoPendingHellishRebukeReaction
    | HasPendingHellishRebukeReaction(HellishRebukeAfterDamageContinuation)

  pure def pendingHellishRebukeReaction(
    frame: PendingReactionFrame,
  ): PendingHellishRebukeReactionOption =
    match frame.request {
      | AfterDamageHellishRebukeReactionRequest(continuation) =>
          HasPendingHellishRebukeReaction(continuation)
      | _ => NoPendingHellishRebukeReaction
    }

  pure def resolveHellishRebukeReactionFrame(
    state: BattleState,
    frame: PendingReactionFrame,
    continuation: HellishRebukeAfterDamageContinuation,
    reactor: Actor,
    savingThrow: HellishRebukeSavingThrow,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState = {
    val decision = battleRuntimeTakeReactionDecision(
      battleRuntimeReactionTrigger(AfterDamage),
      BattleRuntimeAfterDamageSpellReactionProcedure,
      reactor == continuation.damaged and reactionFrameCanOffer(frame, reactor),
      reactorCanReact(state, reactor),
      reactionRequestProcedureCanOpen(state, frame),
    )
    match decision {
      | BattleRuntimeTookReaction(_) => {
          match resolveHellishRebukeAfterDamage(
            state,
            continuation,
            savingThrow,
            damageRoll,
            concentrationSaveSucceeded,
          ) {
            | HellishRebukeRejected => state
            | HellishRebukeResolved(resolved) => stateAfterDecliningReactionOffer(resolved, reactor)
          }
        }
      | _ => state
    }
  }

  pure def resolveHellishRebukeReactionOffer(
    state: BattleState,
    reactor: Actor,
    savingThrow: HellishRebukeSavingThrow,
    damageRoll: int,
    concentrationSaveSucceeded: bool,
  ): BattleState =
    if (state.interruptStack.length() == 0)
      state
    else
      match state.interruptStack[state.interruptStack.length() - 1] {
        | PendingReaction(frame) =>
            match pendingHellishRebukeReaction(frame) {
              | NoPendingHellishRebukeReaction => state
              | HasPendingHellishRebukeReaction(continuation) =>
                  resolveHellishRebukeReactionFrame(
                    state,
                    frame,
                    continuation,
                    reactor,
                    savingThrow,
                    damageRoll,
                    concentrationSaveSucceeded,
                  )
            }
        | _ => state
      }

  pure def declineHellishRebukeReactionOffer(
    state: BattleState,
    reactor: Actor,
  ): BattleState =
    if (state.interruptStack.length() == 0)
      state
    else
      match state.interruptStack[state.interruptStack.length() - 1] {
        | PendingReaction(frame) =>
            match pendingHellishRebukeReaction(frame) {
              | NoPendingHellishRebukeReaction => state
              | HasPendingHellishRebukeReaction(_) =>
                  stateAfterDecliningReactionOffer(state, reactor)
            }
        | _ => state
      }
}
