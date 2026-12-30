// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Find Steed": "You summon an otherworldly
//   being that appears as a loyal steed in an unoccupied space of your choice
//   within range. ... If you already have a steed from this spell, the steed is
//   replaced by the new one. ... In combat, it shares your Initiative count
//   ... The steed disappears if it drops to 0 Hit Points or if you die."
// - .references/srd-5.2.1/spells.md, "Giant Insect": "The creature disappears
//   when it drops to 0 Hit Points or when the spell ends." It appears "in an
//   unoccupied space you can see within range".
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
    whenSpellEnds: bool,
  }

  // `needsSight` is whether the spell says that the summoner sees the space.
  type Summoning = { rangeFeet: int, needsSight: bool, forms: int, departure: Departure }

  type Origin =
    | JoinedByItself
    | SummonedBy({ summoner: str, spell: str, departure: Departure })

  // `dead` is what a creature is at 0 Hit Points that has no Death Saving Throws.
  // `spellLasts` is whether the spell that brought it is still on it, which an
  // Instantaneous spell never is.
  type Creature = { id: str, initiative: int, dead: bool, spellLasts: bool, origin: Origin }

  // The creatures of the battle in Initiative order.
  type Battle = List[Creature]

  type Casting = {
    summoner: str,
    spell: str,
    creature: str,
    form: int,
    distanceFeet: int,
    seen: bool,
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
    summoning.needsSight implies casting.seen,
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
            spellLasts: summoning.departure.whenSpellEnds,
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
          summoning.departure.whenSpellEnds and not(creature.spellLasts),
        }
    }

  // The summoner's spell ends on what it brought: its Concentration ended, its
  // time ran out, or it was dispelled.
  pure def battleAfterSpellEnds(battle: Battle, summoner: str, spell: str): Battle =
    battle.foldl([], (order, creature) =>
      order.append(match creature.origin {
        | JoinedByItself => creature
        | SummonedBy(summoning) =>
            if (summoning.summoner == summoner and summoning.spell == spell)
              { ...creature, spellLasts: false }
            else creature
      })
    )

  pure def battleWithoutLeavingCreatures(battle: Battle): Battle =
    battle.without(creature => isLeaving(battle, creature))
}
