// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.REACTION.OFFER_DECLINE_RESUME
// UNIT-PROFILE-COVERAGE: qnt-owner spell.reaction-shield

module battleRuntimeWeaponShieldReactionResolution {
  import damageComponentAdjustments as DamageComponents from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import battleRuntimeModel.* from "./battle-runtime-model"
  import battleRuntimeShieldReactionDecision.* from "./battle-runtime-shield-reaction-decision"
  import battleRuntimeWeaponAttacks.* from "./battle-runtime-weapon-attacks"

  // RAW: .references/srd-5.2.1/spells.md#Shield
  type WeaponShieldReactionContinuation =
    | WeaponShieldTrueStrikeAttack

  type WeaponShieldReactionFrame = {
    continuation: WeaponShieldReactionContinuation,
  }

  type WeaponShieldReactionCandidate =
    | NoWeaponShieldReactionCandidate
    | HasWeaponShieldReactionCandidate(WeaponShieldReactionFrame)

  pure def weaponShieldReactionCandidate(
    frame: PendingReactionFrame,
  ): WeaponShieldReactionCandidate =
    match frame.request {
      | AttackHitShieldReactionRequest(request) =>
          if (shieldReactionFrameIsFreshGoblinTarget(frame) and
              request == ShieldResumesTrueStrikeWeaponAttack)
            HasWeaponShieldReactionCandidate({
              continuation: WeaponShieldTrueStrikeAttack,
            })
          else
            NoWeaponShieldReactionCandidate
      | _ => NoWeaponShieldReactionCandidate
    }

  pure def resumeWeaponShieldReactionAfterTake(
    state: BattleState,
    continuation: WeaponShieldReactionContinuation,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState =
    resumeWeaponShieldReactionAtShieldOfferBoundary(
      state,
      continuation,
      targetAdjustments,
      TrueStrikeShieldOfferConsidered,
    )

  pure def resumeWeaponShieldReactionAfterDecline(
    state: BattleState,
    continuation: WeaponShieldReactionContinuation,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState =
    resumeWeaponShieldReactionAtShieldOfferBoundary(
      state,
      continuation,
      targetAdjustments,
      TrueStrikeShieldOfferConsidered,
    )

  pure def resumeWeaponShieldReactionAtShieldOfferBoundary(
    state: BattleState,
    continuation: WeaponShieldReactionContinuation,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
    shieldOfferBoundary: TrueStrikeShieldOfferBoundary,
  ): BattleState =
    match continuation {
      | WeaponShieldTrueStrikeAttack =>
          resolveTrueStrikeWeaponAttackAtShieldOfferBoundary(
            state,
            15,
            10,
            4,
            5,
            3,
            5,
            Radiant,
            Slashing,
            targetAdjustments,
            true,
            shieldOfferBoundary,
          )
    }

  pure def resolveWeaponShieldReactionFrame(
    state: BattleState,
    reactor: Actor,
    frame: WeaponShieldReactionFrame,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState = {
    val decision = takeShieldReactionDecision(state, reactor)
    match decision {
      | ShieldReactionDecisionTakenClosed(data) =>
          resumeWeaponShieldReactionAfterTake(data.state, frame.continuation, targetAdjustments)
      | _ => state
    }
  }

  pure def declineWeaponShieldReactionFrame(
    state: BattleState,
    reactor: Actor,
    frame: WeaponShieldReactionFrame,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState = {
    val decision = declineShieldReactionDecision(
      state,
      reactor,
    )
    match decision {
      | ShieldReactionDecisionDeclinedClosed(data) =>
          resumeWeaponShieldReactionAfterDecline(data.state, frame.continuation, targetAdjustments)
      | _ => state
    }
  }

  pure def resolveWeaponShieldReactionOffer(
    state: BattleState,
    reactor: Actor,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState =
    if (state.interruptStack.length() == 0)
      state
    else {
      match state.interruptStack[state.interruptStack.length() - 1] {
        | PendingReaction(frame) =>
            match weaponShieldReactionCandidate(frame) {
              | NoWeaponShieldReactionCandidate => state
              | HasWeaponShieldReactionCandidate(shieldFrame) =>
                  resolveWeaponShieldReactionFrame(state, reactor, shieldFrame, targetAdjustments)
            }
        | _ => state
      }
    }

  pure def declineWeaponShieldReactionOfferAndResume(
    state: BattleState,
    reactor: Actor,
    targetAdjustments: DamageComponents::DamageAdjustmentFacts,
  ): BattleState =
    if (state.interruptStack.length() == 0)
      state
    else {
      match state.interruptStack[state.interruptStack.length() - 1] {
        | PendingReaction(frame) =>
            match weaponShieldReactionCandidate(frame) {
              | NoWeaponShieldReactionCandidate => state
              | HasWeaponShieldReactionCandidate(shieldFrame) =>
                  declineWeaponShieldReactionFrame(state, reactor, shieldFrame, targetAdjustments)
            }
        | _ => state
      }
    }
}
