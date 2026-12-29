// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning

module battleRuntimeSummonedCreaturesMbt {
  import spellCreatureSummoning.* from "../shared-algebras/proofs/rule-core/spell-creature-summoning"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Find Steed": range 30 feet,
  // "the steed is replaced by the new one", and "The steed disappears if it
  // drops to 0 Hit Points or if you die." "Giant Insect": range 60 feet,
  // "an unoccupied space you can see within range", "Concentration, up to 10 minutes", and "The creature disappears when it
  // drops to 0 Hit Points or when the spell ends."
  //
  // Two casters summon steeds and insects in a fight with a monster. Each step
  // is something that the creature whose turn it is does: cast a spell, end its
  // Concentration, strike another creature dead, or end its turn. A summoned
  // creature can strike its own caster, and then disappears on its own turn.

  pure val MONSTER = "monster"
  pure val CASTERS = Set("first caster", "second caster")
  // Both casters use the same names, for steeds and insects, so one can ask for
  // a name that is taken.
  pure val SUMMONED = Set("summoned", "second summoned")

  type SummoningWitnessState = {
    qBattle: Battle,
    qTurnOf: str,
    qActed: bool,
    qRefused: bool,
    qConcentrating: Set[str],
  }

  var qState: SummoningWitnessState

  pure val FIND_STEED: Summoning = {
    rangeFeet: 30,
    needsSight: false,
    forms: 3,
    departure: {
      atZeroHitPoints: true,
      whenSummonerDies: true,
      whenSummonedAgain: true,
      whenSpellEnds: false,
    },
  }

  pure val GIANT_INSECT: Summoning = {
    rangeFeet: 60,
    needsSight: true,
    forms: 3,
    departure: {
      atZeroHitPoints: true,
      whenSummonerDies: false,
      whenSummonedAgain: false,
      whenSpellEnds: true,
    },
  }

  // Death ends a caster's Concentration, and casting the spell again does.
  pure def battleAfterConcentrationEnds(battle: Battle, casters: Set[str]): Battle =
    battleWithoutLeavingCreatures(
      casters.fold(battle, (after, caster) => battleAfterSpellEnds(after, caster, "giant insect"))
    )

  pure def joined(id: str, initiative: int): Creature =
    { id: id, initiative: initiative, dead: false, spellLasts: false, origin: JoinedByItself }

  pure def has(battle: Battle, id: str): bool =
    battle.select(creature => creature.id == id).length() > 0

  pure def struckDead(battle: Battle, id: str): Battle =
    battle.foldl([], (order, creature) =>
      order.append(if (creature.id == id) { ...creature, dead: true } else creature))

  // Whose turn comes after this creature's: the next one in the order before
  // anybody left it that is still in the battle and alive.
  pure def turnAfter(order: Battle, remaining: Battle, id: str): str = {
    val place = order.indices().fold(0, (found, index) =>
      if (order[index].id == id) index else found)
    val later = order.slice(place + 1, order.length()).concat(order.slice(0, place + 1))
    later.select(creature => remaining.has(creature.id) and not(isDead(remaining, creature.id)))[0].id
  }

  action init = qState' = {
    qBattle: [joined("first caster", 20), joined(MONSTER, 10), joined("second caster", 9)],
    qTurnOf: "first caster",
    qActed: false,
    qRefused: false,
    qConcentrating: Set(),
  }

  action doCast = all {
    CASTERS.contains(qState.qTurnOf),
    not(qState.qActed),
    nondet insect = Set(true, false).oneOf()
    nondet creature = SUMMONED.oneOf()
    nondet form = Set(1, 2, 3, 4).oneOf()
    nondet distanceFeet = Set(5, 30, 35, 60, 65).oneOf()
    nondet seen = Set(true, false).oneOf()
    val summoning = if (insect) GIANT_INSECT else FIND_STEED
    val casting: Casting = {
      summoner: qState.qTurnOf,
      spell: if (insect) "giant insect" else "find steed",
      creature: creature,
      form: form,
      distanceFeet: distanceFeet,
      seen: seen,
    }
    val legal = castingIsLegal(qState.qBattle, casting, summoning)
    // An earlier insect of this caster goes with the Concentration on it.
    val before =
      if (insect) battleAfterConcentrationEnds(qState.qBattle, Set(casting.summoner))
      else qState.qBattle
    qState' = {
      ...qState,
      qActed: legal,
      qRefused: not(legal),
      qBattle:
        if (legal) battleAfterCasting(before, casting, summoning) else qState.qBattle,
      qConcentrating:
        if (legal and insect) qState.qConcentrating.union(Set(casting.summoner))
        else qState.qConcentrating,
    },
  }

  action doEndConcentration = all {
    qState.qConcentrating.contains(qState.qTurnOf),
    qState' = {
      ...qState,
      qRefused: false,
      qBattle: battleAfterConcentrationEnds(qState.qBattle, Set(qState.qTurnOf)),
      qConcentrating: qState.qConcentrating.exclude(Set(qState.qTurnOf)),
    },
  }

  action doStrikeDead = all {
    not(CASTERS.contains(qState.qTurnOf)),
    not(qState.qActed),
    val targets = CASTERS.union(SUMMONED).filter(id => all {
      id != qState.qTurnOf,
      qState.qBattle.has(id),
      not(isDead(qState.qBattle, id)),
    })
    all {
      targets.size() > 0,
      nondet target = targets.oneOf()
      val after =
        battleAfterConcentrationEnds(
          struckDead(qState.qBattle, target),
          qState.qConcentrating.intersect(Set(target))
        )
      val stays = after.has(qState.qTurnOf)
      qState' = {
        qBattle: after,
        qTurnOf:
          if (stays) qState.qTurnOf else turnAfter(qState.qBattle, after, qState.qTurnOf),
        qActed: stays,
        qRefused: false,
        qConcentrating: qState.qConcentrating.exclude(Set(target)),
      },
    },
  }

  action doEndTurn = qState' = {
    ...qState,
    qTurnOf: turnAfter(qState.qBattle, qState.qBattle, qState.qTurnOf),
    qActed: false,
    qRefused: false,
  }

  action step = any {
    doCast,
    doEndConcentration,
    doStrikeDead,
    doEndTurn,
  }
}
