// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-restoration
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Elixir of Health: "When you drink this
//   potion, you are cured of all magical contagions. In addition, the following
//   conditions end on you: Blinded, Deafened, Paralyzed, and Poisoned."
// - .references/srd-5.2.1/magic-items.md#Potion of Vitality: "When you drink
//   this potion, it removes any Exhaustion levels you have and ends the Poisoned
//   condition on you."
//
// Scope: the conditions and Exhaustion levels a potion ends on the creature
// that swallows it. Magical contagions, and what Hit Point Dice restore for the
// 24 hours after a Potion of Vitality, are left to the table.
module ownedRestorationPotionCore {
  import ownedPotionUseCore.* from "./owned-potion-use-core"

  type RestorationPotion = {
    conditions: Set[str],
    allExhaustion: bool,
  }

  type RestorationRecipient = {
    conditions: Set[str],
    exhaustionLevel: int,
  }

  type RestorationPotionUseResult[v] =
    | RejectedRestorationPotionUse
    | ResolvedRestorationPotionUse({
      state: OwnedPotionState[v],
      recipient: RestorationRecipient,
    })

  pure def afterRestoration(
    recipient: RestorationRecipient,
    potion: RestorationPotion,
  ): RestorationRecipient = {
    conditions: recipient.conditions.exclude(potion.conditions),
    exhaustionLevel: if (potion.allExhaustion) 0 else recipient.exhaustionLevel,
  }

  pure def useOwnedRestorationPotion(
    state: OwnedPotionState[v],
    facts: PotionUseFacts[v, t],
    potion: RestorationPotion,
    recipient: RestorationRecipient,
  ): RestorationPotionUseResult[v] =
    if (not(canUseOwnedPotion(state, facts))) RejectedRestorationPotionUse
    else ResolvedRestorationPotionUse({
      state: afterOwnedPotionUse(state, facts.offer.vial),
      recipient: afterRestoration(recipient, potion),
    })
}
