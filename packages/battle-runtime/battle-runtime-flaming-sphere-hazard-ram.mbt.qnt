// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.FLAMING_SPHERE_HAZARD_LIFECYCLE

// Replays the Flaming Sphere core against production battles. One step is one
// act, one report of the table or one answer, so a trace stops at every question.
//
// Every outcome comes from the core, whose header names the rules that it leaves
// out. This module only opens the battle and draws the choices.
//
// Also out of scope: damage to a creature that is already at 0 Hit Points, and
// its Death Saving Throws.

module battleRuntimeFlamingSphereHazardRamMbt {
  import battleRuntimeFlamingSphereHazardRam.* from "./battle-runtime-flaming-sphere-hazard-ram"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  var qBattle: FlamingSphereBattle
  // What the battle offers between two questions.
  var qCastLevels: Set[int]
  var qCanMove: bool
  var qEndsTurnNear: bool
  // The last step moved the sphere too far.
  var qRefusedTooFar: bool
  // Scenario bound only: in half of the traces the caster keeps its sphere and
  // stays away from it, so that the sphere meets the others in several rounds.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  pure val HIT_POINT_MAXIMUM: int = 100
  pure val SLOT_LEVELS: Set[int] = Set(2, 3, 4, 9)
  pure val CREATURES: Set[FlamingSphereCreature] =
    Set(FlamingSphereCaster, FlamingSphereFirstCreature, FlamingSphereSecondCreature)

  pure def openingVitals(hitPoints: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: HIT_POINT_MAXIMUM,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  action become(battle: FlamingSphereBattle, refusedTooFar: bool, calm: bool): bool = all {
    qBattle' = battle,
    qCastLevels' = flamingSphereCastLevels(battle),
    qCanMove' = canMoveFlamingSphere(battle),
    qEndsTurnNear' = endsTurnNearFlamingSphere(battle),
    qRefusedTooFar' = refusedTooFar,
    qCalm' = calm,
  }

  action play(battle: FlamingSphereBattle): bool = become(battle, false, qCalm)

  action init = {
    nondet casterHitPoints = Set(10, 40, 100).oneOf()
    nondet firstHitPoints = Set(5, 15, 40, 100).oneOf()
    nondet secondHitPoints = Set(5, 15, 40, 100).oneOf()
    nondet calm = Set(true, false).oneOf()
    become(
      {
        acting: FlamingSphereCaster,
        actionAvailable: true,
        bonusActionAvailable: true,
        spellSaveDc: SPELL_SAVE_DC,
        slotLevels: SLOT_LEVELS,
        sphere: NoFlamingSphere,
        question: NoFlamingSphereQuestion,
        caster: openingVitals(casterHitPoints),
        first: openingVitals(firstHitPoints),
        second: openingVitals(secondHitPoints),
      },
      false,
      calm,
    )
  }

  action doCast = {
    nondet slotLevel = qCastLevels.oneOf()
    all {
      not(qCalm and flamingSphereBurns(qBattle)),
      play(castFlamingSphere(qBattle, slotLevel)),
    }
  }

  action doBeginRoll = all {
    qCanMove,
    play(beginFlamingSphereMovement(qBattle, FlamingSphereRollsFree)),
  }

  action doBeginRollInto = {
    nondet creature = CREATURES.oneOf()
    all {
      qCanMove,
      flamingSphereStanding(qBattle, creature),
      not(qCalm and creature == FlamingSphereCaster),
      play(beginFlamingSphereMovement(qBattle, FlamingSphereRollsInto(creature))),
    }
  }

  action doAnswerMove = {
    nondet moveFeet = Set(1, 15, 30, 31, 60).oneOf()
    all {
      match qBattle.question {
        | FlamingSphereMovementQuestion(_) => true
        | _ => false
      },
      become(
        moveFlamingSphere(qBattle, moveFeet),
        not(flamingSphereMovementAccepted(moveFeet)),
        qCalm,
      ),
    }
  }

  action doEndTurnNear = all {
    qEndsTurnNear,
    not(qCalm and qBattle.acting == FlamingSphereCaster),
    flamingSphereStanding(qBattle, qBattle.acting),
    play(beginFlamingSphereTurnEnd(qBattle)),
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | FlamingSphereSaveQuestion(_) => true
        | _ => false
      },
      play(answerFlamingSphereSave(qBattle, succeeded)),
    }
  }

  action doAnswerDamage = {
    nondet firstDie = 1.to(6).oneOf()
    nondet otherDice = 1.to(6).oneOf()
    match qBattle.question {
      | FlamingSphereDamageQuestion(asked) =>
          play(answerFlamingSphereDamage(qBattle, firstDie + (asked.dice - 1) * otherDice))
      | _ => all { false, play(qBattle) }
    }
  }

  action doAnswerConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | FlamingSphereConcentrationQuestion(_) => true
        | _ => false
      },
      play(answerFlamingSphereConcentration(qBattle, succeeded)),
    }
  }

  // rules-glossary.md:453: "at any time". The battle offers it on the caster's
  // own turn only (issue #1540).
  action doEndConcentration = all {
    not(qCalm),
    flamingSphereCasterActs(qBattle),
    flamingSphereBurns(qBattle),
    play(endFlamingSphereConcentration(qBattle)),
  }

  // The turn ends away from the sphere. Scenario bound only: the caster doesn't
  // let a turn pass that could bring a sphere.
  action doEndTurn = all {
    qBattle.question == NoFlamingSphereQuestion,
    qCastLevels == Set() or flamingSphereBurns(qBattle),
    play(endFlamingSphereTurn(qBattle)),
  }

  // Quint picks among the enabled branches. The acts that need a sphere stand
  // here more than once, or turns would mostly pass without them.
  action step = any {
    doCast,
    doBeginRoll,
    doBeginRollInto,
    doBeginRollInto,
    doBeginRollInto,
    doAnswerMove,
    doEndTurnNear,
    doEndTurnNear,
    doEndTurnNear,
    doAnswerSavingThrow,
    doAnswerDamage,
    doAnswerConcentration,
    doEndConcentration,
    doEndTurn,
  }
}
