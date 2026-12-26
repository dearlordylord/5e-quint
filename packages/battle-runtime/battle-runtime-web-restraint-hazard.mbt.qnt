// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.WEB_RESTRAINT_HAZARD_LIFECYCLE

// Replays the Web core against production battles. One step is one act, one
// report of the table or one answer.
//
// The behavioral outcomes come from the core, whose header names the rules it
// leaves out. The TypeScript driver also compares the area dimensions with
// literal SRD expectations. This module opens the battle and draws the choices.

module battleRuntimeWebRestraintHazardMbt {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"
  import battleRuntimeWebBattle.* from "./battle-runtime-web-battle"

  var qBattle: WebBattle
  var qObscurement: str
  // What the battle offers between two questions.
  var qCastLevels: Set[int]
  var qSavesDue: Set[(AreaCreature, AreaEffectTriggerTiming)]
  var qMovementLeft: int
  var qCanDodge: bool
  var qCanEscape: bool
  var qCanLeave: bool
  // The last step asked for more movement than was left.
  var qRefusedMove: bool
  // Scenario bound only: in half of the traces nothing but another casting ends
  // the webs, so that they meet the creatures in several rounds.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  pure val SPEED_FEET: int = 30
  // The lowest is too low for the spell.
  pure val SLOT_LEVELS: Set[int] = Set(1, 2, 3, 9)

  action become(battle: WebBattle, refusedMove: bool, calm: bool): bool = all {
    qBattle' = battle,
    qObscurement' = webAreaObscurement(battle),
    qCastLevels' = webCastLevels(battle),
    qSavesDue' = webSavesDue(battle),
    qMovementLeft' = webMovementLeft(battle),
    qCanDodge' = webActorCanAct(battle),
    qCanEscape' = canEscapeWebs(battle),
    qCanLeave' = canLeaveWebs(battle),
    qRefusedMove' = refusedMove,
    qCalm' = calm,
  }

  action play(battle: WebBattle): bool = become(battle, false, qCalm)

  action init = {
    nondet calm = Set(true, false).oneOf()
    become(
      {
        turn: newAreaTurn(AreaCaster),
        spellSaveDc: SPELL_SAVE_DC,
        speedFeet: SPEED_FEET,
        slotLevels: SLOT_LEVELS,
        webs: NoWebs,
        question: NoWebQuestion,
        restrained: Set(),
        dodging: Set(),
        lostDodge: Set(),
      },
      false,
      calm,
    )
  }

  action doCast = {
    nondet slotLevel = qCastLevels.oneOf()
    play(castWeb(qBattle, slotLevel))
  }

  action doDodge = all {
    qCanDodge,
    qCastLevels == Set() or websActive(qBattle),
    play(dodgeWeb(qBattle)),
  }

  // The battle takes a report of the turn's start all turn long. The table makes
  // it before the creature does anything.
  //
  // Issue #1606: the engine restores Dodge after Speed recovers from 0. Igor
  // ruled that these benefits stay lost until another Dodge. Exclude that
  // mismatching save until the creature's next turn clears the old Dodge.
  // Off-turn departure is separately excluded by the core (issue #1605).
  action doReport = {
    nondet report = qSavesDue.oneOf()
    all {
      report._2 != CreatureStartsTurnInArea or
        qBattle.turn == newAreaTurn(qBattle.turn.acting),
      not(qBattle.lostDodge.contains(report._1)) or qBattle.restrained.contains(report._1),
      play(beginWebSave(qBattle, report._1, report._2)),
    }
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    match qBattle.question {
      | WebSaveQuestion(_) => play(answerWebSave(qBattle, succeeded))
      | _ => all { false, play(qBattle) }
    }
  }

  action doEscape = all {
    qCanEscape,
    play(beginWebEscape(qBattle)),
  }

  action doAnswerEscape = {
    nondet total = Set(SPELL_SAVE_DC - 1, SPELL_SAVE_DC).oneOf()
    match qBattle.question {
      | WebEscapeQuestion(_) => play(answerWebEscape(qBattle, total))
      | _ => all { false, play(qBattle) }
    }
  }

  // Something moves the creature out of the webs. Its own Speed is 0.
  action doLeave = all {
    qCanLeave,
    play(freeWebActor(qBattle)),
  }

  // Up to 15 feet in the webs, and then outside them.
  action doMove = {
    nondet areaFeet = Set(5, 10, 15).oneOf()
    nondet openFeet = Set(0, 5, 10).oneOf()
    val refused = areaMovementCostFeet(false, areaFeet, openFeet) > qMovementLeft
    all {
      websActive(qBattle),
      qMovementLeft > 0,
      become(
        if (refused) qBattle else moveThroughWebs(qBattle, areaFeet, openFeet),
        refused,
        qCalm,
      ),
    }
  }

  // spells.md:5919: nothing holds the webs, so "the spell ends at the start of
  // your next turn."
  action doCollapse = all {
    not(qCalm),
    websActive(qBattle),
    qBattle.turn == newAreaTurn(AreaCaster),
    webSettled(qBattle),
    play(endWebs(qBattle)),
  }

  // rules-glossary.md:453: "at any time". The battle offers it on the caster's
  // own turn only (issue #1540).
  action doEndConcentration = all {
    not(qCalm),
    webSettled(qBattle),
    websActive(qBattle),
    qBattle.turn.acting == AreaCaster,
    play(endWebs(qBattle)),
  }

  // Scenario bound only: the caster doesn't let a turn pass that could bring
  // webs.
  action doEndTurn = all {
    webSettled(qBattle),
    qCastLevels == Set() or websActive(qBattle),
    play(endWebTurn(qBattle)),
  }

  // Quint picks among the enabled branches. The reports and the end of a turn
  // stand here more than once, or the other acts would crowd them out.
  action step = any {
    doCast,
    doDodge,
    doReport,
    doReport,
    doReport,
    doReport,
    doAnswerSavingThrow,
    doEscape,
    doEscape,
    doAnswerEscape,
    doLeave,
    doMove,
    doCollapse,
    doEndConcentration,
    doEndTurn,
    doEndTurn,
    doEndTurn,
  }
}
