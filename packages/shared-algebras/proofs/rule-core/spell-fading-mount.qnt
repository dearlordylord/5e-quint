// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-summoning

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Phantom Steed": "For the duration, you or
//   a creature you choose can ride the steed. ... When the spell ends, the steed
//   gradually fades, giving the rider 1 minute to dismount. The spell ends early
//   if the steed takes any damage."
// - .references/srd-5.2.1/playing-the-game.md, "Controlling a Mount": "The
//   Initiative of a controlled mount changes to match yours when you mount it."
//
// Scope: a mount that a spell brings into the battle on an Initiative count of
// its own: its place in the order, its turns, who can mount it, and how long it stays.
// That it rolls that Initiative, keeps its rider's count afterwards, and has
// one turn of its own a round are readings (ASSUMPTIONS.md A223). What a rider
// does on its mount is mounted-combat.qnt's.

module spellFadingMount {
  // A minute, in rounds.
  pure val FADE_ROUNDS = 10

  type Place = { id: str, count: int }

  // The creatures of the battle in Initiative order.
  type Order = List[Place]

  type Stay =
    // The spell lasts for this many more starts of a round.
    | Lasting(int)
    | Fading(int)
    | Gone

  pure def without(order: Order, id: str): Order =
    order.select(place => place.id != id)

  // It rolls as it appears, and follows those that it ties with.
  pure def orderAfterAppearing(order: Order, id: str, count: int): Order =
    order.select(place => place.count >= count)
      .append({ id: id, count: count })
      .concat(order.select(place => place.count < count))

  pure def placeOf(order: Order, id: str): int =
    order.indices().fold(-1, (found, index) =>
      if (order[index].id == id) index else found)

  // Directly after its rider.
  pure def orderAfterMounting(order: Order, rider: str, mount: str): Order =
    order.without(mount).foldl([], (placed, place) =>
      if (place.id == rider) placed.append(place).append({ id: mount, count: place.count })
      else placed.append(place))

  // What the mount has had of its turn when its own place in the round comes.
  // `placePassed`: that place came once already before a rider moved it.
  type MountsTurn =
    | NotMounted
    | WithRider({ used: bool, placePassed: bool })

  // "A controlled mount can move and act even on the turn that you mount it",
  // also when it had a turn before in the round. Mounted again in the same turn
  // it goes on with what it had left.
  pure def turnWhenMounted(turn: MountsTurn, order: Order, rider: str, mount: str): MountsTurn =
    match turn {
      | WithRider(_) => turn
      | NotMounted => WithRider({
          used: false,
          placePassed: placeOf(order, mount) < placeOf(order, rider),
        })
    }

  pure def turnWhenDirected(turn: MountsTurn): MountsTurn =
    match turn {
      | WithRider(had) => WithRider({ ...had, used: true })
      | NotMounted => NotMounted
    }

  pure def canBeDirected(turn: MountsTurn): bool =
    match turn {
      | WithRider(had) => not(had.used)
      | NotMounted => false
    }

  // One turn of its own a round, and none after a turn that its rider directed
  // or could have directed to the end.
  pure def hasTurnOfItsOwn(turn: MountsTurn, isRidden: bool): bool =
    match turn {
      | WithRider(had) => not(had.used or had.placePassed or isRidden)
      | NotMounted => true
    }

  // "You or a creature you choose", for as long as the spell lasts.
  pure def takesNewRider(stay: Stay, isSummoner: bool, isChosen: bool): bool =
    match stay {
      | Lasting(_) => isSummoner or isChosen
      | Fading(_) => false
      | Gone => false
    }

  pure def isInBattle(stay: Stay): bool = stay != Gone

  // Dispelled, for example. A mount that fades already goes on fading.
  pure def afterSpellEnds(stay: Stay): Stay =
    match stay {
      | Lasting(_) => Fading(FADE_ROUNDS)
      | Fading(_) => stay
      | Gone => Gone
    }

  pure def afterDamage(stay: Stay, damage: int): Stay =
    if (damage > 0) afterSpellEnds(stay) else stay

  pure def afterRoundStarts(stay: Stay): Stay =
    match stay {
      | Lasting(rounds) => if (rounds <= 1) afterSpellEnds(stay) else Lasting(rounds - 1)
      | Fading(rounds) => if (rounds <= 1) Gone else Fading(rounds - 1)
      | Gone => Gone
    }
}
