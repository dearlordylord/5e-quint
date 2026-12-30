// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.owned-consumable-effects
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.OWNED_CONSUMABLE_EFFECTS

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Potions: "Drinking a potion or
//   administering it to another creature requires a Bonus Action."
// - .references/srd-5.2.1/magic-items.md#Potion of Gaseous Form: "you gain the
//   effect of the Gaseous Form spell for 1 hour (no Concentration required) or
//   until you end the effect as a Bonus Action."
//
// Scope: whom a held potion reaches and is for, and who can end the form a potion
// gave. What using a potion costs is owned-potion-use-core's.
module ownedPotionRecipientCore {
  // The holder drinks the potion, or gives it to a creature within 5 feet.
  pure def potionReaches(drinksIt: bool, distanceFeet: int): bool =
    if (drinksIt) distanceFeet == 0
    else distanceFeet >= 0 and distanceFeet <= 5

  // Taking a form is a shape-shift, so a potion that gives one isn't for a
  // creature that an effect keeps from shape-shifting (ASSUMPTIONS A174).
  pure def potionIsForCreature(givesForm: bool, heldInTrueForm: bool): bool =
    not(givesForm and heldInTrueForm)

  // The misty creature itself ends the form. A Magic action does that only for a
  // casting's form.
  pure def canEndPotionForm(bonusActionAvailable: bool, mistyFromPotion: bool): bool =
    bonusActionAvailable and mistyFromPotion
}
