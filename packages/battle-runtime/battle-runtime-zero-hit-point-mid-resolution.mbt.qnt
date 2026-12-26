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
  import spellIndependentAttackSequenceCore.* from "../shared-algebras/proofs/rule-core/spell-independent-attack-sequence-core"

  // In Initiative order.
  type Acting = SourceActs | BlasterActs | AllyActs

  type Question =
    | NoQuestion
    | BeamAttackRoll
    | BeamDamageRoll({ critical: bool })
    | SourceConcentrationSave({ critical: bool, damage: int })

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

  pure val HIT_POINT_MAXIMUM: int = 20
  // Some fall to one beam, and some stay up long enough to fail a save.
  pure val OPENING_HIT_POINTS: Set[int] = Set(1, 2, 3, 12, 20)
  pure val OWN_ARMOR_CLASS: int = 10
  pure val SPELL_ATTACK_BONUS: int = 5
  pure val SHIELD_SLOTS: int = 4
  // 5 and 6 miss an Armor Class of 12 and hit one of 10.
  pure val ATTACK_D20S: Set[int] = Set(1, 4, 5, 6, 7, 20)
  pure val DEATH_SAVE_D20S: Set[int] = Set(1, 9, 10, 20)

  pure def isUp(creature: BeamCreature): bool = creature.vitals.hitPoints > 0

  action sameBattle: bool = all {
    qBlasterLevel' = qBlasterLevel,
    qActing' = qActing,
    qTurnToStart' = qTurnToStart,
  }

  action init = {
    nondet sourceHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet allyHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet blasterLevel = Set(5, 11).oneOf()
    all {
      qBeams' = {
        source: standingBeamCreature(sourceHitPoints, HIT_POINT_MAXIMUM),
        ally: standingBeamCreature(allyHitPoints, HIT_POINT_MAXIMUM),
        shieldUp: false,
      },
      qBlasterLevel' = blasterLevel,
      qActing' = SourceActs,
      qTurnToStart' = false,
      qHasCast' = false,
      qShieldSlots' = SHIELD_SLOTS,
      qAimed' = [],
      qQuestion' = NoQuestion,
    }
  }

  // A new cast replaces the shield that is still up.
  action doCastShield = all {
    qActing == SourceActs,
    not(qTurnToStart),
    not(qHasCast),
    qShieldSlots > 0,
    isUp(qBeams.source),
    qBeams' = { ...qBeams, shieldUp: true },
    qHasCast' = true,
    qShieldSlots' = qShieldSlots - 1,
    qAimed' = qAimed,
    qQuestion' = qQuestion,
    sameBattle,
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
      qBeams' = qBeams,
      qHasCast' = true,
      qShieldSlots' = qShieldSlots,
      qAimed' = aimed,
      qQuestion' = BeamAttackRoll,
      sameBattle,
    }
  }

  action afterBeam(beams: BeamSequenceState): bool = all {
    qBeams' = beams,
    qHasCast' = qHasCast,
    qShieldSlots' = qShieldSlots,
    qAimed' = qAimed.tail(),
    qQuestion' = if (qAimed.length() > 1) BeamAttackRoll else NoQuestion,
    sameBattle,
  }

  action ask(question: Question): bool = all {
    qBeams' = qBeams,
    qHasCast' = qHasCast,
    qShieldSlots' = qShieldSlots,
    qAimed' = qAimed,
    qQuestion' = question,
    sameBattle,
  }

  action doRollAttack = {
    nondet naturalD20 = ATTACK_D20S.oneOf()
    all {
      qQuestion == BeamAttackRoll,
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
  action doRollDamage = {
    nondet face = 1.to(10).oneOf()
    match qQuestion {
      | BeamDamageRoll(hit) => {
          val damage = if (hit.critical) 2 * face else face
          if (beamNeedsConcentrationSave(qBeams, qAimed.head()))
            ask(SourceConcentrationSave({ critical: hit.critical, damage: damage }))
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
    { vitals: result.vitals, deathSavingThrows: result.deathSavingThrows }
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
    all {
      qBeams' = beams,
      qActing' = if (died) nextActing(beams, acting) else acting,
      qTurnToStart' = died,
      qHasCast' = false,
      qBlasterLevel' = qBlasterLevel,
      qShieldSlots' = qShieldSlots,
      qAimed' = qAimed,
      qQuestion' = qQuestion,
    }
  }

  // Scenario bound only: who can cast a spell doesn't end the turn before it.
  action doEndTurn = {
    nondet deathSaveD20 = DEATH_SAVE_D20S.oneOf()
    all {
      qQuestion == NoQuestion,
      not(qTurnToStart),
      qHasCast or qActing == AllyActs or not(match qActing {
        | SourceActs => isUp(qBeams.source) and qShieldSlots > 0
        | _ => isUp(qBeams.source) or isUp(qBeams.ally)
      }),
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
    doAimBeams,
    doRollAttack,
    doRollDamage,
    doSaveConcentration,
    doEndTurn,
    doStartTurn,
  }
}
