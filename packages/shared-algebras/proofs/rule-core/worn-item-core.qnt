// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-saving-throw-bonus
module wornItemCore {
  // .references/srd-5.2.1/magic-items.md:
  // - "Cloak of Protection": "You gain a +1 bonus to Armor Class and saving
  //   throws while you wear this cloak."
  // - "Ring of Protection": "You gain a +1 bonus to Armor Class and saving
  //   throws while wearing this ring."
  // - "Bracers of Defense": "While wearing these bracers, you gain a +2 bonus
  //   to Armor Class if you are wearing no armor and using no Shield."
  //
  // .references/srd-5.2.1/equipment.md "Attunement": "Without becoming attuned
  // to an item that requires Attunement, you gain only its nonmagical benefits
  // unless its description states otherwise."
  //
  // .references/srd-5.2.1/classes.md "Wild Shape": "Worn equipment functions as
  // normal"; "Equipment that merges with the form has no effect while you're in
  // that form."
  //
  // The bonuses are a property of the item. They have an effect only while the
  // item is worn, by a creature attuned to it if it asks for Attunement.

  type WornItem = {
    armorClassBonus: int,
    // Bracers of Defense: the bonus asks for no armor and no Shield.
    needsNoArmorOrShield: bool,
    savingThrowBonus: int,
    requiresAttunement: bool,
  }

  // Where the item is: on the creature, merged with its Wild Shape form, or on
  // the ground.
  type Place = Worn | Merged | OnGround

  type Wearer = {
    attuned: bool,
    wearsArmor: bool,
    usesShield: bool,
  }

  pure def benefitsInEffect(magicItem: WornItem, place: Place, wearer: Wearer): bool =
    place == Worn and (not(magicItem.requiresAttunement) or wearer.attuned)

  pure def armorClassBonusInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer
  ): int =
    if (
      benefitsInEffect(magicItem, place, wearer) and
      (not(magicItem.needsNoArmorOrShield) or
        (not(wearer.wearsArmor) and not(wearer.usesShield)))
    ) magicItem.armorClassBonus
    else 0

  // Any ability's saving throw, a Concentration save and a Death Saving Throw.
  pure def savingThrowBonusInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer
  ): int =
    if (benefitsInEffect(magicItem, place, wearer)) magicItem.savingThrowBonus else 0
}
