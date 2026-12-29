// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-reanimation

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Animate Dead": "Choose a pile of bones or
//   a corpse of a Medium or Small Humanoid within range. The target becomes an
//   Undead creature: a Skeleton if you chose bones or a Zombie if you chose a
//   corpse ... you can take a Bonus Action to mentally command any creature you
//   made with this spell if the creature is within 60 feet of you (if you
//   control multiple creatures, you can command any of them at the same time,
//   issuing the same command to each one). You decide what action the creature
//   will take and where it will move on its next turn, or you can issue a
//   general command ... If you issue no commands, the creature takes the Dodge
//   action and moves only to avoid harm. Once given an order, the creature
//   continues to follow it until its task is complete. ... Each of the creatures
//   must come from a different corpse or pile of bones."
// - .references/srd-5.2.1/playing-the-game.md, "Initiative": a group of
//   identical creatures makes a single roll.
//
// Scope: which castings are legal, where the new creatures stand in the
// Initiative order, whose orders they have, and what a creature without orders
// does on its turn (ASSUMPTIONS.md A216). Whether other remains lie in range is
// the table's fact. The Stat Blocks' numbers, their attacks and the casting's
// cost are other owners'.

module spellCreatureReanimation {
  type Remains = Bones | Corpse
  // What a creature is made from: remains that only the table knows of, or the
  // body of a creature of the battle.
  type Source = OtherRemains | BodyOf(str)

  type Form = { remains: Remains, initiativeModifier: int }
  type Reanimation = {
    rangeFeet: int,
    maxCreatures: int,
    forms: List[Form],
    ordersWithinFeet: int,
  }

  type Orders = NoOrders | OrdersForNextTurn | OrdersUntilComplete
  type Control = ActsForItself | MadeBy({ summoner: str, orders: Orders })

  // `humanoid` is a Medium or Small Humanoid. `reanimated` is a dead creature
  // whose body has become another one.
  type Creature = {
    id: str,
    initiative: int,
    humanoid: bool,
    dead: bool,
    reanimated: bool,
    dodging: bool,
    control: Control,
  }

  // The creatures of the battle in Initiative order.
  type Battle = List[Creature]

  // Forms count from 1.
  type Made = { id: str, form: int, source: Source, distanceFeet: int }
  type Roll = { form: int, d20: int }
  type Casting = { summoner: str, creatures: List[Made], rolls: List[Roll] }

  type Commanded = { id: str, distanceFeet: int }
  type Command = { summoner: str, creatures: List[Commanded], orders: Orders }

  pure def some(battle: Battle, holds: (Creature) => bool): bool =
    battle.select(creature => holds(creature)).length() > 0

  pure def changed(
    battle: Battle,
    changes: (Creature) => bool,
    change: (Creature) => Creature
  ): Battle =
    battle.foldl([], (order, creature) =>
      order.append(if (changes(creature)) change(creature) else creature))

  // Which bodies of the battle are a corpse the spell can use.
  pure def isUsableBody(creature: Creature): bool = all {
    creature.dead,
    creature.humanoid,
    not(creature.reanimated),
  }

  pure def sourceIsLegal(battle: Battle, form: Form, source: Source): bool =
    match source {
      | OtherRemains => true
      | BodyOf(id) => all {
          form.remains == Corpse,
          battle.some(creature => creature.id == id and isUsableBody(creature)),
        }
    }

  pure def madeIsLegal(battle: Battle, made: Made, reanimation: Reanimation): bool = and {
    made.form >= 1,
    made.form <= reanimation.forms.length(),
    made.distanceFeet <= reanimation.rangeFeet,
    not(battle.some(creature => creature.id == made.id)),
    sourceIsLegal(battle, reanimation.forms[made.form - 1], made.source),
  }

  pure def bodiesOf(creatures: List[Made]): List[str] =
    creatures.foldl([], (bodies, made) =>
      match made.source {
        | OtherRemains => bodies
        | BodyOf(id) => bodies.append(id)
      })

  pure def namesOf(creatures: List[Made]): List[str] =
    creatures.foldl([], (names, made) => names.append(made.id))

  pure def areDistinct(names: List[str]): bool =
    names.foldl(Set(), (found, name) => found.union(Set(name))).size() == names.length()

  pure def countOfForm(rolls: List[Roll], form: int): int =
    rolls.select(roll => roll.form == form).length()

  // One roll for each form among the new creatures, and none for another.
  pure def rollsAreLegal(casting: Casting): bool = {
    val made = casting.creatures.foldl(Set(), (forms, creature) =>
      forms.union(Set(creature.form)))
    and {
      casting.rolls.length() == made.size(),
      made.forall(form => countOfForm(casting.rolls, form) == 1),
    }
  }

  pure def castingIsLegal(battle: Battle, casting: Casting, reanimation: Reanimation): bool = and {
    casting.creatures.length() >= 1,
    casting.creatures.length() <= reanimation.maxCreatures,
    casting.creatures.select(made => not(madeIsLegal(battle, made, reanimation))).length() == 0,
    areDistinct(bodiesOf(casting.creatures)),
    areDistinct(namesOf(casting.creatures)),
    rollsAreLegal(casting),
  }

  // A new creature stands after those with its count or a higher one.
  pure def withNewCreature(battle: Battle, joining: Creature): Battle =
    battle.select(creature => creature.initiative >= joining.initiative)
      .append(joining)
      .concat(battle.select(creature => creature.initiative < joining.initiative))

  pure def battleAfterCasting(battle: Battle, casting: Casting, reanimation: Reanimation): Battle = {
    val bodies = bodiesOf(casting.creatures)
    val withCreatures = casting.creatures.foldl(battle, (order, made) =>
      order.withNewCreature({
        id: made.id,
        initiative:
          casting.rolls.select(roll => roll.form == made.form)[0].d20
            + reanimation.forms[made.form - 1].initiativeModifier,
        humanoid: false,
        dead: false,
        reanimated: false,
        dodging: false,
        control: MadeBy({ summoner: casting.summoner, orders: NoOrders }),
      }))
    withCreatures.changed(
      creature => bodies.select(id => id == creature.id).length() > 0,
      creature => { ...creature, reanimated: true }
    )
  }

  pure def ordersOf(creature: Creature): Orders =
    match creature.control {
      | ActsForItself => OrdersUntilComplete
      | MadeBy(made) => made.orders
    }

  pure def withOrders(creature: Creature, orders: Orders): Creature =
    match creature.control {
      | ActsForItself => creature
      | MadeBy(made) => { ...creature, control: MadeBy({ ...made, orders: orders }) }
    }

  // Whom a creature can give orders: what it made, while that lives.
  pure def takesOrdersFrom(creature: Creature, summoner: str): bool =
    match creature.control {
      | ActsForItself => false
      | MadeBy(made) => made.summoner == summoner and not(creature.dead)
    }

  pure def commandIsLegal(battle: Battle, command: Command, reanimation: Reanimation): bool = and {
    command.orders != NoOrders,
    command.creatures.length() >= 1,
    areDistinct(command.creatures.foldl([], (names, commanded) => names.append(commanded.id))),
    command.creatures.select(commanded => not(and {
      commanded.distanceFeet <= reanimation.ordersWithinFeet,
      battle.some(creature =>
        creature.id == commanded.id and takesOrdersFrom(creature, command.summoner)),
    })).length() == 0,
  }

  pure def battleAfterCommand(battle: Battle, command: Command): Battle =
    battle.changed(
      creature => command.creatures.select(commanded => commanded.id == creature.id).length() > 0,
      creature => creature.withOrders(command.orders)
    )

  // A creature that waits for orders takes the Dodge action as its turn starts.
  pure def dodgesByItself(creature: Creature): bool = ordersOf(creature) == NoOrders

  pure def battleAtTurnStart(battle: Battle, id: str): Battle =
    battle.changed(
      creature => creature.id == id,
      creature => { ...creature, dodging: dodgesByItself(creature) }
    )

  // Orders for the creature's next turn end with that turn.
  pure def battleAtTurnEnd(battle: Battle, id: str): Battle =
    battle.changed(
      creature => creature.id == id and ordersOf(creature) == OrdersForNextTurn,
      creature => creature.withOrders(NoOrders)
    )
}
