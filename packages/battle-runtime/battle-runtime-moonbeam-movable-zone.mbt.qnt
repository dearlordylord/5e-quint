// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.MOONBEAM_MOVABLE_ZONE_LIFECYCLE

// Replays the Moonbeam core against production battles. One step is one act, one
// report of the table or one answer, so a trace stops at every question.
//
// Every outcome comes from the core, whose header names the rules that it leaves
// out. This module only opens the battle and draws the choices.
//
// Also out of scope: damage to a creature that is already at 0 Hit Points, and
// its Death Saving Throws.
//
// spells.md:3976 makes no exception for a Druid whom the failed save drops to 0
// Hit Points: they can't shape-shift until they leave the Cylinder. The core says
// so, but the battle lets them (issue #1595). qRevertedAtZero marks that case, the
// only one in which the driver doesn't compare whether the beam holds the Druid.

module battleRuntimeMoonbeamMovableZoneMbt {
  import battleRuntimeMoonbeamMovableZone.* from "./battle-runtime-moonbeam-movable-zone"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  var qBattle: MoonbeamBattle
  // What the battle offers between two questions.
  var qCastLevels: Set[int]
  var qCanMove: bool
  var qEndsTurnInBeam: bool
  var qCanTakeBeastForm: bool
  var qCanLeaveBeastForm: bool
  // The last step moved the beam too far.
  var qRefusedTooFar: bool
  // The failed save that ended the Beast form also dropped the Druid to 0 Hit
  // Points, and the beam still holds them (issue #1595).
  var qRevertedAtZero: bool
  // Scenario bound only: in half of the traces the caster keeps its beam and
  // stays out of it, so that the beam meets the others in several rounds.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  // classes.md:3533: a Druid of this level uses Wild Shape twice.
  pure val DRUID_LEVEL: int = 2
  pure val WILD_SHAPE_USES: int = 2
  pure val HIT_POINT_MAXIMUM: int = 100
  // The highest slot can deal more than 60, which reaches the highest DC to
  // keep Concentration.
  pure val SLOT_LEVELS: Set[int] = Set(2, 3, 4, 9)

  pure def openingVitals(hitPoints: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: HIT_POINT_MAXIMUM,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: false,
  }

  action become(
    battle: MoonbeamBattle,
    refusedTooFar: bool,
    revertedAtZero: bool,
    calm: bool,
  ): bool = all {
    qBattle' = battle,
    qCastLevels' = moonbeamCastLevels(battle),
    qCanMove' = canMoveMoonbeam(battle),
    qEndsTurnInBeam' = endsTurnInMoonbeam(battle),
    qCanTakeBeastForm' = canTakeBeastForm(battle),
    qCanLeaveBeastForm' = canLeaveBeastForm(battle),
    qRefusedTooFar' = refusedTooFar,
    qRevertedAtZero' = revertedAtZero,
    qCalm' = calm,
  }

  action play(battle: MoonbeamBattle): bool =
    become(
      battle,
      false,
      druidHeldInTrueForm(battle) and
        (qRevertedAtZero or
          (qBattle.inBeastForm and not(moonbeamStanding(battle, MoonbeamDruid)))),
      qCalm,
    )

  action init = {
    nondet casterHitPoints = Set(10, 40, 100).oneOf()
    nondet druidHitPoints = Set(15, 40, 100).oneOf()
    nondet bystanderHitPoints = Set(5, 40, 100).oneOf()
    nondet calm = Set(true, false).oneOf()
    become(
      {
        acting: MoonbeamCaster,
        actionAvailable: true,
        bonusActionAvailable: true,
        spellSaveDc: SPELL_SAVE_DC,
        slotLevels: SLOT_LEVELS,
        beam: NoMoonbeam,
        question: NoMoonbeamQuestion,
        caster: openingVitals(casterHitPoints),
        druid: openingVitals(druidHitPoints),
        bystander: openingVitals(bystanderHitPoints),
        druidLevel: DRUID_LEVEL,
        wildShapeUses: WILD_SHAPE_USES,
        inBeastForm: false,
      },
      false,
      false,
      calm,
    )
  }

  action doCast = {
    nondet slotLevel = qCastLevels.oneOf()
    all {
      not(qCalm and moonbeamShines(qBattle)),
      play(castMoonbeam(qBattle, slotLevel)),
    }
  }

  action doBeginMove = all {
    qCanMove,
    play(beginMoonbeamMovement(qBattle)),
  }

  action doAnswerMove = {
    nondet moveFeet = Set(1, 30, 60, 61, 120).oneOf()
    all {
      match qBattle.question {
        | MoonbeamMovementQuestion(_) => true
        | _ => false
      },
      become(
        moveMoonbeam(qBattle, moveFeet),
        not(moonbeamMovementAccepted(moveFeet)),
        qRevertedAtZero,
        qCalm,
      ),
    }
  }

  action doEndTurnInBeam = all {
    qEndsTurnInBeam,
    not(qCalm and qBattle.acting == MoonbeamCaster),
    moonbeamStanding(qBattle, qBattle.acting),
    play(beginMoonbeamSave(qBattle)),
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | MoonbeamSaveQuestion(_) => true
        | _ => false
      },
      play(answerMoonbeamSave(qBattle, succeeded)),
    }
  }

  action doAnswerDamage = {
    nondet firstDie = 1.to(10).oneOf()
    nondet otherDice = 1.to(10).oneOf()
    match qBattle.question {
      | MoonbeamDamageQuestion(asked) =>
          play(answerMoonbeamDamage(qBattle, firstDie + (asked.dice - 1) * otherDice))
      | _ => all { false, play(qBattle) }
    }
  }

  action doAnswerConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qBattle.question {
        | MoonbeamConcentrationQuestion(_) => true
        | _ => false
      },
      play(answerMoonbeamConcentration(qBattle, succeeded)),
    }
  }

  action doTakeBeastForm = all {
    qCanTakeBeastForm,
    play(takeBeastForm(qBattle)),
  }

  action doLeaveBeastForm = all {
    qCanLeaveBeastForm,
    play(leaveBeastForm(qBattle)),
  }

  action doDruidLeavesBeam = all {
    moonbeamActs(qBattle, MoonbeamDruid),
    druidHeldInTrueForm(qBattle),
    play(druidLeavesMoonbeam(qBattle)),
  }

  // rules-glossary.md:453: "at any time". The battle offers it on the caster's
  // own turn only (issue #1540).
  action doEndConcentration = all {
    not(qCalm),
    moonbeamActs(qBattle, MoonbeamCaster),
    moonbeamShines(qBattle),
    play(endMoonbeamConcentration(qBattle)),
  }

  // The turn ends outside the Cylinder, so a standing Druid whom it still holds
  // has to leave first (doDruidLeavesBeam) or make the save. Scenario bound
  // only: the caster doesn't let a turn pass that could bring a beam.
  action doEndTurn = all {
    qBattle.question == NoMoonbeamQuestion,
    qCastLevels == Set() or moonbeamShines(qBattle),
    not(moonbeamActs(qBattle, MoonbeamDruid) and druidHeldInTrueForm(qBattle)),
    play(endMoonbeamTurn(qBattle)),
  }

  // Quint picks among the enabled branches. The acts that need a beam stand here
  // more than once, or turns would mostly pass without them.
  action step = any {
    doCast,
    doBeginMove,
    doBeginMove,
    doBeginMove,
    doAnswerMove,
    doEndTurnInBeam,
    doEndTurnInBeam,
    doEndTurnInBeam,
    doAnswerSavingThrow,
    doAnswerDamage,
    doAnswerConcentration,
    doTakeBeastForm,
    doTakeBeastForm,
    doTakeBeastForm,
    doLeaveBeastForm,
    doDruidLeavesBeam,
    doDruidLeavesBeam,
    doDruidLeavesBeam,
    doDruidLeavesBeam,
    doDruidLeavesBeam,
    doDruidLeavesBeam,
    doEndConcentration,
    doEndTurn,
  }
}
