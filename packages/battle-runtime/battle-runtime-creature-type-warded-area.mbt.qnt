// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CREATURE_TYPE_WARDED_AREA

// Replays the ward's core against a battle of its caster, the caster's friend, a
// Fiend and a Beast. The battle starts right after the caster has cast Magic
// Circle against Fiends, or two rounds before that circle ends. One step is one
// act, one attack or one report of the table.
//
// Left out: a second circle, Dispel Magic and Antimagic Field, and a creature
// that can't act. They have runtime tests. The turns of a long casting have their own
// replay, spell-long-casting.mbt.qnt.

module battleRuntimeCreatureTypeWardedAreaMbt {
  import spellCreatureTypeWardedAreaCore.* from "../shared-algebras/proofs/rule-core/spell-creature-type-warded-area-core"

  // In Initiative order.
  pure val ORDER: List[str] = ["caster", "friend", "fiend", "beast"]
  pure val CREATURES: Set[str] = ORDER.indices().map(place => ORDER[place])
  pure val ATTACKERS: Set[str] = Set("fiend", "beast")

  type Hinders = { source: str, target: str }

  var qDirection: str
  var qSlotLevel: int
  var qRounds: int
  // Who the table last said is inside. Nobody once the circle has ended.
  var qInside: Set[str]
  var qActing: str
  var qCanAttack: bool

  // What the battle shows and asks.
  var qRoundsLeft: int
  // Who is offered the save to cross by magic.
  var qBarred: Set[str]
  // Whom each creature can't possess, charm or frighten.
  var qHinders: Set[Hinders]
  // How the last attack was rolled, for as long as nothing else happens.
  var qLastRoll: str

  pure def directionOf(name: str): Direction = if (name == "keepsOut") KeepsOut else KeepsIn

  pure def creatureIn(inside: Set[str], name: str): Creature =
    { ofWardedType: name == "fiend", inside: inside.contains(name) }

  pure def hinders(direction: str, inside: Set[str], source: str, target: str): bool =
    protects(directionOf(direction), creatureIn(inside, source), creatureIn(inside, target))

  action become(
    circle: { direction: str, slotLevel: int, rounds: int, inside: Set[str] },
    acting: str,
    canAttack: bool,
    lastRoll: str
  ): bool = {
    val stands = standsAfterRounds(circle.slotLevel, circle.rounds)
    val inside = if (stands) circle.inside else Set()
    all {
      qDirection' = circle.direction,
      qSlotLevel' = circle.slotLevel,
      qRounds' = circle.rounds,
      qInside' = inside,
      qActing' = acting,
      qCanAttack' = canAttack,
      qRoundsLeft' = if (stands) durationRounds(circle.slotLevel) - circle.rounds else 0,
      qBarred' =
        if (stands)
          CREATURES.filter(name => bars(directionOf(circle.direction), creatureIn(inside, name)))
        else Set(),
      qHinders' =
        if (stands)
          tuples(CREATURES, CREATURES)
            .filter(((source, target)) =>
              source != target and hinders(circle.direction, inside, source, target))
            .map(((source, target)) => { source: source, target: target })
        else Set(),
      qLastRoll' = lastRoll,
    }
  }

  action init = {
    nondet direction = Set("keepsOut", "keepsIn").oneOf()
    nondet slotLevel = Set(3, 5).oneOf()
    nondet late = Set(true, false).oneOf()
    nondet inside = CREATURES.powerset().oneOf()
    become(
      {
        direction: direction,
        slotLevel: slotLevel,
        rounds: if (late) durationRounds(slotLevel) - 2 else 0,
        inside: inside,
      },
      "caster",
      false,
      "none"
    )
  }

  action goOn(inside: Set[str], lastRoll: str): bool =
    become(
      { direction: qDirection, slotLevel: qSlotLevel, rounds: qRounds, inside: inside },
      qActing,
      if (lastRoll == "none") qCanAttack else false,
      lastRoll
    )

  // Creatures walk where the circle lets them, or are pushed over its edge.
  action doReport = {
    nondet inside = CREATURES.powerset().oneOf()
    all {
      qRoundsLeft > 0,
      goOn(inside, "none"),
    }
  }

  action doCross = {
    nondet name = qBarred.oneOf()
    nondet saved = Set(true, false).oneOf()
    val after = creatureAfterCrossing(directionOf(qDirection), creatureIn(qInside, name), Magical, saved)
    goOn(
      if (after.inside) qInside.union(Set(name)) else qInside.exclude(Set(name)),
      "none"
    )
  }

  // An attack that misses, so nobody falls.
  action doAttack = {
    nondet target = CREATURES.exclude(Set(qActing)).oneOf()
    all {
      qCanAttack,
      goOn(
        qInside,
        if (qHinders.contains({ source: qActing, target: target })) "disadvantage" else "normal"
      ),
    }
  }

  // The caster is first in Initiative order, so its turn begins a round.
  action doEndTurn = {
    val place = ORDER.indices().filter(candidate => ORDER[candidate] == qActing).getOnlyElement()
    val following = ORDER[(place + 1) % ORDER.length()]
    become(
      {
        direction: qDirection,
        slotLevel: qSlotLevel,
        rounds: qRounds + (if (following == "caster") 1 else 0),
        inside: qInside,
      },
      following,
      ATTACKERS.contains(following),
      "none"
    )
  }

  action step = any {
    doReport,
    doCross,
    doAttack,
    doEndTurn,
  }
}
