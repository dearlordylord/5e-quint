// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.PROTOCOL.ZERO_HIT_POINT_MID_RESOLUTION

// Replays the beam core against production battles: a caster of Shield of Faith,
// the caster of Eldritch Blast and the ally that the shield is for take turns.
// One step is one cast, one answer or the end of a turn, so a trace stops at
// every question between two beams.
//
// Every outcome comes from the imported cores. This module adds only the turn
// order, the slots that are left and the beams that are still to roll.

module battleRuntimeZeroHitPointMidResolutionMbt {
  import battleRuntimeZeroHitPointMidResolution.* from "./battle-runtime-zero-hit-point-mid-resolution"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import d20TestCircumstanceCore.* from "../shared-algebras/proofs/rule-core/d20-test-circumstance-core"
  import spellIndependentAttackSequenceCore.* from "../shared-algebras/proofs/rule-core/spell-independent-attack-sequence-core"

  // In Initiative order.
  type Acting = SourceActs | BlasterActs | AllyActs

  type Question =
    | NoQuestion
    | BeamAttackRoll({ mode: AttackRollModeResult })
    | BeamDamageRoll({ critical: bool })
    | SourceConcentrationSave({ critical: bool, damage: int, dc: int })

  var qBeams: BeamSequenceState
  var qBlasterLevel: int
  var qActing: Acting
  // A creature died as its turn began, so the turn of this one is still to start.
  var qTurnToStart: bool
  // The acting creature has cast its spell this turn.
  var qHasCast: bool
  var qShieldSlots: int
  // The beams still to resolve. The first is the one that the question is about.
  var qAimed: List[BeamTarget]
  var qQuestion: Question
  // What the battle shows of the shield and offers to its caster.
  var qAllyArmorClassBonuses: List[int]
  var qShieldOffered: bool

  pure val HIT_POINT_MAXIMUM: int = 20
  // Some fall to one beam, and some stay up long enough to fail a save.
  pure val OPENING_HIT_POINTS: Set[int] = Set(1, 2, 3, 12, 20)
  pure val OWN_ARMOR_CLASS: int = 10
  pure val SPELL_ATTACK_BONUS: int = 5
  pure val BEAM_DISTANCE_FEET: int = 30
  pure val SHIELD_SLOTS: int = 4
  // 5 and 6 miss an Armor Class of 12 and hit one of 10.
  pure val ATTACK_D20S: Set[int] = Set(1, 4, 5, 6, 7, 20)
  pure val DEATH_SAVE_D20S: Set[int] = Set(1, 9, 10, 20)

  pure def isUp(creature: BeamCreature): bool = creature.vitals.hitPoints > 0

  pure def canCastShield(
    beams: BeamSequenceState,
    acting: Acting,
    turnToStart: bool,
    slots: int,
  ): bool =
    acting == SourceActs and not(turnToStart) and isUp(beams.source) and slots > 0

  pure def attackRollQuestion(beams: BeamSequenceState, target: BeamTarget): Question =
    BeamAttackRoll({ mode: beamAttackRollMode(beams, target, BEAM_DISTANCE_FEET) })

  action becomeBeams(beams: BeamSequenceState): bool = all {
    qBeams' = beams,
    qAllyArmorClassBonuses' = beamArmorClassBonuses(beams, ShieldedAlly),
  }

  // For the steps after which the source has cast its spell or the blaster acts.
  action sameTurn: bool = all {
    qBlasterLevel' = qBlasterLevel,
    qActing' = qActing,
    qTurnToStart' = qTurnToStart,
    qShieldOffered' = false,
  }

  action init = {
    nondet sourceHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet allyHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet blasterLevel = Set(5, 11).oneOf()
    val beams = {
      source: standingBeamCreature(sourceHitPoints, HIT_POINT_MAXIMUM),
      ally: standingBeamCreature(allyHitPoints, HIT_POINT_MAXIMUM),
      shieldUp: false,
    }
    all {
      becomeBeams(beams),
      qBlasterLevel' = blasterLevel,
      qActing' = SourceActs,
      qTurnToStart' = false,
      qHasCast' = false,
      qShieldSlots' = SHIELD_SLOTS,
      qAimed' = [],
      qQuestion' = NoQuestion,
      qShieldOffered' = canCastShield(beams, SourceActs, false, SHIELD_SLOTS),
    }
  }

  // A new cast replaces the shield that is still up.
  action doCastShield = all {
    qShieldOffered,
    becomeBeams({ ...qBeams, shieldUp: true }),
    qHasCast' = true,
    qShieldSlots' = qShieldSlots - 1,
    qAimed' = qAimed,
    qQuestion' = qQuestion,
    sameTurn,
  }

  // On its own turn an awake creature takes its fallen weapon back for the free
  // object interaction (playing-the-game.md, "Interacting with Things").
  action doPickUpWeapon = {
    val armed = match qActing {
      | SourceActs => { ...qBeams, source: { ...qBeams.source, weaponInHand: true } }
      | AllyActs => { ...qBeams, ally: { ...qBeams.ally, weaponInHand: true } }
      | BlasterActs => qBeams
    }
    all {
      qQuestion == NoQuestion,
      not(qTurnToStart),
      match qActing {
        | SourceActs => isUp(qBeams.source) and not(qBeams.source.weaponInHand)
        | AllyActs => isUp(qBeams.ally) and not(qBeams.ally.weaponInHand)
        | BlasterActs => false
      },
      becomeBeams(armed),
      qBlasterLevel' = qBlasterLevel,
      qActing' = qActing,
      qTurnToStart' = qTurnToStart,
      qHasCast' = qHasCast,
      qShieldSlots' = qShieldSlots,
      qAimed' = qAimed,
      qQuestion' = qQuestion,
      qShieldOffered' = qShieldOffered,
    }
  }

  // The blaster aims every beam before the first roll, only at creatures that
  // are up, though a beam may find its target down. At the lower level the
  // third pick has no beam.
  action doAimBeams = {
    nondet first = Set(ShieldSource, ShieldedAlly).oneOf()
    nondet second = Set(ShieldSource, ShieldedAlly).oneOf()
    nondet third = Set(ShieldSource, ShieldedAlly).oneOf()
    val aimed = [first, second, third].slice(
      0,
      spellAttackSequenceAttackCount(EldritchBlastBeamSequenceProfile, qBlasterLevel)
    )
    all {
      qActing == BlasterActs,
      not(qTurnToStart),
      not(qHasCast),
      aimed.foldl(true, (up, target) => up and isUp(beamCreature(qBeams, target))),
      becomeBeams(qBeams),
      qHasCast' = true,
      qShieldSlots' = qShieldSlots,
      qAimed' = aimed,
      qQuestion' = attackRollQuestion(qBeams, first),
      sameTurn,
    }
  }

  action afterBeam(beams: BeamSequenceState): bool = all {
    becomeBeams(beams),
    qHasCast' = qHasCast,
    qShieldSlots' = qShieldSlots,
    qAimed' = qAimed.tail(),
    qQuestion' =
      if (qAimed.length() > 1) attackRollQuestion(beams, qAimed.nth(1)) else NoQuestion,
    sameTurn,
  }

  action ask(question: Question): bool = all {
    becomeBeams(qBeams),
    qHasCast' = qHasCast,
    qShieldSlots' = qShieldSlots,
    qAimed' = qAimed,
    qQuestion' = question,
    sameTurn,
  }

  action doRollAttack = {
    nondet naturalD20 = ATTACK_D20S.oneOf()
    all {
      match qQuestion {
        | BeamAttackRoll(_) => true
        | _ => false
      },
      match beamAttackOutcome(
        qBeams,
        qAimed.head(),
        OWN_ARMOR_CLASS,
        naturalD20,
        naturalD20 + SPELL_ATTACK_BONUS,
      ) {
        | Miss => afterBeam(qBeams)
        | NormalHit => ask(BeamDamageRoll({ critical: false }))
        | CriticalHit => ask(BeamDamageRoll({ critical: true }))
      },
    }
  }

  // Every die of the roll shows the same face.
  // A beam deals 20 at most, so the DC to keep Concentration stays 10 here. The
  // Cloudkill replay reaches the higher ones.
  action doRollDamage = {
    nondet face = 1.to(10).oneOf()
    match qQuestion {
      | BeamDamageRoll(hit) => {
          val damage = if (hit.critical) 2 * face else face
          if (beamNeedsConcentrationSave(qBeams, qAimed.head(), damage))
            ask(SourceConcentrationSave({
              critical: hit.critical,
              damage: damage,
              dc: concentrationSavingThrowDc(damage),
            }))
          else
            afterBeam(
              resolveBeamDamage(qBeams, qAimed.head(), damage, hit.critical, false)
            )
        }
      | _ => all { false, ask(NoQuestion) }
    }
  }

  action doSaveConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    match qQuestion {
      | SourceConcentrationSave(hit) =>
          afterBeam(
            resolveBeamDamage(
              qBeams,
              qAimed.head(),
              hit.damage,
              hit.critical,
              succeeded,
            )
          )
      | _ => all { false, ask(NoQuestion) }
    }
  }

  pure def afterDeathSave(creature: BeamCreature, naturalD20: int): BeamCreature = {
    val result = resolveStartTurnDeathSavingThrow(
      creature.vitals,
      creature.deathSavingThrows,
      unmodifiedDeathSavingThrowRoll(naturalD20),
    )
    {
      ...creature,
      vitals: result.vitals,
      deathSavingThrows: result.deathSavingThrows,
    }
  }

  // Initiative passes over the dead. The blaster is never harmed.
  pure def nextActing(beams: BeamSequenceState, acting: Acting): Acting =
    match acting {
      | SourceActs => BlasterActs
      | BlasterActs =>
          if (not(beams.ally.vitals.dead)) AllyActs
          else if (not(beams.source.vitals.dead)) SourceActs
          else BlasterActs
      | AllyActs => if (beams.source.vitals.dead) BlasterActs else SourceActs
    }

  pure def isDead(beams: BeamSequenceState, acting: Acting): bool =
    match acting {
      | SourceActs => beams.source.vitals.dead
      | AllyActs => beams.ally.vitals.dead
      | BlasterActs => false
    }

  // The roll is for a creature that starts its turn dying, and else for nobody.
  // One that dies by it has no turn, and the next creature's is still to start.
  action startTurn(acting: Acting, deathSaveD20: int): bool = {
    val beams = match acting {
      | SourceActs => { ...qBeams, source: afterDeathSave(qBeams.source, deathSaveD20) }
      | AllyActs => { ...qBeams, ally: afterDeathSave(qBeams.ally, deathSaveD20) }
      | BlasterActs => qBeams
    }
    val died = isDead(beams, acting)
    val turnOf = if (died) nextActing(beams, acting) else acting
    all {
      becomeBeams(beams),
      qActing' = turnOf,
      qTurnToStart' = died,
      qHasCast' = false,
      qBlasterLevel' = qBlasterLevel,
      qShieldSlots' = qShieldSlots,
      qAimed' = qAimed,
      qQuestion' = qQuestion,
      qShieldOffered' = canCastShield(beams, turnOf, died, qShieldSlots),
    }
  }

  // Scenario bound only: who can cast a spell doesn't end the turn before it.
  action doEndTurn = {
    nondet deathSaveD20 = DEATH_SAVE_D20S.oneOf()
    all {
      qQuestion == NoQuestion,
      not(qTurnToStart),
      match qActing {
        | SourceActs => not(qShieldOffered)
        | BlasterActs => qHasCast or not(isUp(qBeams.source) or isUp(qBeams.ally))
        | AllyActs => true
      },
      startTurn(nextActing(qBeams, qActing), deathSaveD20),
    }
  }

  action doStartTurn = {
    nondet deathSaveD20 = DEATH_SAVE_D20S.oneOf()
    all {
      qTurnToStart,
      startTurn(qActing, deathSaveD20),
    }
  }

  action step = any {
    doCastShield,
    doPickUpWeapon,
    doAimBeams,
    doRollAttack,
    doRollDamage,
    doSaveConcentration,
    doEndTurn,
    doStartTurn,
  }
}
