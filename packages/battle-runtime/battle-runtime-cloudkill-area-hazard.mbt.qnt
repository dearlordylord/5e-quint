// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: parity-witness BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE

// Replays the Cloudkill core against production battles of three creatures who
// take turns. One step is one act, one report of the table or one answer, so a
// trace stops at every question between a trigger and its damage.
//
// Every outcome comes from the imported cores. This module adds only the turn
// order, the slots that are left, and when a report can be made at all.
//
// Intentionally out of scope: another effect at the start of the caster's turn,
// a cloud that lasts its full ten minutes, damage to a creature that is
// already at 0 Hit Points, and the range of the spell.
//
// Known gap: one damage roll should serve all creatures that save at the same
// time (playing-the-game.md:1168). The battle and the core roll for each
// creature, and issue #1541 tracks that.

module battleRuntimeCloudkillAreaHazardMbt {
  import battleRuntimeCloudkillAreaHazard.* from "./battle-runtime-cloudkill-area-hazard"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type SavingThrowQuestion =
    | NoSavingThrow
    | SpellSavingThrow({ ability: CloudkillSavingThrowAbility, dc: int })
    | ConcentrationSavingThrow({ dc: int })

  var qCloudkill: CloudkillSemanticState
  var qActing: CloudkillTarget
  var qSlotLevels: Set[int]
  // The cloud appeared on this turn.
  var qAppeared: bool
  // What the battle offers: the reports, and the slot levels to cast with.
  var qReports: Set[(CloudkillTarget, CloudkillTrigger)]
  var qCastLevels: Set[int]
  var qSavingThrow: SavingThrowQuestion
  // Scenario bound only: in half of the traces nothing but damage ends a cloud,
  // so that some clouds move more than once.
  var qCalm: bool

  // spells.md:244, with an ability modifier of 3 and a Proficiency Bonus of 2.
  pure val SPELL_SAVE_DC: int = 8 + 3 + 2
  // Halved damage drops most casters, and one with 40 can stand after a save of
  // more than DC 10. A creature with 100 outlasts several clouds.
  pure val CASTER_OPENING_HIT_POINTS: Set[int] = Set(5, 10, 15, 40)
  pure val OPENING_HIT_POINTS: Set[int] = Set(5, 10, 40, 100)
  pure val CREATURES: Set[CloudkillTarget] =
    Set(CloudkillCaster, PrimaryCloudkillTarget, SecondaryCloudkillTarget)
  pure val MOVEMENT_ORDERS: Set[List[CloudkillTarget]] =
    CREATURES.allListsUpTo(CREATURES.size()).filter(
      order => order.foldl(Set(), (seen, creature) => seen.union(Set(creature))).size() ==
        order.length()
    )
  // The table reports these. The movement asks for its own creatures.
  pure val REPORTED_TRIGGERS: Set[CloudkillTrigger] =
    Set(
      CloudkillAppearsInArea,
      CloudkillCreatureEntersArea,
      CloudkillCreatureEndsTurnInArea,
    )
  pure val D8: List[CloudkillD8Pip] =
    List(
      CloudkillD8One,
      CloudkillD8Two,
      CloudkillD8Three,
      CloudkillD8Four,
      CloudkillD8Five,
      CloudkillD8Six,
      CloudkillD8Seven,
      CloudkillD8Eight,
    )

  pure def hitPoints(cloudkill: CloudkillSemanticState, creature: CloudkillTarget): int =
    match creature {
      | CloudkillCaster => cloudkill.casterHitPoints
      | PrimaryCloudkillTarget => cloudkill.primaryTargetHitPoints
      | SecondaryCloudkillTarget => cloudkill.secondaryTargetHitPoints
    }

  pure def isStanding(cloudkill: CloudkillSemanticState, creature: CloudkillTarget): bool =
    hitPoints(cloudkill, creature) > 0

  pure def damageDiceOf(cloudkill: CloudkillSemanticState): int =
    match cloudkill.lifecycle {
      | CloudkillActive(cloud) => cloud.damageDice
      | _ => 0
    }

  pure def savingThrowQuestion(cloudkill: CloudkillSemanticState): SavingThrowQuestion =
    match cloudkill.pending {
      | CloudkillSavingThrowPending(_) =>
          SpellSavingThrow({ ability: CloudkillConstitutionSave, dc: SPELL_SAVE_DC })
      | CloudkillConcentrationSavingThrowPending(data) =>
          ConcentrationSavingThrow({
            dc: concentrationSavingThrowDc(
              cloudkillTransactionResolution(data.transaction).casterDamage
            ),
          })
      | _ => NoSavingThrow
    }

  pure def rolledDice(count: int, firstDie: int, otherDice: int): List[CloudkillD8Pip] =
    range(1, count).foldl(
      List(D8.nth(firstDie - 1)),
      (dice, _) => dice.append(D8.nth(otherDice - 1))
    )

  pure def isReportTime(
    creature: CloudkillTarget,
    trigger: CloudkillTrigger,
    acting: CloudkillTarget,
    appeared: bool,
  ): bool =
    match trigger {
      | CloudkillAppearsInArea => appeared
      | CloudkillCreatureEndsTurnInArea => creature == acting
      | CloudkillCreatureEntersArea => true
      | CloudkillMovesIntoSpace => false
    }

  action become(
    cloudkill: CloudkillSemanticState,
    acting: CloudkillTarget,
    slotLevels: Set[int],
    appeared: bool,
    calm: bool,
  ): bool = {
    val settled = cloudkill.pending == NoCloudkillPendingResolution
    all {
      qCloudkill' = cloudkill,
      qActing' = acting,
      qSlotLevels' = slotLevels,
      qAppeared' = appeared,
      qCalm' = calm,
      qSavingThrow' = savingThrowQuestion(cloudkill),
      qReports' = tuples(CREATURES, REPORTED_TRIGGERS).filter(((creature, trigger)) =>
        settled and
          isReportTime(creature, trigger, acting, appeared) and
          cloudkillTriggerCanResolve(cloudkill, creature, trigger, true)
      ),
      qCastLevels' =
        if (
          settled and
          acting == CloudkillCaster and
          cloudkill.actionAvailable and
          isStanding(cloudkill, CloudkillCaster)
        )
          slotLevels
        else
          Set(),
    }
  }

  action becomeSameTurn(cloudkill: CloudkillSemanticState): bool =
    become(cloudkill, qActing, qSlotLevels, qAppeared, qCalm)

  action init = {
    nondet casterHitPoints = CASTER_OPENING_HIT_POINTS.oneOf()
    nondet primaryHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet secondaryHitPoints = OPENING_HIT_POINTS.oneOf()
    nondet calm = Set(true, false).oneOf()
    become(
      {
        ...initialCloudkillSemanticState,
        casterHitPoints: casterHitPoints,
        primaryTargetHitPoints: primaryHitPoints,
        secondaryTargetHitPoints: secondaryHitPoints,
      },
      CloudkillCaster,
      Set(5, 6, 9),
      false,
      calm,
    )
  }

  // A new cast ends the Concentration on the cloud before it.
  action doCast = {
    nondet slotLevel = qCastLevels.oneOf()
    become(
      resolveCloudkillCast({ ...qCloudkill, slotAvailable: true }, slotLevel),
      qActing,
      qSlotLevels.exclude(Set(slotLevel)),
      true,
      qCalm,
    )
  }

  action doReport = {
    nondet report = qReports.oneOf()
    all {
      isStanding(qCloudkill, report._1),
      becomeSameTurn(
        discoverCloudkillAreaTrigger(qCloudkill, report._1, report._2, true)
      ),
    }
  }

  action doAnswerSavingThrow = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qCloudkill.pending {
        | CloudkillSavingThrowPending(_) => true
        | _ => false
      },
      becomeSameTurn(resolveCloudkillSavingThrow(qCloudkill, succeeded)),
    }
  }

  action doAnswerDamage = {
    nondet firstDie = 1.to(8).oneOf()
    nondet otherDice = 1.to(8).oneOf()
    all {
      match qCloudkill.pending {
        | CloudkillDamagePending(_) => true
        | _ => false
      },
      becomeSameTurn(
        resolveCloudkillDamage(
          qCloudkill,
          rolledDice(damageDiceOf(qCloudkill), firstDie, otherDice),
        )
      ),
    }
  }

  action doAnswerConcentration = {
    nondet succeeded = Set(true, false).oneOf()
    all {
      match qCloudkill.pending {
        | CloudkillConcentrationSavingThrowPending(_) => true
        | _ => false
      },
      becomeSameTurn(
        resolveCloudkillSourceConcentrationSavingThrow(qCloudkill, succeeded)
      ),
    }
  }

  // Scenario bound only: the caster doesn't let a turn pass that could bring a
  // cloud.
  action doEndTurn = all {
    qCloudkill.pending == NoCloudkillPendingResolution,
    qCastLevels == Set() or cloudkillIsActive(qCloudkill),
    match qActing {
      | CloudkillCaster =>
          become(
            endCloudkillCasterTurn(qCloudkill),
            PrimaryCloudkillTarget,
            qSlotLevels,
            false,
            qCalm,
          )
      | PrimaryCloudkillTarget =>
          become(
            resetCloudkillSavedThisTurn(qCloudkill),
            SecondaryCloudkillTarget,
            qSlotLevels,
            false,
            qCalm,
          )
      | SecondaryCloudkillTarget =>
          all {
            not(cloudkillIsActive(qCloudkill)),
            become(
              { ...qCloudkill, turnRole: CloudkillCasterTurn, actionAvailable: true },
              CloudkillCaster,
              qSlotLevels,
              false,
              qCalm,
            ),
          }
    },
  }

  // The last turn before the caster's ends, and the cloud moves.
  action doCloudMoves = {
    nondet order =
      MOVEMENT_ORDERS.filter(
        order => order.foldl(true, (all_, creature) => all_ and isStanding(qCloudkill, creature))
      ).oneOf()
    all {
      qActing == SecondaryCloudkillTarget,
      qCloudkill.pending == NoCloudkillPendingResolution,
      cloudkillIsActive(qCloudkill),
      become(
        beginCloudkillSourceTurn(
          qCloudkill,
          CloudkillMovementBeforeOtherOccurrence,
          order,
        ),
        CloudkillCaster,
        qSlotLevels,
        false,
        qCalm,
      ),
    }
  }

  action doMeasureWind = {
    nondet strong = Set(true, false).oneOf()
    all {
      not(qCalm),
      qCloudkill.pending == NoCloudkillPendingResolution,
      cloudkillIsActive(qCloudkill),
      becomeSameTurn(disperseCloudkill(qCloudkill, strong)),
    }
  }

  // The caster may do this on any turn (rules-glossary.md:453), but the battle
  // offers it on the caster's own turn only.
  action doEndConcentration = all {
    not(qCalm),
    qActing == CloudkillCaster,
    qCloudkill.pending == NoCloudkillPendingResolution,
    cloudkillIsActive(qCloudkill),
    becomeSameTurn(endCloudkillConcentration(qCloudkill)),
  }

  // Quint picks among the enabled branches. The end of a turn stands here more
  // than once, so that the table reports less often and the cloud moves more. A
  // rare `nondet` guard in doReport can't do that: Quint picks again until it holds.
  action step = any {
    doCast,
    doReport,
    doAnswerSavingThrow,
    doAnswerDamage,
    doAnswerConcentration,
    doEndTurn,
    doEndTurn,
    doEndTurn,
    doCloudMoves,
    doCloudMoves,
    doCloudMoves,
    doMeasureWind,
    doEndConcentration,
  }
}
