// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SOURCE_TURN_STRIKE_SAVE_DAMAGE

// Replays the start-of-turn strike core against a battle of three creatures who
// take turns: a wizard with Faithful Hound, and two enemies. One step is one act,
// or one answer of the table about what a hound does as the wizard's turn starts.
// Two hounds look for an enemy in the order of their castings.
//
// The battle has no positions. The spec draws how far each enemy is from a hound
// and drops the bites out of reach, as the table does before it answers. The
// battle's own part is the candidates it offers and what each answer leaves.
//
// Left out: the end after 8 hours, which is too long for a random trace. It has
// a runtime test. So have the order that the wizard chooses and the Reactions to
// failed saves, also with another hound or a Death Saving Throw after them
// (faithful-hound-turn-start.test.ts).

module battleRuntimeSourceTurnStrikeMbt {
  import spellSourceTurnStrikeSaveDamage.* from "../shared-algebras/proofs/rule-core/spell-source-turn-strike-save-damage"

  pure val CREATURES: List[str] = ["wizard", "goblin", "ogre"]
  pure val ENEMIES: Set[str] = Set("goblin", "ogre")
  pure val HIT_POINTS: int = 100
  pure val LEVEL_FOUR_SLOTS: int = 2
  pure val HOUND_IDS: Set[int] = Set(1, 2)

  var qTurn: int
  var qActionAvailable: bool
  var qSlots: int
  var qHounds: Set[Hound]
  // The hounds that still look for an enemy at this start of the wizard's turn.
  var qLooking: List[int]
  var qHitPoints: str -> int
  // The creatures that the open question names, and none when nothing is asked.
  var qCandidates: Set[str]
  // The hounds that the wizard can move now.
  var qMovable: Set[int]

  pure def actingOn(turn: int): str = CREATURES[turn % 3]

  pure def looking(hounds: Set[Hound]): List[int] =
    [1, 2].select(id => hounds.exists(hound => hound.id == id))

  action become(
    turn: int,
    actionAvailable: bool,
    hounds: Set[Hound],
    looks: List[int]
  ): bool = all {
    qTurn' = turn,
    qActionAvailable' = actionAvailable,
    qHounds' = hounds,
    qLooking' = looks,
    qCandidates' =
      if (looks.length() == 0) Set()
      else ENEMIES.filter(creature => isCandidate(hounds, looks.head(), creature)),
    qMovable' =
      if (looks.length() > 0 or actingOn(turn) != "wizard") Set()
      else hounds.filter(hound => isMovable(hound, turn, actionAvailable)).map(hound => hound.id),
  }

  action init = all {
    become(0, true, Set(), []),
    qSlots' = LEVEL_FOUR_SLOTS,
    qHitPoints' = CREATURES.foldl(Set(), (names, name) => names.union(Set(name))).mapBy(_ => HIT_POINTS),
  }

  def ownTurn: bool = qLooking.length() == 0 and actingOn(qTurn) == "wizard"

  action doCast = all {
    ownTurn,
    qActionAvailable,
    qSlots > 0,
    become(qTurn, false, appeared(qHounds, LEVEL_FOUR_SLOTS - qSlots + 1, qTurn), []),
    qSlots' = qSlots - 1,
    qHitPoints' = qHitPoints,
  }

  action doEndTurn = all {
    qLooking.length() == 0,
    become(
      qTurn + 1,
      true,
      onNextTurn(qHounds),
      if (actingOn(qTurn + 1) == "wizard") looking(qHounds) else []
    ),
    qSlots' = qSlots,
    qHitPoints' = qHitPoints,
  }

  // The hound's four dice each show the same face.
  action doBite = {
    nondet creature = ENEMIES.oneOf()
    nondet feet = Set(5, 10).oneOf()
    nondet succeeded = Set(true, false).oneOf()
    nondet face = Set(1, 3).oneOf()
    all {
      qLooking.length() > 0,
      canBite(qHounds, qLooking.head(), { creature: creature, isEnemy: true, feetFromHound: feet }),
      val bite = afterBite(qHounds, qLooking.head(), creature, succeeded, face * BITE_DICE)
      all {
        qHitPoints.get(creature) > bite.damageTaken,
        become(qTurn, qActionAvailable, bite.hounds, qLooking.tail()),
        qSlots' = qSlots,
        qHitPoints' = qHitPoints.setBy(creature, hitPoints => hitPoints - bite.damageTaken),
      }
    }
  }

  action same = all {
    become(qTurn, qActionAvailable, qHounds, qLooking),
    qSlots' = qSlots,
    qHitPoints' = qHitPoints,
  }

  // The wizard, or an enemy that another hound bit on this turn.
  action doRefusedBite = {
    nondet creature = ENEMIES.union(Set("wizard")).oneOf()
    all {
      qLooking.length() > 0,
      not(ENEMIES.contains(creature) and isCandidate(qHounds, qLooking.head(), creature)),
      same,
    }
  }

  action doFindNobody = all {
    qLooking.length() > 0,
    become(qTurn, qActionAvailable, qHounds, qLooking.tail()),
    qSlots' = qSlots,
    qHitPoints' = qHitPoints,
  }

  action doSeparate = {
    nondet feet = Set(305, 1000).oneOf()
    all {
      qLooking.length() > 0,
      become(
        qTurn,
        qActionAvailable,
        afterSeparation(qHounds, qLooking.head(), feet),
        qLooking.tail()
      ),
      qSlots' = qSlots,
      qHitPoints' = qHitPoints,
    }
  }

  action doMove = {
    nondet id = HOUND_IDS.oneOf()
    nondet feet = Set(5, 30, 35).oneOf()
    all {
      qMovable.contains(id),
      if (moveReaches(feet))
        all {
          become(qTurn, false, qHounds, []),
          qSlots' = qSlots,
          qHitPoints' = qHitPoints,
        }
      else same,
    }
  }

  action step = any {
    doCast,
    doEndTurn,
    doBite,
    doRefusedBite,
    doFindNobody,
    doSeparate,
    doMove,
  }
}
