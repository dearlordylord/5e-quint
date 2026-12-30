// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.worn-thrown-detonation
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.WORN_THROWN_DETONATION

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Necklace of Fireballs: "You can take a
//   Magic action to detach a bead and throw it up to 60 feet away. When it
//   reaches the end of its trajectory, the bead detonates as a level 3 Fireball
//   (save DC 15)." "You can hurl multiple beads, or even the whole necklace, at
//   one time. When you do so, increase the damage of the Fireball by 1d6 for
//   each bead after the first (maximum 12d6)."
// - .references/srd-5.2.1/spells.md#Fireball: "Each creature in a
//   20-foot-radius Sphere centered on that point makes a Dexterity saving throw,
//   taking 8d6 Fire damage on a failed save or half as much damage on a
//   successful one." "Flammable objects in the area that aren't being worn or
//   carried start burning."
// - .references/srd-5.2.1/playing-the-game.md: "Round Down" and "Damage against
//   Multiple Targets": "roll the damage once for all the targets".
//
// Scope: when charges can be thrown off a worn item, what the throw costs, the
// dice it rolls, and what one roll does to a creature or object in the area.
module wornItemDetonationCore {
  type ThrowingItem = {
    charges: int,
    // On its wearer: not on the ground, and not merged with a Wild Shape form.
    worn: bool,
    // Its own limbs can, and those of some Wild Shape forms. A creature in
    // Gaseous Form "can't talk or manipulate objects" (spells.md).
    wearerCanHandleObjects: bool,
    wearerInsideAntimagic: bool,
    magicActionAvailable: bool,
  }

  type Detonation = {
    throwRangeFeet: int,
    saveDc: int,
    dieSize: int,
    dice: int,
    dicePerFurtherCharge: int,
    maximumDice: int,
  }

  type ThrownCharges = {
    count: int,
    distanceFeet: int,
    // The total of the one damage roll.
    rolled: int,
  }

  type AreaCreature = {
    hitPoints: int,
    insideAntimagic: bool,
    // Exactly one of the wearer and this creature is inside a Resilient Sphere,
    // or each is inside its own.
    behindBarrier: bool,
  }

  type AreaObject = { flammable: bool, wornOrCarried: bool, burning: bool }

  type ThrowResult =
    | RejectedThrow
    | ResolvedThrow(ThrowingItem)

  pure def minimum(left: int, right: int): int = if (left < right) left else right

  pure def detonationDice(print: Detonation, count: int): int =
    minimum(print.dice + print.dicePerFurtherCharge * (count - 1), print.maximumDice)

  pure def canThrowCharges(necklace: ThrowingItem, count: int): bool = all {
    necklace.worn,
    necklace.wearerCanHandleObjects,
    not(necklace.wearerInsideAntimagic),
    necklace.magicActionAvailable,
    count >= 1,
    count <= necklace.charges,
  }

  pure def detonationRollQualified(print: Detonation, thrown: ThrownCharges): bool = {
    val dice = detonationDice(print, thrown.count)
    thrown.rolled >= dice and thrown.rolled <= dice * print.dieSize
  }

  // The charges are gone for good. An item without any keeps its place.
  pure def throwCharges(
    necklace: ThrowingItem,
    print: Detonation,
    thrown: ThrownCharges,
  ): ThrowResult =
    if (all {
      canThrowCharges(necklace, thrown.count),
      thrown.distanceFeet <= print.throwRangeFeet,
      detonationRollQualified(print, thrown),
    })
      ResolvedThrow({
        ...necklace,
        charges: necklace.charges - thrown.count,
        magicActionAvailable: false,
      })
    else RejectedThrow

  pure def detonationDamage(print: Detonation, rolled: int, saveTotal: int): int =
    if (saveTotal >= print.saveDc) rolled / 2 else rolled

  // The item's magic doesn't reach into an Antimagic Field, and "Nothing ... can
  // pass through the barrier, in or out" (spells.md#Resilient Sphere).
  pure def detonationReaches(creature: AreaCreature): bool =
    not(creature.insideAntimagic) and not(creature.behindBarrier)

  pure def afterDetonation(
    print: Detonation,
    rolled: int,
    creature: AreaCreature,
    saveTotal: int,
  ): AreaCreature = {
    val damage = detonationDamage(print, rolled, saveTotal)
    if (not(detonationReaches(creature))) creature
    else {
      ...creature,
      hitPoints: if (creature.hitPoints > damage) creature.hitPoints - damage else 0,
    }
  }

  pure def objectAfterDetonation(target: AreaObject): AreaObject =
    if (target.flammable and not(target.wornOrCarried)) { ...target, burning: true }
    else target
}
