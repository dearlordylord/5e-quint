module battleRuntimeCoreCallerRayResponse {
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import hitPointRecovery.* from "../shared-algebras/proofs/rule-core/hit-point-recovery"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"

  type Phase = RayDamage | Rebuke | Restored | Refused | ShiftComplete | DruidTurn
  type FighterWorld = { hp: int, speed: int, movementSpent: int }
  type DamageReceipt = { source: str, target: str, amount: int, hpLoss: int, hit: bool }
  type View = {
    actor: str,
    frontier: str,
    hp: int,
    speed: int,
    movementCount: int,
    movementCost: int,
    normalMoveBudget: int,
    bonusAvailable: bool,
    secondWindUses: int,
    damageApplications: int,
    currentDamage: DamageReceipt,
    parentReads: List[FighterWorld],
  }

  var phase: Phase
  var view: View

  pure val noDamage = { source: "", target: "", amount: 0, hpLoss: 0, hit: false }

  pure def vitals(hp: int): CreatureVitals = {
    kind: PlayerCharacter, hitPoints: hp, hitPointMaximum: 40,
    temporaryHitPoints: 0, dead: false, unconscious: false,
  }

  // The table chose movement before healing. The Fighter had 22 HP then took
  // 2 + 2 Piercing from one five-foot step through Spike Growth. Tactical
  // Shift used Second Wind's Bonus Action and one use. An allied Wizard's
  // Ready Ray hit. SRD 5.2.1 classes.md:4674–4678, 4794–4800, 4830–4832;
  // spells.md:4501–4512, 5136–5147; rules-glossary.md:723–725, 1199–1208, 1295–1297.
  action initRayDamageQuestion = all {
    phase' = RayDamage,
    view' = {
      actor: "Fighter", frontier: "rolledDice", hp: 18, speed: 30,
      movementCount: 0, movementCost: 0, normalMoveBudget: 0,
      bonusAvailable: false, secondWindUses: 2,
      damageApplications: 0, parentReads: [],
      currentDamage: { source: "Druid", target: "Fighter", amount: 4, hpLoss: 4, hit: false },
    },
  }

  action change(fromPhase: Phase, toPhase: Phase, nextView: View): bool = all {
    phase == fromPhase,
    phase' = toPhase,
    view' = nextView,
  }

  // The Fighter sees their attacker within 60 feet and can use Hellish
  // Rebuke in response to the damage. SRD 5.2.1 spells.md:3125–3134.
  // A Core caller waiting for this child's result has not read the world yet.
  action doAnswerRayDamage = {
    nondet cold = Set(4).oneOf()
    val after = applyResolvedDamageToPositiveHitPoints(vitals(view.hp), cold).vitals
    change(RayDamage, Rebuke, {
      ...view, hp: after.hitPoints, speed: view.speed - 10,
      frontier: "afterDamage:Fighter:castTriggeredReactionSpell",
      damageApplications: view.damageApplications + 1,
      currentDamage: {
        source: "Wizard", target: "Fighter", amount: cold, hpLoss: view.hp - after.hitPoints, hit: true,
      },
    })
  }

  // Reconstruction evaluates the child again in the retained starting world.
  // It recreates the 14 HP position and leaves the same answer outstanding.
  action doRestoreRebuke = change(Rebuke, Restored, {
    ...view, damageApplications: view.damageApplications + 1,
  })
  action doRejectStaleRayDamage = change(Restored, Refused, view)

  action doDeclineRebuke = {
    val parentRead = { hp: view.hp, speed: view.speed, movementSpent: 0 }
    val healed = applyHitPointHealing(
      vitals(view.hp), resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery, 3 + 5,
    )
    change(Refused, ShiftComplete, {
      ...view, frontier: "settled", hp: healed.vitals.hitPoints,
      movementCount: 1, movementCost: movementCostFeet({ distanceFeet: 5, extraCostFeet: 5 }),
      normalMoveBudget: view.speed,
      currentDamage: noDamage,
      parentReads: [parentRead],
    })
  }

  action doFighterEndTurn = change(ShiftComplete, DruidTurn, {
    ...view, actor: "Druid", bonusAvailable: true, normalMoveBudget: 0,
  })

  action step = any {
    doAnswerRayDamage, doRestoreRebuke, doRejectStaleRayDamage, doDeclineRebuke, doFighterEndTurn,
  }
}
