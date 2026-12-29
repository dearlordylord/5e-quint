// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof spell.invocation-creature-reanimation

module spellCreatureReanimationExamples {
  import spellCreatureReanimation.* from "./spell-creature-reanimation"

  // Up to three creatures from remains within 10 feet, ordered within 60.
  pure val RAISING: Reanimation = {
    rangeFeet: 10,
    maxCreatures: 3,
    forms: [
      { remains: Bones, initiativeModifier: 3 },
      { remains: Corpse, initiativeModifier: -2 },
    ],
    ordersWithinFeet: 60,
  }

  pure def joined(id: str, initiative: int): Creature = {
    id: id,
    initiative: initiative,
    humanoid: true,
    dead: false,
    reanimated: false,
    dodging: false,
    control: ActsForItself,
  }

  pure val BATTLE: Battle = [
    joined("caster", 20),
    joined("enemy", 13),
    { ...joined("dead humanoid", 5), dead: true },
    { ...joined("dead beast", 4), dead: true, humanoid: false },
  ]

  pure val SKELETON: Made = { id: "skeleton", form: 1, source: OtherRemains, distanceFeet: 10 }
  pure val ZOMBIE: Made =
    { id: "zombie", form: 2, source: BodyOf("dead humanoid"), distanceFeet: 5 }
  pure val CASTING: Casting = {
    summoner: "caster",
    creatures: [SKELETON, ZOMBIE],
    rolls: [{ form: 1, d20: 10 }, { form: 2, d20: 7 }],
  }

  pure def ids(battle: Battle): List[str] =
    battle.foldl([], (order, creature) => order.append(creature.id))

  pure def named(battle: Battle, id: str): Creature =
    battle.select(creature => creature.id == id)[0]

  // One creature with its form's roll.
  pure def makes(made: Made): Casting =
    { ...CASTING, creatures: [made], rolls: [{ form: made.form, d20: 10 }] }

  pure def isLegal(casting: Casting): bool = castingIsLegal(BATTLE, casting, RAISING)

  pure val AFTER = battleAfterCasting(BATTLE, CASTING, RAISING)

  pure def orders(creatures: List[Commanded], given: Orders): Command =
    { summoner: "caster", creatures: creatures, orders: given }

  run test_creature_reanimation_needs_remains_in_range_and_a_free_name = all {
    assert(isLegal(CASTING)),
    assert(isLegal(makes(SKELETON))),
    assert(not(isLegal(makes({ ...SKELETON, distanceFeet: 11 })))),
    assert(not(isLegal(makes({ ...SKELETON, form: 0 })))),
    assert(not(isLegal(makes({ ...SKELETON, form: 3 })))),
    assert(not(isLegal(makes({ ...SKELETON, id: "enemy" })))),
    assert(not(isLegal(makes({ ...SKELETON, id: "dead beast" })))),
  }

  run test_creature_reanimation_uses_only_a_dead_humanoid_as_a_corpse = all {
    assert(isLegal(makes(ZOMBIE))),
    assert(isLegal(makes({ ...ZOMBIE, source: OtherRemains }))),
    assert(not(isLegal(makes({ ...ZOMBIE, source: BodyOf("enemy") })))),
    assert(not(isLegal(makes({ ...ZOMBIE, source: BodyOf("dead beast") })))),
    assert(not(isLegal(makes({ ...ZOMBIE, source: BodyOf("nobody") })))),
    assert(not(isLegal(makes({ ...SKELETON, source: BodyOf("dead humanoid") })))),
  }

  run test_creature_reanimation_uses_each_body_once = {
    val again = makes({ ...ZOMBIE, id: "second zombie" })
    all {
      assert(not(isLegal({
        ...CASTING,
        creatures: [ZOMBIE, { ...ZOMBIE, id: "second zombie" }],
        rolls: [{ form: 2, d20: 7 }],
      }))),
      assert(AFTER.named("dead humanoid").reanimated),
      assert(not(castingIsLegal(AFTER, again, RAISING))),
    }
  }

  run test_creature_reanimation_makes_no_more_than_the_slot_allows = {
    val second = { ...SKELETON, id: "second skeleton" }
    val third = { ...SKELETON, id: "third skeleton" }
    all {
      assert(isLegal({ ...CASTING, creatures: [SKELETON, second, ZOMBIE] })),
      assert(not(isLegal({ ...CASTING, creatures: [SKELETON, second, third, ZOMBIE] }))),
      assert(not(isLegal({ ...CASTING, creatures: [], rolls: [] }))),
      assert(not(isLegal({ ...CASTING, creatures: [SKELETON, SKELETON, ZOMBIE] }))),
    }
  }

  run test_creature_reanimation_rolls_initiative_once_for_each_form = all {
    assert(not(isLegal({ ...CASTING, rolls: [{ form: 1, d20: 10 }] }))),
    assert(not(isLegal({ ...makes(SKELETON), rolls: CASTING.rolls }))),
    assert(not(isLegal({ ...makes(SKELETON), rolls: [{ form: 2, d20: 10 }] }))),
    assert(not(isLegal({
      ...makes(SKELETON),
      rolls: [{ form: 1, d20: 10 }, { form: 1, d20: 9 }],
    }))),
    // The Skeleton's 13 comes after the enemy that already has it.
    assert(
      ids(AFTER) == ["caster", "enemy", "skeleton", "dead humanoid", "zombie", "dead beast"]
    ),
    assert(AFTER.named("skeleton").initiative == 13),
    assert(AFTER.named("zombie").initiative == 5),
  }

  run test_creature_reanimation_takes_orders_only_from_its_maker = {
    val near = { id: "skeleton", distanceFeet: 60 }
    pure def legal(command: Command): bool = commandIsLegal(AFTER, command, RAISING)
    val dead = AFTER.changed(
      creature => creature.id == "skeleton",
      creature => { ...creature, dead: true }
    )
    all {
      assert(legal(orders([near], OrdersForNextTurn))),
      assert(legal(orders([near, { id: "zombie", distanceFeet: 5 }], OrdersUntilComplete))),
      assert(not(legal(orders([near], NoOrders)))),
      assert(not(legal(orders([], OrdersForNextTurn)))),
      assert(not(legal(orders([near, near], OrdersForNextTurn)))),
      assert(not(legal(orders([{ ...near, distanceFeet: 61 }], OrdersForNextTurn)))),
      assert(not(legal(orders([{ ...near, id: "enemy" }], OrdersForNextTurn)))),
      assert(not(legal({ ...orders([near], OrdersForNextTurn), summoner: "enemy" }))),
      assert(not(commandIsLegal(dead, orders([near], OrdersForNextTurn), RAISING))),
    }
  }

  run test_creature_reanimation_without_orders_dodges = {
    val waiting = AFTER.battleAtTurnStart("skeleton")
    val ordered = AFTER
      .battleAfterCommand(orders([{ id: "skeleton", distanceFeet: 5 }], OrdersForNextTurn))
      .battleAtTurnStart("skeleton")
    all {
      assert(waiting.named("skeleton").dodging),
      assert(not(waiting.named("zombie").dodging)),
      assert(not(ordered.named("skeleton").dodging)),
      assert(not(AFTER.battleAtTurnStart("enemy").named("enemy").dodging)),
    }
  }

  run test_creature_reanimation_orders_end_with_the_turn_or_stand = {
    pure def given(kind: Orders): Orders = AFTER
      .battleAfterCommand(orders([{ id: "skeleton", distanceFeet: 5 }], kind))
      .battleAtTurnEnd("skeleton")
      .named("skeleton")
      .ordersOf()
    val replaced = AFTER
      .battleAfterCommand(orders([{ id: "skeleton", distanceFeet: 5 }], OrdersUntilComplete))
      .battleAfterCommand(orders([{ id: "skeleton", distanceFeet: 5 }], OrdersForNextTurn))
    val another = AFTER
      .battleAfterCommand(orders([{ id: "skeleton", distanceFeet: 5 }], OrdersForNextTurn))
      .battleAtTurnEnd("enemy")
    all {
      assert(given(OrdersForNextTurn) == NoOrders),
      assert(given(OrdersUntilComplete) == OrdersUntilComplete),
      assert(replaced.named("skeleton").ordersOf() == OrdersForNextTurn),
      assert(replaced.named("zombie").ordersOf() == NoOrders),
      assert(another.named("skeleton").ordersOf() == OrdersForNextTurn),
    }
  }
}
