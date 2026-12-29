module battleRuntimeTacticalShiftCoreReturn {
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import hitPointRecovery.* from "../shared-algebras/proofs/rule-core/hit-point-recovery"
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"
  import spellDamageProjectionCore.* from "../shared-algebras/proofs/rule-core/spell-damage-projection-core"
  import damageComponentAdjustments.ColdDamage from "../shared-algebras/proofs/rule-core/damage-component-adjustments"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import battleRuntimePersistentAreaCore.* from "./battle-runtime-persistent-area-core"

  // SRD 5.2.1 classes.md:4674–4678, 4794–4800, 4830–4832;
  // spells.md:4501–4512, 5136–5147; rules-glossary.md:723–725, 1199–1208,
  // 1295–1297. The table chooses move first, observes 5 feet of travel in the
  // known Spike Growth area and perceivable injury, and supplies a legal spell
  // target within range. Those facts describe the scene, not geometry inference.
  type Phase =
    | DruidTurn | SpikeCast | WizardTurn | RayHeld | FighterTurn
    | HealingRoll | HealingUse | HealingOrder | ShiftPath | SpikeRoll
    | SpikeResponse | RayTarget | RayAttack | RayRestored | RayRetry
    | RayDamage | ShiftComplete | NextDruidTurn
  type DamageReceipt = { source: str, target: str, amount: int, hpLoss: int, hit: bool }
  type View = {
    actor: str,
    frontier: str,
    pendingOwner: str,
    hp: int,
    maxHp: int,
    tempHp: int,
    speed: int,
    regularMovementSpent: int,
    normalMoveBudget: int,
    movementCount: int,
    movementCost: int,
    bonusAvailable: bool,
    secondWindUses: int,
    wizardReaction: bool,
    wizardReady: bool,
    wizardConcentrating: bool,
    druidConcentrating: bool,
    druidSlotsSpent: int,
    wizardSlotsSpent: int,
    receipt: DamageReceipt,
  }

  var scene: { phase: Phase, healing: int, naturalMiss: bool, attack: AttackRollProcedureFacts, view: View }

  pure val noReceipt = { source: "", target: "", amount: 0, hpLoss: 0, hit: false }
  pure val fighterLevel = 5
  pure val walkSpeed = 30
  pure val shiftBudget = walkSpeed / 2
  pure val travel = 5
  pure val terrainCost = movementCostFeet({ distanceFeet: travel, extraCostFeet: travel })
  pure def wizardAttack(natural: int): AttackRollProcedureFacts = {
    naturalD20: natural, total: natural + 5, armorClass: 13, criticalThreshold: 20,
  }
  pure def vitals(view: View): CreatureVitals = {
    kind: PlayerCharacter, hitPoints: view.hp, hitPointMaximum: view.maxHp,
    temporaryHitPoints: view.tempHp, dead: false, unconscious: false,
  }

  action initialize(maxHp: int, tempHp: int, naturalMiss: bool): bool = scene' = {
    phase: DruidTurn, healing: 0, naturalMiss: naturalMiss, attack: wizardAttack(15),
    view: {
      actor: "Druid", frontier: "settled", pendingOwner: "", hp: 22, maxHp: maxHp,
      tempHp: tempHp, speed: walkSpeed, regularMovementSpent: 0,
      normalMoveBudget: 0, movementCount: 0, movementCost: 0,
      bonusAvailable: true, secondWindUses: 3, wizardReaction: true,
      wizardReady: false, wizardConcentrating: false, druidConcentrating: false,
      druidSlotsSpent: 0, wizardSlotsSpent: 0, receipt: noReceipt,
    },
  }
  action initOrdinaryHit = initialize(40, 0, false)
  // CON +0, 10 HP at level 1, then d10 rolls of 3, 4, 4, 4. See SRD
  // character-creation.md:594–619, 775. The cap distinguishes healing before
  // and after the Ray even in final HP (playing-the-game.md:1207).
  action initBufferedHit = initialize(25, 2, false)
  action initNaturalMiss = initialize(40, 0, true)

  action change(fromPhase: Phase, toPhase: Phase, view: View): bool = all {
    scene.phase == fromPhase,
    scene' = { ...scene, phase: toPhase, view: view },
  }
  action ask(fromPhase: Phase, toPhase: Phase, question: str, owner: str): bool =
    change(fromPhase, toPhase, { ...scene.view, frontier: question, pendingOwner: owner })

  action doCastSpikeGrowth = change(DruidTurn, SpikeCast, {
    ...scene.view, druidConcentrating: true, druidSlotsSpent: scene.view.druidSlotsSpent + 1,
  })
  action doDruidEndTurn = change(SpikeCast, WizardTurn, scene.view.with("actor", "Wizard"))
  action doReadyRay = change(WizardTurn, RayHeld, {
    ...scene.view, wizardReady: true, wizardConcentrating: true,
  })
  action doWizardEndTurn = change(RayHeld, FighterTurn, {
    ...scene.view, actor: "Fighter", normalMoveBudget: walkSpeed,
  })
  action doOfferSecondWind = change(FighterTurn, HealingRoll, {
    ...scene.view, frontier: "rolledDice", pendingOwner: "Second Wind", normalMoveBudget: 0,
  })
  action doRollHealing = {
    nondet healingDie = Set(2, 3, 4).oneOf()
    all {
      scene.phase == HealingRoll,
      scene' = {
        ...scene, phase: HealingUse, healing: healingDie + fighterLevel,
        view: scene.view.with("frontier", "unitFeatureDecision"),
      },
    }
  }
  action doUseSecondWind = ask(HealingUse, HealingOrder, "unitFeatureDecision", "Second Wind")
  action doChooseMoveFirst = ask(HealingOrder, ShiftPath, "movement", "Second Wind")
  action doMoveThroughSpikes = all {
    terrainCost <= shiftBudget,
    ask(ShiftPath, SpikeRoll, "rolledDice", "Second Wind"),
  }
  action doRollSpikeDamage = {
    // Always positive ordinary HP loss in every scene variant. The second die is
    // a generated answer, with the two-or-three HP loss behind two Temporary HP.
    nondet firstSpikeDie = Set(2).oneOf()
    nondet secondSpikeDie = Set(2, 3).oneOf()
    val amount = persistentAreaMovementDamageAmount(firstSpikeDie + secondSpikeDie, travel, 5)
    val before = vitals(scene.view)
    val after = applyResolvedDamageToPositiveHitPoints(before, amount).vitals
    change(SpikeRoll, SpikeResponse, {
      ...scene.view, frontier: "afterDamage:Wizard:releaseReadiedSpell", hp: after.hitPoints,
      tempHp: after.temporaryHitPoints, bonusAvailable: false, secondWindUses: scene.view.secondWindUses - 1,
      receipt: { source: "Druid", target: "Fighter", amount: amount, hpLoss: before.hitPoints - after.hitPoints, hit: false },
    })
  }
  action doReleaseRay = all {
    scene.view.wizardReady and scene.view.wizardReaction and scene.view.wizardConcentrating,
    change(SpikeResponse, RayTarget, {
      ...scene.view, frontier: "targetChoice", pendingOwner: "Ready Ray", wizardReaction: false,
    }),
  }
  action doTargetRay = ask(RayTarget, RayAttack, "attackRoll", "Ready Ray")
  action doRestoreRay = ask(RayAttack, RayRestored, "attackRoll", "Ready Ray")
  action doRejectRay = ask(RayRestored, RayRetry, "attackRoll", "Ready Ray")

  pure def finishShift(view: View, afterRay: CreatureVitals, speed: int, healing: int): View = {
    val healed = applyHitPointHealing(afterRay, resetDeathSavingThrowLifecycle, NoPositiveHitPointUnconsciousRecovery, healing)
    {
      ...view, frontier: "settled", pendingOwner: "", hp: healed.vitals.hitPoints,
      tempHp: healed.vitals.temporaryHitPoints, speed: speed, normalMoveBudget: speed,
      movementCount: view.movementCount + 1, movementCost: view.movementCost + terrainCost,
      wizardReady: false, wizardConcentrating: false, receipt: noReceipt,
    }
  }
  action doCorrectRayAttack = {
    nondet natural = (if (scene.naturalMiss) Set(1) else Set(14, 15, 16)).oneOf()
    val attack = wizardAttack(natural)
    val hits = attackRollOutcomeHits(resolveAttackRoll(attack))
    all {
      scene.phase == RayRetry,
      scene' = if (hits) {
        ...scene, phase: RayDamage, attack: attack, view: scene.view.with("frontier", "rolledDice"),
      } else {
        ...scene, phase: ShiftComplete, attack: attack,
        view: finishShift(scene.view, vitals(scene.view), walkSpeed, scene.healing),
      },
    }
  }
  action doRollRayDamage = {
    nondet cold = Set(2, 3, 4).oneOf()
    val ray = resolveSpellAttackDamageBranch({
      attackRoll: scene.attack, damageType: ColdDamage,
      hitProjections: Set(SpellAttackSpeedReductionHitProjection), baseDamageDice: 1,
      maximumBaseDamageDice: 4, rolledDamageDiceCount: 1, damageDieSize: 8, damageRoll: cold,
    })
    val after = applyResolvedDamageToPositiveHitPoints(vitals(scene.view), ray.damageAmount).vitals
    val speed = walkSpeed - (if (ray.hitProjections.contains(SpellAttackSpeedReductionHitProjection)) 10 else 0)
    change(RayDamage, ShiftComplete, finishShift(scene.view, after, speed, scene.healing))
  }
  // Ray's Speed reduction expires at the start of the Wizard's turn. The
  // Fighter ends into the Druid's turn, so keep the Speed from the Ray branch.
  action doFighterEndTurn = change(ShiftComplete, NextDruidTurn, {
    ...scene.view, actor: "Druid", bonusAvailable: true, normalMoveBudget: 0,
  })

  action step = any {
    doCastSpikeGrowth, doDruidEndTurn, doReadyRay, doWizardEndTurn, doOfferSecondWind,
    doRollHealing, doUseSecondWind, doChooseMoveFirst, doMoveThroughSpikes, doRollSpikeDamage,
    doReleaseRay, doTargetRay, doRestoreRay, doRejectRay, doCorrectRayAttack,
    doRollRayDamage, doFighterEndTurn,
  }
}
