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
  import ownedPotionUseCore.* from "./owned-potion-use-core"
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
    val factsQualified = all {
      canUseOwnedPotion(state, {
        offer: facts.offer,
        administrator: facts.administrator,
        vialAccessible: facts.vialAccessible,
        recipientDistanceFeet: facts.recipientDistanceFeet,
        recipientSwallowsPotion: facts.recipientSwallowsPotion,
        recipientDead: facts.recipientVitals.dead,
      }),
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
      state: afterOwnedPotionUse(state, facts.offer.vial),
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
