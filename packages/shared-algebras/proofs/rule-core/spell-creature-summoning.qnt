// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Find Steed": "You summon an otherworldly
//   being that appears as a loyal steed in an unoccupied space of your choice
//   within range. ... If you already have a steed from this spell, the steed is
//   replaced by the new one. ... In combat, it shares your Initiative count
//   ... The steed disappears if it drops to 0 Hit Points or if you die."
//
// Scope: which creatures a summoning spell leaves in the battle, and in what
// Initiative order. The summoned creature's turn comes directly after its
// summoner's (ASSUMPTIONS.md A215). Whether its space is unoccupied is the
// table's fact. The numbers of its Stat Block, its attacks and the casting's
// cost are other owners'.

module spellCreatureSummoning {
  type Departure = {
    atZeroHitPoints: bool,
    whenSummonerDies: bool,
    whenSummonedAgain: bool,
  }

  type Summoning = { rangeFeet: int, forms: int, departure: Departure }

  type Origin =
    | JoinedByItself
    | SummonedBy({ summoner: str, spell: str, departure: Departure })

  // `dead` is what a creature is at 0 Hit Points that has no Death Saving Throws.
  type Creature = { id: str, initiative: int, dead: bool, origin: Origin }

  // The creatures of the battle in Initiative order.
  type Battle = List[Creature]

  type Casting = {
    summoner: str,
    spell: str,
    creature: str,
    form: int,
    distanceFeet: int,
  }

  pure def without(battle: Battle, leaves: (Creature) => bool): Battle =
    battle.select(creature => not(leaves(creature)))

  pure def isReplacedBy(creature: Creature, casting: Casting): bool =
    match creature.origin {
      | JoinedByItself => false
      | SummonedBy(earlier) => all {
          earlier.departure.whenSummonedAgain,
          earlier.summoner == casting.summoner,
          earlier.spell == casting.spell,
        }
    }

  pure def castingIsLegal(battle: Battle, casting: Casting, summoning: Summoning): bool = all {
    casting.form >= 1,
    casting.form <= summoning.forms,
    casting.distanceFeet <= summoning.rangeFeet,
    not(
      battle
        .without(creature => isReplacedBy(creature, casting))
        .select(creature => creature.id == casting.creature)
        .length() > 0
    ),
  }

  // The new creature stands directly after its summoner, on the same count.
  pure def battleAfterCasting(battle: Battle, casting: Casting, summoning: Summoning): Battle =
    battle
      .without(creature => isReplacedBy(creature, casting))
      .foldl([], (order, creature) =>
        if (creature.id == casting.summoner)
          order.append(creature).append({
            id: casting.creature,
            initiative: creature.initiative,
            dead: false,
            origin: SummonedBy({
              summoner: casting.summoner,
              spell: casting.spell,
              departure: summoning.departure,
            }),
          })
        else order.append(creature)
      )

  pure def isDead(battle: Battle, id: str): bool =
    battle.select(creature => creature.id == id and creature.dead).length() > 0

  pure def isLeaving(battle: Battle, creature: Creature): bool =
    match creature.origin {
      | JoinedByItself => false
      | SummonedBy(summoning) => or {
          summoning.departure.atZeroHitPoints and creature.dead,
          summoning.departure.whenSummonerDies and isDead(battle, summoning.summoner),
        }
    }

  pure def battleWithoutLeavingCreatures(battle: Battle): Battle =
    battle.without(creature => isLeaving(battle, creature))
}
