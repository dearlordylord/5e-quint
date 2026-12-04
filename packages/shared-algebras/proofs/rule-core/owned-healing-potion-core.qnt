// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-healing
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING

// SRD 5.2.1, equipment.md: Potion of Healing; magic-items.md: Using a Potion
// and Consumable Items; rules-glossary.md: Dead.
// The caller binds the authoritative current offer, owned stock and turn to
// the administrator and supplies item access and table facts for the selected
// recipient. A fill must echo the offer. This healing route admits living creatures.
module ownedHealingPotionCore {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import hitPointDamage.* from "./hit-point-damage"
  import hitPointRecovery.* from "./hit-point-recovery"
  import zeroHitPointLifecycle.* from "./zero-hit-point-lifecycle"

  type OwnedHealingPotionState[v] = {
    turn: TurnProcedureState,
    ownedVials: Set[v],
  }

  type HealingPotionUseOffer[v, t] = {
    occurrence: int,
    vial: v,
    recipient: t,
  }

  type HealingPotionUseFacts[v, t] = {
    offer: HealingPotionUseOffer[v, t],
    administrator: t,
    vialAccessible: bool,
    recipientDistanceFeet: int,
    recipientSwallowsPotion: bool,
    recipientVitals: CreatureVitals,
    recipientDeathSavingThrows: DeathSavingThrowLifecycle,
    recipientUnconsciousRecovery: PositiveHitPointUnconsciousRecovery,
  }

  type HealingPotionRoll[v, t] = {
    offer: HealingPotionUseOffer[v, t],
    firstD4: int,
    secondD4: int,
  }

  type HealingPotionUseResult[v, t] =
    | RejectedHealingPotionUse
    | ResolvedHealingPotionUse({
      state: OwnedHealingPotionState[v],
      recipient: t,
      recovery: HitPointRecoveryResult,
    })

  pure def useOwnedHealingPotion(
    state: OwnedHealingPotionState[v],
    facts: HealingPotionUseFacts[v, t],
    roll: HealingPotionRoll[v, t],
  ): HealingPotionUseResult[v, t] = {
    val bonusActionSpend = spendActionCost(state.turn, BonusActionCost)
    val distanceQualified = if (facts.administrator == facts.offer.recipient)
      facts.recipientDistanceFeet == 0
      else facts.recipientDistanceFeet >= 0 and facts.recipientDistanceFeet <= 5
    val factsQualified = all {
      bonusActionSpend.admitted,
      state.ownedVials.contains(facts.offer.vial),
      facts.vialAccessible,
      distanceQualified,
      facts.recipientSwallowsPotion,
      not(facts.recipientVitals.dead),
      legalHitPointRecoveryState(
        facts.recipientVitals,
        facts.recipientDeathSavingThrows,
        facts.recipientUnconsciousRecovery,
      ),
    }
    val rollQualified = all {
      roll.offer == facts.offer,
      roll.firstD4 >= 1,
      roll.firstD4 <= 4,
      roll.secondD4 >= 1,
      roll.secondD4 <= 4,
    }
    if (not(factsQualified and rollQualified)) RejectedHealingPotionUse
    else ResolvedHealingPotionUse({
      state: {
        turn: bonusActionSpend.turn,
        ownedVials: state.ownedVials.exclude(Set(facts.offer.vial)),
      },
      recipient: facts.offer.recipient,
      recovery: applyHitPointHealing(
        facts.recipientVitals,
        facts.recipientDeathSavingThrows,
        facts.recipientUnconsciousRecovery,
        roll.firstD4 + roll.secondD4 + 2,
      ),
    })
  }
}
