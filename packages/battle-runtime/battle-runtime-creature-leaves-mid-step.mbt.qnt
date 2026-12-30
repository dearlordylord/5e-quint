// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.CREATURE_SUMMONING

module battleRuntimeCreatureLeavesMidStepMbt {
  import spellCreatureSummoning.* from "../shared-algebras/proofs/rule-core/spell-creature-summoning"

  // RAW anchors:
  // - .references/srd-5.2.1/spells.md, "Find Familiar": "When the familiar drops
  //   to 0 Hit Points, it disappears."
  // - .references/srd-5.2.1/playing-the-game.md, "Reactions": "If the reaction
  //   interrupts another creature's turn, that creature can continue its turn
  //   right after the Reaction."
  // - .references/srd-5.2.1/playing-the-game.md, "Combat Step by Step": each
  //   participant takes a turn in Initiative order.
  //
  // A creature that disappears takes itself out of the order and nothing else.
  // Two cats with 1 Hit Point can drop in the middle of three steps: a Fire Bolt
  // that has already hit, their own move, and the end of their own turn. The
  // Fire Bolt deals 10, the readied cone 3 to the wizard, and the target strikes
  // the wizard's cat with an Opportunity Attack.

  pure val WIZARD = "wizard"
  pure val RIVAL = "rival"
  pure val TARGET = "target"
  pure val WIZARDS_CAT = "wizard's cat"
  pure val TARGETS_CAT = "target's cat"
  pure val CATS = Set(WIZARDS_CAT, TARGETS_CAT)

  // Find Familiar says only that the familiar goes at 0 Hit Points.
  pure val FAMILIAR_DEPARTURE: Departure =
    { atZeroHitPoints: true, whenSummonerDies: false, whenSummonedAgain: false }

  type MidStepWitnessState = {
    qOrder: Battle,
    qTurnOf: str,
    qRound: int,
    // The creature whose turn it is has spent its action.
    qActed: bool,
    // The rival holds Burning Hands until the start of its next turn.
    qConeHeld: bool,
    qSphere: bool,
    qTargetReaction: bool,
    qWizardHp: int,
    qTargetHp: int,
  }

  var qState: MidStepWitnessState

  pure def joined(id: str, initiative: int): Creature =
    { id: id, initiative: initiative, dead: false, origin: JoinedByItself }

  pure def familiarOf(summoner: str, id: str, initiative: int): Creature = {
    id: id,
    initiative: initiative,
    dead: false,
    origin: SummonedBy({
      summoner: summoner,
      spell: "find familiar",
      departure: FAMILIAR_DEPARTURE,
    }),
  }

  pure def isIn(order: Battle, id: str): bool =
    order.select(creature => creature.id == id).length() > 0

  // The order once these have dropped and the ones that leave have left.
  pure def afterDrops(order: Battle, dropped: Set[str]): Battle =
    battleWithoutLeavingCreatures(
      order.foldl([], (all_, creature) =>
        all_.append({ ...creature, dead: creature.dead or dropped.contains(creature.id) }))
    )

  // Starts the turn of the next creature in the order as it was that is still
  // there. Starting over from the first creature is the next round.
  pure def turnPassed(state: MidStepWitnessState, gone: Set[str]): MidStepWitnessState = {
    val order = state.qOrder
    val place = order.indices().fold(0, (found, index) =>
      if (order[index].id == state.qTurnOf) index else found)
    val left = order.afterDrops(gone)
    val later = order.slice(place + 1, order.length()).select(creature => left.isIn(creature.id))
    val follower = if (later.length() > 0) later[0].id else left[0].id
    {
      ...state,
      qOrder: left,
      qTurnOf: follower,
      qRound: if (later.length() > 0) state.qRound else state.qRound + 1,
      qActed: false,
      qConeHeld: state.qConeHeld and follower != RIVAL,
      qTargetReaction: state.qTargetReaction or follower == TARGET,
    }
  }

  action init = qState' = {
    qOrder: [
      joined(WIZARD, 20),
      joined(RIVAL, 10),
      joined(TARGET, 5),
      familiarOf(WIZARD, WIZARDS_CAT, 2),
      familiarOf(TARGET, TARGETS_CAT, 1),
    ],
    qTurnOf: WIZARD,
    qRound: 1,
    qActed: false,
    qConeHeld: false,
    qSphere: false,
    qTargetReaction: true,
    qWizardHp: 100,
    qTargetHp: 100,
  }

  action doReadyCone = all {
    qState.qTurnOf == RIVAL,
    not(qState.qActed),
    qState' = { ...qState, qActed: true, qConeHeld: true },
  }

  action doCastSphere = all {
    qState.qTurnOf == WIZARD,
    not(qState.qActed),
    not(qState.qSphere),
    qState' = { ...qState, qActed: true, qSphere: true },
  }

  // The bolt hits the target whatever the cone does before its damage.
  action doFireBolt = all {
    qState.qTurnOf == WIZARD,
    not(qState.qActed),
    nondet saved = Set(true, false).oneOf()
    nondet caught = CATS.filter(cat => qState.qConeHeld and qState.qOrder.isIn(cat)).powerset().oneOf()
    qState' = {
      ...qState,
      qOrder: qState.qOrder.afterDrops(caught),
      qActed: true,
      qConeHeld: false,
      qWizardHp: qState.qWizardHp - (if (qState.qConeHeld) 3 else 0),
      qTargetHp: qState.qTargetHp - 10,
    },
  }

  // The target's Opportunity Attack drops the cat in the middle of its move.
  action doStruckWhileMoving = all {
    qState.qTurnOf == WIZARDS_CAT,
    qState.qTargetReaction,
    nondet saved = Set(true, false).oneOf()
    qState' = { ...qState, qTargetReaction: false }.turnPassed(Set(WIZARDS_CAT)),
  }

  // The cat ends its turn beside the sphere, fails its save and drops.
  action doEndTurnBesideSphere = all {
    CATS.contains(qState.qTurnOf),
    qState.qSphere,
    nondet saved = Set(true, false).oneOf()
    qState' = qState.turnPassed(Set(qState.qTurnOf)),
  }

  action doEndTurn = qState' = qState.turnPassed(Set())

  action step = any {
    doReadyCone,
    doCastSphere,
    doFireBolt,
    doStruckWhileMoving,
    doEndTurnBesideSphere,
    doEndTurn,
  }
}
