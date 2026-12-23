// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-armor-class-bonus
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-saving-throw-bonus
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-ability-check-bonus
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-damage-defense
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-condition-immunity
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-ability-score
module wornItemCore {
  // .references/srd-5.2.1/magic-items.md:
  // - "Cloak of Protection": "You gain a +1 bonus to Armor Class and saving
  //   throws while you wear this cloak."
  // - "Ring of Protection": "You gain a +1 bonus to Armor Class and saving
  //   throws while wearing this ring."
  // - "Bracers of Defense": "While wearing these bracers, you gain a +2 bonus
  //   to Armor Class if you are wearing no armor and using no Shield."
  // - "Ring of Resistance": "You have Resistance to one damage type while
  //   wearing this ring."
  // - "Periapt of Proof against Poison": "While you wear it, you have Immunity
  //   to the Poisoned condition and Poison damage."
  // - "Brooch of Shielding": "While wearing this brooch, you have Resistance to
  //   Force damage, and you have Immunity to damage from the Magic Missile
  //   spell."
  // - "Amulet of Health": "Your Constitution is 19 while you wear this amulet.
  //   It has no effect on you if your Constitution is 19 or higher without it."
  //   The Gauntlets of Ogre Power and the Headband of Intellect say the same of
  //   Strength and Intelligence.
  // - "Stone of Good Luck (Luckstone)": "While this polished agate is on your
  //   person, you gain a +1 bonus to ability checks and saving throws."
  //
  // .references/srd-5.2.1/rules-glossary.md:
  // - "Resistance": "If you have Resistance to a damage type, damage of that
  //   type is halved against you (round down). Resistance is applied only once
  //   to an instance of damage."
  // - "Immunity": "If you have Immunity to a damage type or a condition, it
  //   doesn't affect you in any way."
  // - "Hit Points": "You can't have more Hit Points than your Hit Point
  //   maximum, and you can't have less than 0."
  //
  // .references/srd-5.2.1/equipment.md "Attunement": "Without becoming attuned
  // to an item that requires Attunement, you gain only its nonmagical benefits
  // unless its description states otherwise."
  //
  // .references/srd-5.2.1/classes.md "Wild Shape": "Worn equipment functions as
  // normal"; "Equipment that merges with the form has no effect while you're in
  // that form."
  //
  // The benefits are a property of the item. They have an effect only while the
  // item is worn, by a creature attuned to it if it asks for Attunement.

  type DamageType = Fire | Force | Poison

  type WornItem = {
    armorClassBonus: int,
    // Bracers of Defense: the bonus asks for no armor and no Shield.
    needsNoArmorOrShield: bool,
    savingThrowBonus: int,
    abilityCheckBonus: int,
    resistedDamage: Set[DamageType],
    preventedDamage: Set[DamageType],
    preventsMagicMissile: bool,
    preventsPoisoned: bool,
    // What the item sets the score in its ability to, or 0 if it sets none.
    setsAbilityScoreTo: int,
    requiresAttunement: bool,
  }

  // Where the item is: on the creature, merged with its Wild Shape form, or on
  // the ground. An item that only asks to be on the creature's person counts as
  // Worn there.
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

  // Any ability check, with or without a skill, and Initiative, which is a
  // Dexterity check.
  pure def abilityCheckBonusInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer
  ): int =
    if (benefitsInEffect(magicItem, place, wearer)) magicItem.abilityCheckBonus else 0

  pure def resistsDamageInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer,
    damageType: DamageType
  ): bool =
    benefitsInEffect(magicItem, place, wearer) and
      magicItem.resistedDamage.contains(damageType)

  pure def preventsDamageInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer,
    damageType: DamageType,
    fromMagicMissile: bool
  ): bool =
    benefitsInEffect(magicItem, place, wearer) and
      (magicItem.preventedDamage.contains(damageType) or
        (fromMagicMissile and magicItem.preventsMagicMissile))

  // `resisted` and `prevented` say whether anything the creature has does so:
  // a second source of Resistance doesn't halve the damage again.
  pure def damageTaken(amount: int, resisted: bool, prevented: bool): int =
    if (prevented) 0
    else if (resisted) amount / 2
    else amount

  pure def preventsPoisonedInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer
  ): bool =
    benefitsInEffect(magicItem, place, wearer) and magicItem.preventsPoisoned

  // An immune creature doesn't gain the condition.
  pure def hasPoisonedAfterEffect(hadPoisoned: bool, immune: bool): bool =
    hadPoisoned or not(immune)

  // One it already had stays, without affecting it, until the Immunity ends.
  pure def affectedByPoisoned(hasPoisoned: bool, immune: bool): bool =
    hasPoisoned and not(immune)

  // The creature's score in the item's ability. It is its own again without the
  // item, so `score` is never replaced.
  pure def abilityScoreInEffect(
    magicItem: WornItem,
    place: Place,
    wearer: Wearer,
    score: int
  ): int =
    if (
      benefitsInEffect(magicItem, place, wearer) and
      magicItem.setsAbilityScoreTo > score
    ) magicItem.setsAbilityScoreTo
    else score

  // Current Hit Points once an item that sets Constitution moves the maximum: a
  // higher maximum heals nothing (ASSUMPTIONS.md A117).
  pure def hitPointsUnderMaximum(hitPoints: int, maximum: int): int =
    if (hitPoints > maximum) maximum else hitPoints
}
