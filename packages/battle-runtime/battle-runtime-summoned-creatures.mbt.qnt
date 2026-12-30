// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-summoning

module battleRuntimeSummonedCreaturesMbt {
  import spellCreatureSummoning.* from "../shared-algebras/proofs/rule-core/spell-creature-summoning"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Find Steed": range 30 feet,
  // "the steed is replaced by the new one", and "The steed disappears if it
  // drops to 0 Hit Points or if you die."
  //
  // Two casters summon steeds in a fight with a monster. Each step is something
  // that the creature whose turn it is does: cast the spell, strike another
  // creature dead, or end its turn. A steed can strike its own caster, and then
  // disappears on its own turn.

  pure val MONSTER = "monster"
  pure val CASTERS = Set("first caster", "second caster")
  // Both casters use the same names, so one can ask for the other's steed's.
  pure val STEEDS = Set("steed", "second steed")

  type SummoningWitnessState = {
    qBattle: Battle,
    qTurnOf: str,
    qActed: bool,
    qRefused: bool,
  }

  var qState: SummoningWitnessState

  pure val FIND_STEED: Summoning = {
    rangeFeet: 30,
    forms: 3,
    departure: {
      atZeroHitPoints: true,
      whenSummonerDies: true,
      whenSummonedAgain: true,
      whenSpellEnds: false,
    },
  }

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
  }

  action doCast = all {
    CASTERS.contains(qState.qTurnOf),
    not(qState.qActed),
    nondet creature = STEEDS.oneOf()
    nondet form = Set(1, 2, 3, 4).oneOf()
    nondet distanceFeet = Set(5, 30, 35).oneOf()
    val casting: Casting = {
      summoner: qState.qTurnOf,
      spell: "find steed",
      creature: creature,
      form: form,
      distanceFeet: distanceFeet,
    }
    val legal = castingIsLegal(qState.qBattle, casting, FIND_STEED)
    qState' = {
      ...qState,
      qActed: legal,
      qRefused: not(legal),
      qBattle:
        if (legal) battleAfterCasting(qState.qBattle, casting, FIND_STEED) else qState.qBattle,
    },
  }

  action doStrikeDead = all {
    not(CASTERS.contains(qState.qTurnOf)),
    not(qState.qActed),
    val targets = CASTERS.union(STEEDS).filter(id => all {
      id != qState.qTurnOf,
      qState.qBattle.has(id),
      not(isDead(qState.qBattle, id)),
    })
    all {
      targets.size() > 0,
      nondet target = targets.oneOf()
      val after = battleWithoutLeavingCreatures(struckDead(qState.qBattle, target))
      val stays = after.has(qState.qTurnOf)
      qState' = {
        qBattle: after,
        qTurnOf:
          if (stays) qState.qTurnOf else turnAfter(qState.qBattle, after, qState.qTurnOf),
        qActed: stays,
        qRefused: false,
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
    doStrikeDead,
    doEndTurn,
  }
}
