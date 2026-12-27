// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.INSECT_PLAGUE_AREA_HAZARD_LIFECYCLE

// Replays the Insect Plague core against production battles. One step is one
// act, one report of the table or one answer. The driver answers Death Saving
// Throws with 10 before the next model step; these are not separate trace steps.
//
// The behavioral outcomes come from the core, whose header names the rules it
// leaves out. The TypeScript driver also compares the area dimensions with
// literal SRD expectations. This module opens the battle and draws the choices.

module battleRuntimeInsectPlagueAreaHazardMbt {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimeInsectPlagueAreaHazard.* from "./battle-runtime-insect-plague-area-hazard"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  var qBattle: InsectPlagueBattle
  var qObscurement: str
  // What the battle offers between two questions.
  var qCastLevels: Set[int]
  var qSavesDue: Set[(AreaCreature, AreaEffectTriggerTiming)]
  var qMovementLeft: int
  // The last step asked for more movement than was left.
  var qRefusedMove: bool
  // Scenario bound only: in half of the traces the caster keeps its swarm and
  // stays out of it, so that the swarm meets the others in several rounds.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  pure val SPEED_FEET: int = 30
  pure val HIT_POINT_MAXIMUM: int = 100
  // The highest slot can deal more than 60, which reaches the highest DC to
  // keep Concentration. The lowest is too low for the spell.
  pure val SLOT_LEVELS: Set[int] = Set(4, 5, 6, 9)

  pure def openingVitals(hitPoints: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: HIT_POINT_MAXIMUM,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  action become(battle: InsectPlagueBattle, refusedMove: bool, calm: bool): bool = all {
    qBattle' = battle,
    qObscurement' = insectPlagueAreaObscurement(battle),
    qCastLevels' = insectPlagueCastLevels(battle),
    qSavesDue' = insectPlagueSavesDue(battle),
    qMovementLeft' = insectPlagueMovementLeft(battle),
    qRefusedMove' = refusedMove,
    qCalm' = calm,
  }

  action play(battle: InsectPlagueBattle): bool = become(battle, false, qCalm)

  action init = {
    nondet casterHitPoints = Set(10, 40, 100).oneOf()
    nondet firstHitPoints = Set(15, 40, 100).oneOf()
    nondet secondHitPoints = Set(5, 40, 100).oneOf()
    nondet calm = Set(true, false).oneOf()
    become(
      {
        turn: newAreaTurn(AreaCaster),
        spellSaveDc: SPELL_SAVE_DC,
        speedFeet: SPEED_FEET,
        slotLevels: SLOT_LEVELS,
        swarm: NoInsectPlague,
        question: NoInsectPlagueQuestion,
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
      not(qCalm and insectPlagueActive(qBattle)),
      play(castInsectPlague(qBattle, slotLevel)),
    }
  }

  // The table supplies the turn-end timing. This model does not enforce that
  // the report follows every other act of that turn.
  action doReport = {
    nondet report = qSavesDue.oneOf()
    all {
      insectPlagueStanding(qBattle, report._1),
      not(qCalm and report._1 == AreaCaster),
      play(beginInsectPlagueSave(qBattle, report._1, report._2)),
    }
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | InsectPlagueSaveQuestion(_) => true
        | _ => false
      },
      play(answerInsectPlagueSave(qBattle, succeeded)),
    }
  }

  action doAnswerDamage = {
    nondet firstDie = 1.to(10).oneOf()
    nondet otherDice = 1.to(10).oneOf()
    match qBattle.question {
      | InsectPlagueDamageQuestion(asked) =>
          play(answerInsectPlagueDamage(qBattle, firstDie + (asked.dice - 1) * otherDice))
      | _ => all { false, play(qBattle) }
    }
  }

  action doAnswerConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | InsectPlagueConcentrationQuestion(_) => true
        | _ => false
      },
      play(answerInsectPlagueConcentration(qBattle, succeeded)),
    }
  }

  // Up to 15 feet in the swarm, and then outside it.
  action doMove = {
    nondet areaFeet = Set(5, 10, 15).oneOf()
    nondet openFeet = Set(0, 5, 10).oneOf()
    val refused = areaMovementCostFeet(false, areaFeet, openFeet) > qMovementLeft
    all {
      insectPlagueActive(qBattle),
      qMovementLeft > 0,
      become(
        if (refused) qBattle else moveThroughInsectPlague(qBattle, areaFeet, openFeet),
        refused,
        qCalm,
      ),
    }
  }

  // rules-glossary.md:453: "at any time". The battle offers it on the caster's
  // own turn only (issue #1540).
  action doEndConcentration = all {
    not(qCalm),
    insectPlagueSettled(qBattle),
    insectPlagueActive(qBattle),
    qBattle.turn.acting == AreaCaster,
    play(endInsectPlagueConcentration(qBattle)),
  }

  // Scenario bound only: the caster doesn't let a turn pass that could bring a
  // swarm.
  action doEndTurn = all {
    insectPlagueSettled(qBattle),
    qCastLevels == Set() or insectPlagueActive(qBattle),
    play(endInsectPlagueTurn(qBattle)),
  }

  // Quint picks among the enabled branches. The end of a turn stands here more
  // than once, or most traces would stay in the first round.
  action step = any {
    doCast,
    doReport,
    doReport,
    doAnswerSavingThrow,
    doAnswerDamage,
    doAnswerConcentration,
    doMove,
    doEndConcentration,
    doEndTurn,
    doEndTurn,
  }
}
