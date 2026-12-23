// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner SHEET.ITEM.ATTUNEMENT
module attunementCore {
  // .references/srd-5.2.1/equipment.md "Attunement":
  // - "Without becoming attuned to an item that requires Attunement, you gain
  //   only its nonmagical benefits unless its description states otherwise."
  // - "Attune during a Short Rest": "Attuning to an item requires you to spend
  //   a Short Rest focused on only that item while being in physical contact
  //   with it [...] If the Short Rest is interrupted, the Attunement attempt
  //   fails."
  // - "No More Than Three Items": "You can be attuned to no more than three
  //   magic items at a time. [...] you can't attune to more than one copy of an
  //   item."
  // - "Ending Attunement": "Your Attunement to an item ends if you no longer
  //   satisfy the prerequisites for Attunement, if the item has been more than
  //   100 feet away for at least 24 hours, if you die, or if another creature
  //   attunes to the item. You can also voluntarily end Attunement by spending
  //   another Short Rest focused on the item unless the item is cursed."
  //
  // .references/srd-5.2.1/magic-items.md "Attunement": "If a magic item has a
  // class prerequisite, a creature must be a member of that class to attune to
  // the item. If a creature must be a spellcaster to attune to an item, the
  // creature qualifies if it can cast at least one spell using its traits or
  // features".

  type Prerequisite = NoPrerequisite | Spellcaster | MemberOf(Set[int])

  type MagicItem = {
    // Which magic item this is; two copies of it share the number.
    magicItem: int,
    copy: int,
    requiresAttunement: bool,
    prerequisite: Prerequisite,
    // What the item gives anyone, such as a Shield's normal +2.
    nonmagicalBenefit: int,
    // The item's own magical property, whoever holds it.
    magicalBenefit: int,
  }

  type Character = {
    classes: Set[int],
    castsSpells: bool,
    attuned: Set[MagicItem],
  }

  type ShortRest = Completed | Interrupted

  pure val attunedItemLimit = 3

  pure def meetsPrerequisite(character: Character, owned: MagicItem): bool =
    match owned.prerequisite {
      | NoPrerequisite => true
      | Spellcaster => character.castsSpells
      | MemberOf(classes) =>
        character.classes.intersect(classes).size() > 0
    }

  pure def canAttune(character: Character, owned: MagicItem): bool = and {
    owned.requiresAttunement,
    meetsPrerequisite(character, owned),
    character.attuned.size() < attunedItemLimit,
    not(character.attuned.exists(other => other.magicItem == owned.magicItem)),
  }

  pure def afterAttuningRest(
    character: Character,
    owned: MagicItem,
    rest: ShortRest,
  ): Character =
    if (rest == Completed and canAttune(character, owned))
      { ...character, attuned: character.attuned.union(Set(owned)) }
    else character

  // The voluntary Short Rest, 24 hours beyond 100 feet, and another creature's
  // Attunement all end it for this item alone.
  pure def afterEndingAttunement(
    character: Character,
    owned: MagicItem,
  ): Character =
    { ...character, attuned: character.attuned.exclude(Set(owned)) }

  pure def afterDeath(character: Character): Character =
    { ...character, attuned: Set() }

  // The magical benefit in effect: the item's magical property while its
  // Attunement is met, and nothing otherwise.
  pure def magicalBenefitInEffect(character: Character, owned: MagicItem): int =
    if (not(owned.requiresAttunement) or character.attuned.contains(owned))
      owned.magicalBenefit
    else 0

  pure def benefitInEffect(character: Character, owned: MagicItem): int =
    owned.nonmagicalBenefit + magicalBenefitInEffect(character, owned)
}
