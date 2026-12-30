// -*- mode: Bluespec; -*-

// Burning Hands hurts a creature that concentrates on Bless, the one that may
// have that Bless, and a bystander. When must somebody order the damages, who is
// asked, and what does each creature then save with?
//
// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md:1297, "Simultaneous Effects": "If
//   two or more things happen at the same time on a turn, the person at the game
//   table—player or GM—whose turn it is decides the order in which those things
//   happen."
// - .references/srd-5.2.1/rules-glossary.md:457, "Concentration": "If you take
//   damage, you must succeed on a Constitution saving throw to maintain
//   Concentration. The DC equals 10 or half the damage taken (round down),
//   whichever number is higher, up to a maximum DC of 30."
// - .references/srd-5.2.1/rules-glossary.md:459: "Your Concentration ends if you
//   have the Incapacitated condition or you die."
// - .references/srd-5.2.1/spells.md:810, "Bless": "Whenever a target makes an
//   attack roll or a saving throw before the spell ends, the target adds 1d4".
// - ASSUMPTIONS.md A172: each creature is damaged on what the damage before it
//   left, and what it owes belongs to its own damage.
//
// The order can change only one thing here: whether the Bless is still there when
// its holder saves. So it is asked if the damage can end the blesser's
// Concentration and the holder owes a save. An order that changes nothing isn't
// asked. The bystander is linked to nobody and is never named.
//
// Out of scope: Warding Bond, Protection from Energy and Relentless Endurance,
// which battle-runtime-damage-to-several-creatures.mbt.qnt has.
module battleRuntimeDamageOrderMbt {
  import battleRuntimeLinkedDefenseDamageShare.* from "./battle-runtime-linked-defense-damage-share"

  type Who = Blesser | Holder | Bystander
  type Hit = { who: Who, damage: int }

  type Question =
    | Strike
    | Order
    | SaveDue({ who: Who, dc: int, addsDie: bool })
    | StrikeOver

  type Table = {
    blesserHitPoints: int,
    holderHitPoints: int,
    bystanderHitPoints: int,
    // The blesser concentrates on Bless. It may cover the holder or only others.
    blesserConcentrates: bool,
    coversHolder: bool,
    holderConcentrates: bool,
  }

  type Scene = { table: Table, due: List[Hit], question: Question }

  var qScene: Scene

  pure def hitPoints(table: Table, who: Who): int =
    match who {
      | Blesser => table.blesserHitPoints
      | Holder => table.holderHitPoints
      | Bystander => table.bystanderHitPoints
    }

  pure def concentrates(table: Table, who: Who): bool =
    match who {
      | Blesser => table.blesserConcentrates
      | Holder => table.holderConcentrates
      | Bystander => false
    }

  // A creature that drops is Incapacitated: no save can keep its spell.
  pure def owesSave(table: Table, hit: Hit): bool =
    concentrates(table, hit.who)
      and hit.damage > 0
      and hit.damage < hitPoints(table, hit.who)

  pure def saveFor(table: Table, hit: Hit): { who: Who, dc: int, addsDie: bool } = {
    who: hit.who,
    dc: if (hit.damage / 2 > 10) hit.damage / 2 else 10,
    addsDie: hit.who == Holder and table.blesserConcentrates and table.coversHolder,
  }

  pure def afterHit(table: Table, hit: Hit, keepsSpell: bool): Table = {
    val left = hitPointsAfterLinkedDamage(hitPoints(table, hit.who), hit.damage)
    val still = concentrates(table, hit.who) and keepsSpell and left > 0
    match hit.who {
      | Blesser => { ...table, blesserHitPoints: left, blesserConcentrates: still }
      | Holder => { ...table, holderHitPoints: left, holderConcentrates: still }
      | Bystander => { ...table, bystanderHitPoints: left }
    }
  }

  // Whether the blesser's part can change the holder's.
  pure def orderMatters(table: Table, onBlesser: int, onHolder: int): bool =
    table.blesserConcentrates
      and table.coversHolder
      and onBlesser > 0
      and owesSave(table, { who: Holder, damage: onHolder })

  // Deals the damage that asks nothing, up to the next question.
  pure def upToQuestion(table: Table, due: List[Hit]): Scene = {
    val settled = [1, 2, 3].foldl({ table: table, due: due }, (now, _) =>
      if (now.due.length() == 0 or owesSave(now.table, now.due[0])) now
      else {
        table: afterHit(now.table, now.due[0], true),
        due: now.due.tail(),
      }
    )
    {
      table: settled.table,
      due: settled.due,
      question:
        if (settled.due.length() == 0) StrikeOver
        else SaveDue(saveFor(settled.table, settled.due[0])),
    }
  }

  pure def struck(table: Table, listed: List[Hit]): Scene = {
    def on = (who) =>
      listed.foldl(0, (sum, hit) => if (hit.who == who) sum + hit.damage else sum)
    if (orderMatters(table, on(Blesser), on(Holder)))
      { table: table, due: listed, question: Order }
    else upToQuestion(table, listed)
  }

  // Where the bystander stands in the order can't matter: it asks nothing.
  pure def ordered(scene: Scene, blesserFirst: bool): Scene = {
    def takenBy = (who) => scene.due.select(hit => hit.who == who)
    upToQuestion(
      scene.table,
      (if (blesserFirst) takenBy(Blesser).concat(takenBy(Holder))
      else takenBy(Holder).concat(takenBy(Blesser))).concat(takenBy(Bystander))
    )
  }

  pure def saved(scene: Scene, succeeded: bool): Scene =
    upToQuestion(
      afterHit(scene.table, scene.due[0], succeeded),
      scene.due.tail()
    )

  pure def listing(place: int): List[Who] =
    if (place == 0) [Blesser, Holder, Bystander]
    else if (place == 1) [Blesser, Bystander, Holder]
    else if (place == 2) [Holder, Blesser, Bystander]
    else if (place == 3) [Holder, Bystander, Blesser]
    else if (place == 4) [Bystander, Blesser, Holder]
    else [Bystander, Holder, Blesser]

  action init = {
    nondet blesserHitPoints = 1.to(24).oneOf()
    nondet holderHitPoints = 1.to(24).oneOf()
    nondet blesserConcentrates = Set(true, false).oneOf()
    nondet coversHolder = Set(true, false).oneOf()
    nondet holderConcentrates = Set(true, false).oneOf()
    qScene' = {
      table: {
        blesserHitPoints: blesserHitPoints,
        holderHitPoints: holderHitPoints,
        bystanderHitPoints: 40,
        blesserConcentrates: blesserConcentrates,
        coversHolder: blesserConcentrates and coversHolder,
        holderConcentrates: holderConcentrates,
      },
      due: [],
      question: Strike,
    }
  }

  // 3d6, half on a success. The table lists the creatures in any order.
  action doBurningHands = all {
    qScene.question == Strike,
    nondet place = 0.to(5).oneOf()
    nondet blesserSaves = Set(true, false).oneOf()
    nondet holderSaves = Set(true, false).oneOf()
    nondet roll = 3.to(18).oneOf()
    def taken = (who) => match who {
      | Blesser => if (blesserSaves) roll / 2 else roll
      | Holder => if (holderSaves) roll / 2 else roll
      | Bystander => roll
    }
    qScene' = struck(
      qScene.table,
      listing(place).foldl([], (hits, who) =>
        hits.append({ who: who, damage: taken(who) }))
    ),
  }

  action doAnswerOrder = all {
    qScene.question == Order,
    nondet blesserFirst = Set(true, false).oneOf()
    qScene' = ordered(qScene, blesserFirst),
  }

  action doAnswerSave = all {
    match qScene.question {
      | SaveDue(_) => true
      | _ => false
    },
    nondet succeeded = Set(true, false).oneOf()
    qScene' = saved(qScene, succeeded),
  }

  action doNextScene = all {
    qScene.question == StrikeOver,
    init,
  }

  action step = any {
    doBurningHands,
    doAnswerOrder,
    doAnswerSave,
    doNextScene,
  }

  // Expected from the rules, before any Runtime ran.
  pure def table(
    blesserHitPoints: int, coversHolder: bool, holderConcentrates: bool
  ): Table = {
    blesserHitPoints: blesserHitPoints,
    holderHitPoints: 24,
    bystanderHitPoints: 40,
    blesserConcentrates: true,
    coversHolder: coversHolder,
    holderConcentrates: holderConcentrates,
  }

  pure val both = [
    { who: Holder, damage: 8 }, { who: Bystander, damage: 8 }, { who: Blesser, damage: 8 }
  ]

  run test_the_order_decides_about_the_die = {
    val asked = struck(table(24, true, true), both)
    val blesserFirst = ordered(asked, true)
    all {
      assert(asked.question == Order),
      assert(blesserFirst.question == SaveDue({ who: Blesser, dc: 10, addsDie: false })),
      assert(saved(blesserFirst, false).question
        == SaveDue({ who: Holder, dc: 10, addsDie: false })),
      assert(saved(blesserFirst, true).question
        == SaveDue({ who: Holder, dc: 10, addsDie: true })),
      assert(ordered(asked, false).question
        == SaveDue({ who: Holder, dc: 10, addsDie: true })),
    }
  }

  run test_a_dropped_blesser_owes_no_save_and_still_ends_the_die = {
    val asked = struck(table(8, true, true), both)
    all {
      assert(asked.question == Order),
      assert(ordered(asked, true).question
        == SaveDue({ who: Holder, dc: 10, addsDie: false })),
      assert(saved(ordered(asked, false), true).question == StrikeOver),
    }
  }

  run test_nobody_orders_what_changes_nothing = all {
    assert(struck(table(24, true, false), both).question
      == SaveDue({ who: Blesser, dc: 10, addsDie: false })),
    assert(struck(table(24, false, true), both).question
      == SaveDue({ who: Holder, dc: 10, addsDie: false })),
  }
}
