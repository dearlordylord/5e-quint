// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.held-charge-saving-throw
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.HELD_CHARGE_SAVING_THROW

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Wand of Paralysis: "While holding it,
//   you can take a Magic action to expend 1 charge to cause a thin blue ray to
//   streak from the tip toward a creature you can see within 60 feet of
//   yourself. The target must succeed on a DC 15 Constitution saving throw or
//   have the Paralyzed condition for 1 minute. At the end of each of the
//   target's turns, it repeats the save, ending the effect on itself on a
//   success." "If you expend the wand's last charge, roll 1d20. On a 1, the
//   wand crumbles into ashes and is destroyed."
// - .references/srd-5.2.1/playing-the-game.md#Cover: Total Cover "Can't be
//   targeted directly".
//
// Scope: the save an item forces on one creature its holder sees, what the use
// costs, the roll its last charge asks for, and how the condition ends.
module heldItemSavingThrowCore {
  type SavingThrowItem = {
    charges: int,
    held: bool,
    // False only for an item that needs Attunement its holder lacks.
    attunementMet: bool,
    magicActionAvailable: bool,
  }

  type ItemSave = {
    chargeCost: int,
    saveDc: int,
    rangeFeet: int,
    conditionRounds: int,
  }

  type SaveTarget = {
    dead: bool,
    seenByHolder: bool,
    behindTotalCover: bool,
    distanceFeet: int,
    insideAntimagic: bool,
    immuneToCondition: bool,
    concentrating: bool,
    // Rounds left, or 0 while this item gives the creature no condition.
    conditionRoundsLeft: int,
  }

  type LastChargeRoll = NoLastChargeRoll | LastChargeD20(int)

  type ItemSaveResult =
    | RejectedItemSave
    | ResolvedItemSave({ usedItem: SavingThrowItem, target: SaveTarget })

  pure def canUseItemSave(wand: SavingThrowItem, print: ItemSave): bool = all {
    wand.held,
    wand.attunementMet,
    wand.magicActionAvailable,
    print.chargeCost > 0,
    wand.charges >= print.chargeCost,
  }

  pure def canTargetWithItemSave(print: ItemSave, target: SaveTarget): bool = all {
    not(target.dead),
    target.seenByHolder,
    not(target.behindTotalCover),
    target.distanceFeet <= print.rangeFeet,
    not(target.insideAntimagic),
  }

  // The table is asked for the d20 exactly when the use takes the last charge.
  pure def lastChargeRollQualified(
    wand: SavingThrowItem,
    print: ItemSave,
    roll: LastChargeRoll,
  ): bool =
    match roll {
      | NoLastChargeRoll => wand.charges != print.chargeCost
      | LastChargeD20(d20) => wand.charges == print.chargeCost and d20 >= 1 and d20 <= 20
    }

  // A failed save starts the time again. It never adds to what was left.
  pure def afterItemSave(print: ItemSave, target: SaveTarget, saveTotal: int): SaveTarget =
    if (saveTotal >= print.saveDc or target.immuneToCondition) target
    else { ...target, conditionRoundsLeft: print.conditionRounds, concentrating: false }

  pure def afterItemUse(
    wand: SavingThrowItem,
    print: ItemSave,
    roll: LastChargeRoll,
  ): SavingThrowItem = {
    ...wand,
    charges: wand.charges - print.chargeCost,
    magicActionAvailable: false,
    held: match roll {
      | NoLastChargeRoll => true
      | LastChargeD20(d20) => d20 != 1
    },
  }

  // Losing the item changes nothing about the condition it has just given.
  pure def useItemSave(
    wand: SavingThrowItem,
    print: ItemSave,
    target: SaveTarget,
    saveTotal: int,
    roll: LastChargeRoll,
  ): ItemSaveResult =
    if (all {
      canUseItemSave(wand, print),
      canTargetWithItemSave(print, target),
      lastChargeRollQualified(wand, print, roll),
    })
      ResolvedItemSave({
        usedItem: afterItemUse(wand, print, roll),
        target: afterItemSave(print, target, saveTotal),
      })
    else RejectedItemSave

  pure def afterTargetsTurn(print: ItemSave, target: SaveTarget, saveTotal: int): SaveTarget =
    if (saveTotal >= print.saveDc) { ...target, conditionRoundsLeft: 0 } else target

  pure def afterConditionRound(target: SaveTarget): SaveTarget = {
    ...target,
    conditionRoundsLeft:
      if (target.conditionRoundsLeft > 0) target.conditionRoundsLeft - 1 else 0,
  }
}
