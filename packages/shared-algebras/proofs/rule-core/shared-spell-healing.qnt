// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.SUMMONER_HEALING_LINK

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Find Steed", Otherworldly Steed: "Life
//   Bond. When you regain Hit Points from a level 1+ spell, the steed regains
//   the same number of Hit Points if you're within 5 feet of it."
// - .references/srd-5.2.1/playing-the-game.md, "Healing": "if you receive 8 Hit
//   Points of healing and have 14 Hit Points and a Hit Point maximum of 20, you
//   regain 6 Hit Points, not 8."
// - .references/srd-5.2.1/spells.md, "Resilient Sphere": "Nothing—not physical
//   objects, energy, or other spell effects—can pass through the barrier, in or
//   out".
//
// Scope: a summoner and the one creature that shares its healing. How far apart the two are is the table's fact, except
// that a rider is with its mount.

module sharedSpellHealing {
  pure val SHARING_RANGE_FEET = 5

  type HitPoints = { hp: int, maximum: int }

  // Where the Hit Points come from. A cantrip restores none.
  type HealingSource = LeveledSpell | NoSpell

  type SharingPair = {
    summoner: HitPoints,
    creature: HitPoints,
    ridden: bool,
    // A spell's barrier around one of the two keeps them apart.
    barrierBetween: bool,
    // What the summoner regained and the creature may still share.
    owed: int,
  }

  pure def regainedBy(target: HitPoints, amount: int): int = {
    val missing = target.maximum - target.hp
    if (amount < missing) amount else missing
  }

  pure def afterRegaining(target: HitPoints, amount: int): HitPoints =
    { ...target, hp: target.hp + regainedBy(target, amount) }

  // Nothing is asked of a table whose answer changes nothing.
  pure def settledWithoutQuestion(pair: SharingPair): SharingPair =
    if (pair.ridden or regainedBy(pair.creature, pair.owed) == 0) {
      ...pair,
      creature: afterRegaining(pair.creature, pair.owed),
      owed: 0,
    } else pair

  pure def afterSummonerHealed(
    pair: SharingPair, source: HealingSource, amount: int
  ): SharingPair = {
    val healed = { ...pair, summoner: afterRegaining(pair.summoner, amount) }
    match source {
      | NoSpell => healed
      | LeveledSpell => if (pair.barrierBetween) healed else settledWithoutQuestion({
          ...healed,
          owed: pair.owed + regainedBy(pair.summoner, amount),
        })
    }
  }

  pure def shareIsOwed(pair: SharingPair): bool = pair.owed > 0

  pure def afterDistanceReported(pair: SharingPair, distanceFeet: int): SharingPair = {
    ...pair,
    creature: if (distanceFeet <= SHARING_RANGE_FEET)
      afterRegaining(pair.creature, pair.owed)
    else pair.creature,
    owed: 0,
  }
}
