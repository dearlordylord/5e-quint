module battleRuntimeTripRayRebuke {
  import unitFeatureCunningStrikeCore.* from "../shared-algebras/proofs/rule-core/unit-feature-cunning-strike-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import damageComponentAdjustments.* from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import spellDamageProjectionCore.* from "../shared-algebras/proofs/rule-core/spell-damage-projection-core"
  import spellSlotExpenditure.* from "../shared-algebras/proofs/rule-core/spell-slot-expenditure"

  // SRD 5.2.1 classes.md:7073–7081, playing-the-game.md:1255,
  // rules-glossary.md:1201–1208 and spells.md:3129–3134. A90 orders the
  // failed Trip save's reaction before the triggering hit's damage response.
  type Phase =
    | WizardTurn | RayReadied | RogueTurn | DaggerTarget | DaggerAttack
    | SneakAttackChoice | TripChoice | DaggerDamage | TripSave | FailedTrip
    | RayTarget | RayAttack | RestoredRayAttack | RejectedRayAttack
    | RayDamage | RayResponse | DaggerResponse | RebukeResponse
    | AttackComplete | WarlockTurn

  type Receipt = { source: str, target: str, amount: int, hpLoss: int, hitTotal: int, hitNaturalD20: int }
  type View = {
    actor: str,
    frontier: str,
    rogueHp: int,
    rogueSpeedDelta: int,
    warlockHp: int,
    warlockTempHp: int,
    wizardReady: bool,
    wizardConcentrating: bool,
    wizardReaction: bool,
    rogueReaction: bool,
    warlockReaction: bool,
    wizardSlots: int,
    rogueSlots: int,
    warlockSlots: int,
    actionSpent: bool,
    prone: bool,
    receipt: Receipt,
  }

  var scene: {
    phase: Phase,
    daggerAmount: int,
    daggerReceipt: Receipt,
    view: View,
  }

  pure val noReceipt = { source: "", target: "", amount: 0, hpLoss: 0, hitTotal: 0, hitNaturalD20: 0 }
  pure val daggerAttack = { naturalD20: 9, total: 15, armorClass: 10, criticalThreshold: 20 }
  pure val rayAttack = { naturalD20: 15, total: 20, armorClass: 13, criticalThreshold: 20 }
  pure val sneakAttack = { dealtSneakAttackDamage: true, sneakAttackDiceAvailable: 3 }
  pure val rebukeSlot: SpellSlotExpenditureRequest = SpellSlotExpenditureRequired({ slotLevel: 1 })

  action initFor(temporaryHitPoints: int): bool = scene' = {
    phase: WizardTurn,
    daggerAmount: 0,
    daggerReceipt: noReceipt,
    view: {
      actor: "W",
      frontier: "settled",
      rogueHp: 30,
      rogueSpeedDelta: 0,
      warlockHp: 24,
      warlockTempHp: temporaryHitPoints,
      wizardReady: false,
      wizardConcentrating: false,
      wizardReaction: true,
      rogueReaction: true,
      warlockReaction: true,
      wizardSlots: 0,
      rogueSlots: 0,
      warlockSlots: 0,
      actionSpent: false,
      prone: false,
      receipt: noReceipt,
    },
  }

  action initNoTempHp = initFor(0)
  action initPartialTempHp = initFor(10)
  action initFullTempHp = initFor(18)

  pure def positiveVitals(hp: int, maximum: int, temp: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hp,
    hitPointMaximum: maximum,
    temporaryHitPoints: temp,
    dead: false,
    unconscious: false,
  }

  action ask(fromPhase: Phase, toPhase: Phase, frontier: str): bool = all {
    scene.phase == fromPhase,
    scene' = { ...scene, phase: toPhase, view: scene.view.with("frontier", frontier) },
  }

  action doReadyRay = all {
    scene.phase == WizardTurn,
    scene' = {
      ...scene, phase: RayReadied,
      view: { ...scene.view, wizardReady: true, wizardConcentrating: true, actionSpent: true },
    },
  }
  action doWizardEndTurn = all {
    scene.phase == RayReadied,
    scene' = {
      ...scene, phase: RogueTurn,
      view: { ...scene.view, actor: "R", actionSpent: false },
    },
  }

  action doOpenDagger = ask(RogueTurn, DaggerTarget, "targetChoice")
  action doTargetDagger = ask(DaggerTarget, DaggerAttack, "attackRoll")
  action doHitDagger = all {
    attackRollOutcomeHits(resolveAttackRoll(daggerAttack)),
    ask(DaggerAttack, SneakAttackChoice, "triggeredUseDecision"),
  }
  action doTakeSneakAttack = ask(SneakAttackChoice, TripChoice, "cunningStrikeOption")
  action doPayTrip = all {
    cunningStrikeAvailable(sneakAttack, CunningStrikeTrip),
    ask(TripChoice, DaggerDamage, "rolledDice"),
  }
  action doRollDaggerDamage = {
    nondet dagger = Set(4).oneOf()
    nondet sneakFirst = Set(6).oneOf()
    nondet sneakSecond = Set(5).oneOf()
    // Dagger [4], Dex +3, and Sneak Attack [6, 5] after Trip costs one die.
    val paidDice = cunningStrikeSneakAttackDiceAfterCost(sneakAttack, CunningStrikeTrip)
    all {
      scene.phase == DaggerDamage,
      paidDice == 2,
      scene' = {
        ...scene, phase: TripSave, daggerAmount: dagger + 3 + sneakFirst + sneakSecond,
        view: scene.view.with("frontier", "savingThrowOutcome"),
      },
    }
  }
  action doFailTrip = {
    val before = positiveVitals(scene.view.warlockHp, 24, scene.view.warlockTempHp)
    val after = applyResolvedDamageToPositiveHitPoints(before, scene.daggerAmount).vitals
    all {
      scene.phase == TripSave,
      scene' = {
        ...scene, phase: FailedTrip,
        daggerReceipt: {
          source: "R", target: "V", amount: scene.daggerAmount,
          hpLoss: before.hitPoints - after.hitPoints, hitTotal: daggerAttack.total, hitNaturalD20: daggerAttack.naturalD20,
        },
        view: {
          ...scene.view, frontier: "saveFailed:W:releaseReadiedSpell",
          warlockHp: after.hitPoints, warlockTempHp: after.temporaryHitPoints, prone: true, actionSpent: true,
        },
      },
    }
  }
  action doReleaseRay = all {
    scene.phase == FailedTrip,
    scene.view.wizardReady and scene.view.wizardReaction and scene.view.wizardConcentrating,
    scene' = {
      ...scene, phase: RayTarget,
      view: {
        ...scene.view, frontier: "targetChoice",
        wizardReaction: false,
      },
    },
  }
  action doTargetRay = ask(RayTarget, RayAttack, "attackRoll")
  action doRestoreRay = ask(RayAttack, RestoredRayAttack, "attackRoll")
  action doRejectRay = ask(RestoredRayAttack, RejectedRayAttack, "attackRoll")
  action doHitRay = all {
    attackRollOutcomeHits(resolveAttackRoll(rayAttack)),
    ask(RejectedRayAttack, RayDamage, "rolledDice"),
  }

  action doRollRayDamage = {
    nondet cold = Set(4).oneOf()
    val ray = resolveSpellAttackDamageBranch({
      attackRoll: rayAttack,
      damageType: ColdDamage,
      hitProjections: Set(SpellAttackSpeedReductionHitProjection),
      baseDamageDice: 1,
      maximumBaseDamageDice: 4,
      rolledDamageDiceCount: 1,
      damageDieSize: 8,
      damageRoll: cold,
    })
    val amount = ray.damageAmount
    val before = positiveVitals(scene.view.rogueHp, 30, 0)
    val after = applyResolvedDamageToPositiveHitPoints(before, amount).vitals
    all {
      scene.phase == RayDamage,
      scene' = {
        ...scene, phase: RayResponse,
        view: {
          ...scene.view, frontier: "afterDamage:R:castTriggeredReactionSpell", rogueHp: after.hitPoints,
          wizardReady: false, wizardConcentrating: false,
          rogueSpeedDelta: if (ray.hitProjections.contains(SpellAttackSpeedReductionHitProjection)) -10 else 0,
          receipt: { source: "W", target: "R", amount: amount, hpLoss: before.hitPoints - after.hitPoints, hitTotal: rayAttack.total, hitNaturalD20: rayAttack.naturalD20 },
        },
      },
    }
  }
  action doDeclineRayResponse = all {
    scene.phase == RayResponse,
    scene.daggerReceipt.amount > 0,
    scene.view.warlockReaction,
    scene' = {
      ...scene, phase: DaggerResponse,
      view: {
        ...scene.view, frontier: "afterDamage:V:castTriggeredReactionSpell",
        receipt: scene.daggerReceipt,
      },
    },
  }
  action doRebukeDagger = {
    nondet fireFirst = Set(4).oneOf()
    nondet fireSecond = Set(6).oneOf()
    val slot = { slotLedger: { slotLevel: 1, slotsRemaining: 2 - scene.view.warlockSlots }, slotSpellCastThisTurn: false }
    val payment = applySpellSlotExpenditure(slot, rebukeSlot)
    val amount = resolveSpellSaveDamageBranch({
      damageType: FireDamage,
      successPolicy: SpellHalfDamageOnSuccessfulSave,
      failedSaveProjections: Set(),
      savingThrowFailed: false,
      damageRoll: fireFirst + fireSecond,
    }).damageAmount
    val before = positiveVitals(scene.view.rogueHp, 30, 0)
    val after = applyResolvedDamageToPositiveHitPoints(before, amount).vitals
    all {
      scene.phase == DaggerResponse,
      spellSlotWasExpended(payment),
      scene' = {
        ...scene, phase: RebukeResponse,
        view: {
          ...scene.view, frontier: "afterDamage:R:castTriggeredReactionSpell", rogueHp: after.hitPoints,
          warlockReaction: false, warlockSlots: 2 - spellSlotExpenditureResultState(slot, payment).slotLedger.slotsRemaining,
          receipt: { source: "V", target: "R", amount: amount, hpLoss: before.hitPoints - after.hitPoints, hitTotal: 0, hitNaturalD20: 0 },
        },
      },
    }
  }
  action doDeclineRebukeResponse = all {
    scene.phase == RebukeResponse,
    scene' = {
      ...scene, phase: AttackComplete,
      view: { ...scene.view, frontier: "settled", receipt: noReceipt },
    },
  }
  action doRogueEndTurn = all {
    scene.phase == AttackComplete,
    scene' = {
      ...scene, phase: WarlockTurn,
      view: { ...scene.view, actor: "V", warlockReaction: true, actionSpent: false },
    },
  }

  action step = any {
    doReadyRay, doWizardEndTurn, doOpenDagger, doTargetDagger, doHitDagger,
    doTakeSneakAttack, doPayTrip, doRollDaggerDamage, doFailTrip,
    doReleaseRay, doTargetRay, doRestoreRay, doRejectRay, doHitRay,
    doRollRayDamage, doDeclineRayResponse, doRebukeDagger,
    doDeclineRebukeResponse, doRogueEndTurn,
  }
}
