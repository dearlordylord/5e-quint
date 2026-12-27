// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.SLEET_STORM_AREA_HAZARD_LIFECYCLE

// Replays the Sleet Storm core against production battles. One step is one act,
// one report of the table or one answer.
//
// The behavioral outcomes come from the core, whose header names the rules it
// leaves out. The TypeScript driver also compares the area dimensions with
// literal SRD expectations. This module opens the battle and draws the choices.

module battleRuntimeSleetStormAreaHazardMbt {
  import battleRuntimeAreaTriggerTiming.* from "./battle-runtime-area-trigger-timing"
  import battleRuntimeSleetStormBattle.* from "./battle-runtime-sleet-storm-battle"
  import battleRuntimeStandingAreaTurn.* from "./battle-runtime-standing-area-turn"

  var qBattle: SleetStormBattle
  var qObscurement: str
  // What the battle offers between two questions.
  var qCastLevels: Set[int]
  var qSavesDue: Set[(AreaCreature, AreaEffectTriggerTiming)]
  var qMovementLeft: int
  var qCanDodge: bool
  var qCanCastBlur: bool
  var qCanStandUp: bool
  // The last step asked for more movement than was left.
  var qRefusedMove: bool
  // Scenario bound only: in half of the traces the caster keeps its storm and
  // stays out of it, so that the storm meets the others in several rounds.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  pure val SPEED_FEET: int = 30
  // The lowest is too low for the spell.
  pure val SLOT_LEVELS: Set[int] = Set(2, 3, 4, 9)
  pure val BLUR_SLOTS: int = 3

  action become(battle: SleetStormBattle, refusedMove: bool, calm: bool): bool = all {
    qBattle' = battle,
    qObscurement' = sleetStormAreaObscurement(battle),
    qCastLevels' = sleetStormCastLevels(battle),
    qSavesDue' = sleetStormSavesDue(battle),
    qMovementLeft' = sleetStormMovementLeft(battle),
    qCanDodge' = sleetStormActorCanAct(battle),
    qCanCastBlur' = canCastBlur(battle),
    qCanStandUp' = canStandUp(battle),
    qRefusedMove' = refusedMove,
    qCalm' = calm,
  }

  action play(battle: SleetStormBattle): bool = become(battle, false, qCalm)

  action init = {
    nondet calm = Set(true, false).oneOf()
    become(
      {
        turn: newAreaTurn(AreaCaster),
        spellSaveDc: SPELL_SAVE_DC,
        speedFeet: SPEED_FEET,
        slotLevels: SLOT_LEVELS,
        storm: NoSleetStorm,
        question: NoSleetStormQuestion,
        prone: Set(),
        dodging: Set(),
        blurSlots: BLUR_SLOTS,
        firstConcentrates: false,
      },
      false,
      calm,
    )
  }

  action doCast = {
    nondet slotLevel = qCastLevels.oneOf()
    all {
      not(qCalm and sleetStormActive(qBattle)),
      play(castSleetStorm(qBattle, slotLevel)),
    }
  }

  action doCastBlur = all {
    qCanCastBlur,
    not(qBattle.firstConcentrates),
    play(castBlur(qBattle)),
  }

  action doDodge = all {
    qCanDodge,
    qCastLevels == Set() or sleetStormActive(qBattle),
    play(dodgeSleetStorm(qBattle)),
  }

  // The battle takes a report of the turn's start all turn long. The table makes
  // it before the creature does anything.
  action doReport = {
    nondet report = qSavesDue.oneOf()
    all {
      not(qCalm and report._1 == AreaCaster),
      report._2 != CreatureStartsTurnInArea or
        qBattle.turn == newAreaTurn(qBattle.turn.acting),
      play(beginSleetStormSave(qBattle, report._1, report._2)),
    }
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      not(sleetStormSettled(qBattle)),
      play(answerSleetStormSave(qBattle, succeeded)),
    }
  }

  // Up to 10 feet in the storm, and then outside it.
  action doMove = {
    nondet crawls = Set(qBattle.prone.contains(qBattle.turn.acting)).oneOf()
    nondet areaFeet = Set(5, 10).oneOf()
    nondet openFeet = Set(0, 5, 10).oneOf()
    val refused = sleetStormMovementCost(qBattle, areaFeet, openFeet) > qMovementLeft
    all {
      sleetStormActive(qBattle),
      qMovementLeft > 0,
      become(
        if (refused) qBattle else moveThroughSleetStorm(qBattle, areaFeet, openFeet),
        refused,
        qCalm,
      ),
    }
  }

  action doStandUp = all {
    qCanStandUp,
    play(standUp(qBattle)),
  }

  // rules-glossary.md:453: "at any time". The battle offers it on the caster's
  // own turn only (issue #1540).
  action doEndConcentration = all {
    not(qCalm),
    sleetStormSettled(qBattle),
    sleetStormActive(qBattle),
    qBattle.turn.acting == AreaCaster,
    play(endSleetStormConcentration(qBattle)),
  }

  // Scenario bound only: the caster doesn't let a turn pass that could bring a
  // storm.
  action doEndTurn = all {
    sleetStormSettled(qBattle),
    qCastLevels == Set() or sleetStormActive(qBattle),
    play(endSleetStormTurn(qBattle)),
  }

  // Quint picks among the enabled branches. The reports and the end of a turn
  // stand here more than once, or the other acts would crowd them out.
  action step = any {
    doCast,
    doCastBlur,
    doCastBlur,
    doDodge,
    doReport,
    doReport,
    doReport,
    doAnswerSavingThrow,
    doMove,
    doStandUp,
    doEndConcentration,
    doEndTurn,
    doEndTurn,
    doEndTurn,
  }
}
