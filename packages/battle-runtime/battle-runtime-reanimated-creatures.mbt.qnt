// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_REANIMATION
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-creature-reanimation
// UNIT-PROFILE-COVERAGE: verification-owner:focused-mbt spell.invocation-creature-reanimation

module battleRuntimeReanimatedCreaturesMbt {
  import spellCreatureReanimation.* from "../shared-algebras/proofs/rule-core/spell-creature-reanimation"

  // RAW anchor: .references/srd-5.2.1/spells.md, "Animate Dead", from a level 4
  // slot: remains within 10 feet, up to three creatures, orders within 60 feet.
  //
  // The caster is on the tenth turn of the casting, beside the bodies of a
  // Humanoid and a Beast. It finishes the spell, with any number of wrong
  // answers before. From then on, each step is something that the creature
  // whose turn it is does: give orders, strike another creature dead, or end
  // its turn.

  type ReanimationWitnessState = {
    qBattle: Battle,
    qTurnOf: str,
    // Whether the caster still has to finish its casting.
    qCasting: bool,
    qActed: bool,
    qBonusActionSpent: bool,
    qMayAttack: bool,
    qRefused: bool,
  }

  var qState: ReanimationWitnessState

  pure val ANIMATE_DEAD: Reanimation = {
    rangeFeet: 10,
    maxCreatures: 3,
    // The Initiative modifiers of a Skeleton and a Zombie.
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

  pure val OPENING: Battle = [
    joined("caster", 20),
    joined("monster", 10),
    { ...joined("dead humanoid", 4), dead: true },
    { ...joined("dead beast", 3), dead: true, humanoid: false },
  ]

  pure def named(battle: Battle, id: str): Creature =
    battle.select(creature => creature.id == id)[0]

  // Only the monster and the new creatures have attacks in this battle.
  pure def isArmed(creature: Creature): bool = creature.id != "caster"

  pure def witness(battle: Battle, turnOf: str, acted: bool, bonusActionSpent: bool): ReanimationWitnessState = {
    val actor = battle.named(turnOf)
    {
      qBattle: battle,
      qTurnOf: turnOf,
      qCasting: false,
      qActed: acted,
      qBonusActionSpent: bonusActionSpent,
      qMayAttack: isArmed(actor) and not(acted) and not(dodgesByItself(actor)),
      qRefused: false,
    }
  }

  // Bodies have a place in the order, and no turn.
  pure def turnAfter(battle: Battle, id: str): str = {
    val place = battle.indices().fold(0, (found, index) =>
      if (battle[index].id == id) index else found)
    battle.slice(place + 1, battle.length())
      .concat(battle.slice(0, place + 1))
      .select(creature => not(creature.dead))[0]
      .id
  }

  pure val BONES: Made = { id: "skeleton", form: 1, source: OtherRemains, distanceFeet: 5 }
  pure val MORE_BONES: Made = { ...BONES, id: "second skeleton", distanceFeet: 10 }
  pure val CORPSE: Made = { id: "zombie", form: 2, source: OtherRemains, distanceFeet: 10 }
  pure val BODY: Made = { ...CORPSE, source: BodyOf("dead humanoid") }

  pure def madeOf(remains: str): List[Made] =
    if (remains == "bones") [BONES]
    else if (remains == "corpse") [CORPSE]
    else if (remains == "body") [BODY]
    else if (remains == "bones and body") [BONES, BODY]
    else [BONES, MORE_BONES, BODY]

  pure def rollsOf(made: List[Made], bonesRoll: int, corpseRoll: int): List[Roll] =
    [{ form: 1, d20: bonesRoll }, { form: 2, d20: corpseRoll }].select(roll =>
      made.select(creature => creature.form == roll.form).length() > 0)

  // A casting of one creature with something wrong in it.
  pure def faulty(fault: str): Casting = {
    pure def one(made: Made): Casting = {
      summoner: "caster",
      creatures: [made],
      rolls: rollsOf([made], 10, 10),
    }
    val twoZombies = [BODY, { ...BODY, id: "skeleton" }]
    val four = [BONES, MORE_BONES, CORPSE, { ...CORPSE, id: "second zombie" }]
    if (fault == "too far") one({ ...BONES, distanceFeet: 15 })
    else if (fault == "unknown form") one({ ...BONES, form: 3 })
    else if (fault == "taken name") one({ ...BONES, id: "monster" })
    else if (fault == "living body") one({ ...BODY, source: BodyOf("monster") })
    else if (fault == "beast body") one({ ...BODY, source: BodyOf("dead beast") })
    else if (fault == "body as bones") one({ ...BONES, source: BodyOf("dead humanoid") })
    else if (fault == "same body twice")
      { ...one(BODY), creatures: twoZombies, rolls: rollsOf(twoZombies, 10, 10) }
    else if (fault == "too many")
      { ...one(BONES), creatures: four, rolls: rollsOf(four, 10, 10) }
    else { ...one(BONES), rolls: rollsOf([CORPSE], 10, 10) }
  }

  action init = qState' =
    { ...witness(OPENING, "caster", true, false), qCasting: true }

  action doCast = all {
    qState.qCasting,
    nondet remains =
      Set("bones", "corpse", "body", "bones and body", "bones twice and body").oneOf()
    nondet bonesRoll = Set(7, 18).oneOf()
    nondet corpseRoll = Set(6, 12).oneOf()
    val casting: Casting = {
      summoner: "caster",
      creatures: madeOf(remains),
      rolls: rollsOf(madeOf(remains), bonesRoll, corpseRoll),
    }
    all {
      castingIsLegal(qState.qBattle, casting, ANIMATE_DEAD),
      qState' = witness(
        battleAfterCasting(qState.qBattle, casting, ANIMATE_DEAD),
        "caster",
        true,
        false
      ),
    },
  }

  action doCastWrongly = all {
    qState.qCasting,
    nondet fault = Set(
      "too far",
      "unknown form",
      "taken name",
      "living body",
      "beast body",
      "body as bones",
      "same body twice",
      "too many",
      "another form's roll"
    ).oneOf()
    all {
      not(castingIsLegal(qState.qBattle, faulty(fault), ANIMATE_DEAD)),
      qState' = { ...qState, qRefused: true },
    },
  }

  action doOrder = all {
    not(qState.qCasting),
    qState.qTurnOf == "caster",
    not(qState.qBonusActionSpent),
    qState.qBattle.some(creature => takesOrdersFrom(creature, "caster")),
    nondet toSkeleton = Set(true, false).oneOf()
    nondet toSecondSkeleton = Set(true, false).oneOf()
    nondet toZombie = Set(true, false).oneOf()
    nondet distanceFeet = Set(5, 60, 65).oneOf()
    nondet untilComplete = Set(true, false).oneOf()
    val command: Command = {
      summoner: "caster",
      creatures: [
        { chosen: toSkeleton, id: "skeleton" },
        { chosen: toSecondSkeleton, id: "second skeleton" },
        { chosen: toZombie, id: "zombie" },
      ]
        .select(creature => creature.chosen)
        .foldl([], (ordered, creature) =>
          ordered.append({ id: creature.id, distanceFeet: distanceFeet })),
      orders: if (untilComplete) OrdersUntilComplete else OrdersForNextTurn,
    }
    all {
      // The tools take no answer that names nobody.
      command.creatures.length() > 0,
      qState' =
        if (commandIsLegal(qState.qBattle, command, ANIMATE_DEAD))
          witness(battleAfterCommand(qState.qBattle, command), "caster", qState.qActed, true)
        else { ...qState, qRefused: true },
    },
  }

  action doStrikeDead = all {
    qState.qMayAttack,
    val targets = qState.qBattle
      .select(creature => creature.id != qState.qTurnOf and not(creature.dead))
      .foldl(Set(), (names, creature) => names.union(Set(creature.id)))
    all {
      targets.size() > 0,
      nondet target = targets.oneOf()
      qState' = witness(
        qState.qBattle.changed(
          creature => creature.id == target,
          creature => { ...creature, dead: true }
        ),
        qState.qTurnOf,
        true,
        qState.qBonusActionSpent
      ),
    },
  }

  action doEndTurn = all {
    not(qState.qCasting),
    val ended = qState.qBattle.battleAtTurnEnd(qState.qTurnOf)
    val nextId = turnAfter(ended, qState.qTurnOf)
    val started = ended.battleAtTurnStart(nextId)
    // The Dodge action is the creature's action.
    qState' = witness(started, nextId, started.named(nextId).dodging, false),
  }

  action step = any {
    doCast,
    doCastWrongly,
    doOrder,
    doStrikeDead,
    doEndTurn,
  }
}
