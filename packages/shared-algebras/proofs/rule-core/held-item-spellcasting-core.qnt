// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-spellcasting
// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-last-charge-destruction
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_SPELLCASTING BATTLE.ITEM.HELD_LAST_CHARGE_DESTRUCTION

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Spells Cast from Items: "The spell is
//   cast at the lowest possible spell and caster level, doesn't expend any of
//   the user's spell slots, and requires no components unless the item's
//   description notes otherwise."
// - .references/srd-5.2.1/magic-items.md#Wand of Fireballs: "While holding the
//   wand, you can expend no more than 3 charges to cast Fireball (save DC 15)
//   from it. For 1 charge, you cast the level 3 version of the spell. You can
//   increase the spell's level by 1 for each additional charge you expend."
//   "If you expend the wand's last charge, roll 1d20. On a 1, the wand crumbles
//   into ashes and is destroyed."
// - .references/srd-5.2.1/magic-items.md#Wand of Fear: "Command (flee or grovel
//   only)", "Fear (60-foot Cone)", "save DC 15".
// - .references/srd-5.2.1/magic-items.md#Spells Cast from Items: "If the user
//   has more than one spellcasting ability, the user chooses which one to use
//   with the item. If the user doesn't have a spellcasting ability, their
//   spellcasting ability modifier is +0 for the item".
//
// Scope: which castings an item offers its holder, what one costs, what the item
// changes about the spell, and the roll its last charge asks for. What the spell
// then does belongs to the spell.
module heldItemSpellcastingCore {
  // The levels an item casts its spell at, and the charges each one takes.
  type ItemCasting = {
    minimumLevel: int,
    maximumLevel: int,
    chargesAtMinimum: int,
    chargesPerHigherLevel: int,
  }

  type ItemCharges =
    | ChargesLeft(int)
    // The last charge is gone and nobody has rolled for the item yet.
    | LastChargeRollOwed
    | ItemDestroyed

  type HeldCastingItem = {
    charges: ItemCharges,
    held: bool,
    // False only for an item that needs Attunement its holder lacks.
    attunementMet: bool,
    rollsForLastCharge: bool,
  }

  type CastingComponents = {
    verbal: bool,
    somatic: bool,
    material: bool,
  }

  type CommandOption = Approach | Drop | Flee | Grovel | Halt

  // What a casting takes from its spell and caster, unless an item prints it.
  type CastingFacts = {
    saveDc: int,
    coneFeet: int,
    commandOptions: Set[CommandOption],
  }

  type PrintedNumber = NumberNotPrinted | NumberPrinted(int)
  type PrintedOptions = OptionsNotPrinted | OptionsPrinted(Set[CommandOption])

  type ItemPrint = {
    saveDc: PrintedNumber,
    coneFeet: PrintedNumber,
    commandOptions: PrintedOptions,
  }

  pure def castingCharges(casting: ItemCasting, castLevel: int): int =
    casting.chargesAtMinimum
      + casting.chargesPerHigherLevel * (castLevel - casting.minimumLevel)

  pure def chargesRemaining(magicItem: HeldCastingItem): int =
    match magicItem.charges {
      | ChargesLeft(remaining) => remaining
      | LastChargeRollOwed => 0
      | ItemDestroyed => 0
    }

  pure def canCastFromItem(magicItem: HeldCastingItem, casting: ItemCasting, castLevel: int): bool = all {
    magicItem.held,
    magicItem.attunementMet,
    castLevel >= casting.minimumLevel,
    castLevel <= casting.maximumLevel,
    castingCharges(casting, castLevel) > 0,
    chargesRemaining(magicItem) >= castingCharges(casting, castLevel),
  }

  pure def castableLevels(magicItem: HeldCastingItem, casting: ItemCasting): Set[int] =
    casting.minimumLevel.to(casting.maximumLevel)
      .filter(castLevel => canCastFromItem(magicItem, casting, castLevel))

  // A casting is paid for once, as it is cast or Readied.
  pure def afterItemCasting(magicItem: HeldCastingItem, casting: ItemCasting, castLevel: int): HeldCastingItem =
    if (not(canCastFromItem(magicItem, casting, castLevel))) magicItem
    else {
      val left = chargesRemaining(magicItem) - castingCharges(casting, castLevel)
      {
        ...magicItem,
        charges:
          if (left == 0 and magicItem.rollsForLastCharge) LastChargeRollOwed
          else ChargesLeft(left),
      }
    }

  // The spell needs none of its components, so nothing perceives them.
  pure val itemCastingComponents: CastingComponents = {
    verbal: false,
    somatic: false,
    material: false,
  }

  pure def castingIsPerceptible(components: CastingComponents): bool =
    components.verbal or components.somatic or components.material

  pure def printedOr(printed: PrintedNumber, spellsOwn: int): int =
    match printed {
      | NumberPrinted(number) => number
      | NumberNotPrinted => spellsOwn
    }

  // An item only limits the options of its spell. It gives it no new ones.
  pure def optionsFromItem(printed: PrintedOptions, spellsOwn: Set[CommandOption]): Set[CommandOption] =
    match printed {
      | OptionsPrinted(options) => options.intersect(spellsOwn)
      | OptionsNotPrinted => spellsOwn
    }

  // These hold for the whole spell, so for each save it asks for later too.
  pure def castFromItem(print: ItemPrint, own: CastingFacts): CastingFacts = {
    saveDc: printedOr(print.saveDc, own.saveDc),
    coneFeet: printedOr(print.coneFeet, own.coneFeet),
    commandOptions: optionsFromItem(print.commandOptions, own.commandOptions),
  }

  pure val lowestAbilityModifier = -5

  // The holder's best choice between its own spellcasting abilities.
  pure def itemSpellcastingModifier(ownModifiers: Set[int]): int =
    if (ownModifiers == Set()) 0
    else ownModifiers.fold(lowestAbilityModifier, (best, modifier) =>
      if (modifier > best) modifier else best
    )

  pure def lastChargeRollOwed(magicItem: HeldCastingItem): bool =
    magicItem.charges == LastChargeRollOwed

  // Any turn waits for the roll before it ends, the holder's or another's.
  pure def turnCanEnd(magicItem: HeldCastingItem): bool =
    not(lastChargeRollOwed(magicItem))

  pure def afterLastChargeRoll(magicItem: HeldCastingItem, die: int): HeldCastingItem =
    if (lastChargeRollOwed(magicItem) and die >= 1 and die <= 20)
      { ...magicItem, charges: if (die == 1) ItemDestroyed else ChargesLeft(0) }
    else magicItem
}
