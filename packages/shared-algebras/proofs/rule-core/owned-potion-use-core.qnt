// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-healing
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-effects
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-restoration
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-poison
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_HEALING BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS BATTLE.ITEM.OWNED_CONSUMABLE_RESTORATION BATTLE.ITEM.OWNED_CONSUMABLE_POISON

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Potions: "Drinking a potion or
//   administering it to another creature requires a Bonus Action. [...] Once
//   used, a potion takes effect immediately, and it is used up."
//
// Scope: whether an owned potion can be used now, and what using it costs. What
// the potion then does belongs to the slice for its kind. Mixing potions
// (the Potion Miscibility table) is left to the table.
module ownedPotionUseCore {
  import actionTurnProcedures.* from "./action-turn-procedures"

  // The holder's turn and the potions the holder still owns.
  type OwnedPotionState[v] = {
    turn: TurnProcedureState,
    ownedVials: Set[v],
  }

  // One use Battle offers: which vial, and who is to swallow it.
  type PotionUseOffer[v, t] = {
    occurrence: int,
    vial: v,
    recipient: t,
  }

  type PotionUseFacts[v, t] = {
    offer: PotionUseOffer[v, t],
    administrator: t,
    vialAccessible: bool,
    recipientDistanceFeet: int,
    recipientSwallowsPotion: bool,
    recipientDead: bool,
  }

  // The holder drinks the potion, or gives it to a creature within 5 feet.
  pure def potionReachesRecipient(facts: PotionUseFacts[v, t]): bool =
    if (facts.administrator == facts.offer.recipient)
      facts.recipientDistanceFeet == 0
    else
      facts.recipientDistanceFeet >= 0 and facts.recipientDistanceFeet <= 5

  pure def canUseOwnedPotion(state: OwnedPotionState[v], facts: PotionUseFacts[v, t]): bool = all {
    spendActionCost(state.turn, BonusActionCost).admitted,
    state.ownedVials.contains(facts.offer.vial),
    facts.vialAccessible,
    potionReachesRecipient(facts),
    facts.recipientSwallowsPotion,
    not(facts.recipientDead),
  }

  // The use spends the Bonus Action and the vial, and nothing else.
  pure def afterOwnedPotionUse(state: OwnedPotionState[v], vial: v): OwnedPotionState[v] = {
    turn: spendActionCost(state.turn, BonusActionCost).turn,
    ownedVials: state.ownedVials.exclude(Set(vial)),
  }
}
