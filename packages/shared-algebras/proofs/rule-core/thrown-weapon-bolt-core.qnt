// UNIT-PROFILE-COVERAGE: qnt-owner magic-item.thrown-weapon-bolt
// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.ITEM.THROWN_WEAPON_BOLT SHEET.ITEM.WEAPON_DAWN_USE

// RAW trace:
// - .references/srd-5.2.1/magic-items.md#Javelin of Lightning: "Each time you
//   make an attack roll with this magic weapon and hit, you can have it deal
//   Lightning damage instead of Piercing damage." "When you throw this weapon at
//   a target no farther than 120 feet from you, you can forgo making a ranged
//   attack roll and instead turn the weapon into a bolt of lightning. This bolt
//   forms a 5-foot-wide Line between you and the target. The target and each
//   other creature in the Line (excluding you) makes a DC 13 Dexterity saving
//   throw, taking 4d6 Lightning damage on a failed save or half as much damage
//   on a successful one. Immediately after dealing this damage, the weapon
//   reappears in your hand. This property can't be used again until the next
//   dawn."
// - .references/srd-5.2.1/playing-the-game.md#Making an Attack: "Pick a target
//   within your attack's range: a creature, an object, or a location."
// - .references/srd-5.2.1/equipment.md#Thrown: "you can draw that weapon as part
//   of the attack".
// - .references/srd-5.2.1/spells.md#Gaseous Form: "The target can't talk or
//   manipulate objects". "Finally, the target can't attack or cast spells."
// - .references/srd-5.2.1/spells.md#Resilient Sphere: "Nothing ... can pass
//   through the barrier, in or out".
// - .references/srd-5.2.1/playing-the-game.md: "Round Down" and "Damage against
//   Multiple Targets": "roll the damage once for all the targets".
// Which throws can become a bolt is ASSUMPTIONS.md A170.
//
// Scope: when a weapon can become a bolt, what the throw costs and leaves, what
// the one roll does to a creature in the Line, the damage types of an ordinary
// hit, and how the owner's copies spend the use and get it back.
module thrownWeaponBoltCore {
  type WeaponPlace =
    | Held
    // On the thrower, with or without a hand free to draw it.
    | Carried(bool)
    | OnGround

  type BoltWeapon = { place: WeaponPlace, boltReady: bool }

  type BoltThrower = {
    // Attacks the Attack action still gives this turn.
    attacksLeft: int,
    // Its own form, or a Wild Shape form that wields the weapon.
    formWieldsWeapon: bool,
    // False in Gaseous Form.
    canAttack: bool,
    insideAntimagic: bool,
  }

  type BoltPrint = {
    targetRangeFeet: int,
    saveDc: int,
    dice: int,
    dieSize: int,
  }

  type ThrownBolt = {
    targetDistanceFeet: int,
    // Each creature in the Line but the thrower. The target can be an object or a
    // location, so there can be none.
    creaturesInLine: int,
    // The total of the one damage roll, or 0 when no creature is there to take it.
    rolled: int,
  }

  type BoltResult =
    | RejectedBolt
    | ResolvedBolt({ thrower: BoltThrower, weapon: BoltWeapon })

  type LineCreature = {
    hitPoints: int,
    insideAntimagic: bool,
    // A Resilient Sphere's barrier is between it and the thrower.
    behindBarrier: bool,
  }

  // What the Character Sheet keeps for the copies of one weapon.
  type OwnedBolts = { copies: int, spent: int, dawns: Set[int] }

  pure def reachesHand(weapon: BoltWeapon): bool =
    match weapon.place {
      | Held => true
      | Carried(handFree) => handFree
      | OnGround => false
    }

  pure def canThrowBolt(thrower: BoltThrower, weapon: BoltWeapon): bool = all {
    weapon.boltReady,
    reachesHand(weapon),
    thrower.attacksLeft >= 1,
    thrower.formWieldsWeapon,
    thrower.canAttack,
    not(thrower.insideAntimagic),
  }

  pure def boltRollQualified(print: BoltPrint, thrown: ThrownBolt): bool =
    if (thrown.creaturesInLine == 0) thrown.rolled == 0
    else thrown.rolled >= print.dice and thrown.rolled <= print.dice * print.dieSize

  // The weapon ends in hand, wherever it started.
  pure def throwBolt(
    thrower: BoltThrower,
    weapon: BoltWeapon,
    print: BoltPrint,
    thrown: ThrownBolt,
  ): BoltResult =
    if (all {
      canThrowBolt(thrower, weapon),
      thrown.targetDistanceFeet <= print.targetRangeFeet,
      thrown.creaturesInLine >= 0,
      boltRollQualified(print, thrown),
    })
      ResolvedBolt({
        thrower: { ...thrower, attacksLeft: thrower.attacksLeft - 1 },
        weapon: { place: Held, boltReady: false },
      })
    else RejectedBolt

  // The item's magic doesn't reach into an Antimagic Field, or past a barrier.
  pure def boltReaches(creature: LineCreature): bool =
    not(creature.insideAntimagic) and not(creature.behindBarrier)

  pure def afterBolt(
    print: BoltPrint,
    rolled: int,
    creature: LineCreature,
    saveTotal: int,
  ): LineCreature = {
    val damage = if (saveTotal >= print.saveDc) rolled / 2 else rolled
    if (not(boltReaches(creature))) creature
    else {
      ...creature,
      hitPoints: if (creature.hitPoints > damage) creature.hitPoints - damage else 0,
    }
  }

  // The magic type stands in for one type of the hit, and is one more choice
  // while neither the wielder nor the target is inside an Antimagic Field.
  pure def hitDamageTypes(
    types: Set[str],
    replaced: str,
    magicType: str,
    magicWorks: bool,
  ): Set[str] =
    if (types.contains(replaced) and magicWorks) types.union(Set(magicType)) else types

  // Copies are alike, so the first ones the battle binds have their use left.
  pure def copyIsReady(owned: OwnedBolts, copy: int): bool =
    copy >= 1 and copy <= owned.copies - owned.spent

  // No dawn comes during a battle, so it never gives a use back.
  pure def afterBattle(owned: OwnedBolts, spentInAll: int): OwnedBolts =
    if (spentInAll >= owned.spent and spentInAll <= owned.copies)
      { ...owned, spent: spentInAll }
    else owned

  // A dawn counts once, so an old one can't give back a use spent after it.
  pure def afterDawn(owned: OwnedBolts, dawn: int): OwnedBolts =
    if (owned.dawns.contains(dawn)) owned
    else { ...owned, spent: 0, dawns: owned.dawns.union(Set(dawn)) }
}
