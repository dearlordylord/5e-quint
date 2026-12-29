module battleRuntimeNestedCoreReadyRays {
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import hitPointRecovery.* from "../shared-algebras/proofs/rule-core/hit-point-recovery"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"

  type Phase =
    | FirstRayResponse | SecondTarget | SecondAttack | SecondRestored | SecondRetry
    | SecondDamage | SecondResponse | StaleRefused | ResponseRestored | FirstRebuke
    | ShiftComplete | DruidTurn
  type ParentRead = { caster: str, hp: int, speed: int, movementSpent: int }
  type View = {
    actor: str,
    frontier: str,
    damageSource: str,
    hp: int,
    speed: int,
    movementCount: int,
    movementCost: int,
    normalMoveBudget: int,
    bonusAvailable: bool,
    secondWindUses: int,
    wizardReaction: bool,
    secondWizardReaction: bool,
    secondWizardReady: bool,
    secondWizardConcentrating: bool,
    druidConcentrating: bool,
    parentReads: List[ParentRead],
  }

  var phase: Phase
  var withRebuke: bool
  var view: View

  pure val readyResponse = "afterDamage:Wizard B:releaseReadiedSpell"
  pure val rebukeResponse = "afterDamage:Fighter:castTriggeredReactionSpell"
  pure val bothResponses = "afterDamage:Fighter:castTriggeredReactionSpell:Wizard B:releaseReadiedSpell"
  pure val walkSpeed = 30
  pure val raySlow = 10

  pure def vitals(hp: int): CreatureVitals = {
    kind: PlayerCharacter, hitPoints: hp, hitPointMaximum: 40,
    temporaryHitPoints: 0, dead: false, unconscious: false,
  }

  pure def attackHits(natural: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + 5, armorClass: 13, criticalThreshold: 20,
    }))

  // Ready uses each Wizard's own Concentration and Reaction. The table gives
  // each separately perceivable harm; B declines the Spike occurrence.
  // SRD 5.2.1 rules-glossary.md:451–459,1195–1208; playing-the-game.md:691–697.
  // Tactical Shift moved first. Spike Growth dealt 2 + 2; A's Ray dealt 4.
  // SRD classes.md:4794–4800,4830–4832 and spells.md:4505–4512,5140–5145.
  action initialize(rebuke: bool): bool = all {
    phase' = FirstRayResponse,
    withRebuke' = rebuke,
    view' = {
      actor: "Fighter",
      frontier: if (rebuke) bothResponses else readyResponse,
      damageSource: "Wizard", hp: 22 - 4 - 4, speed: walkSpeed - raySlow,
      movementCount: 0, movementCost: 0, normalMoveBudget: 0,
      bonusAvailable: false, secondWindUses: 2, wizardReaction: false,
      secondWizardReaction: true, secondWizardReady: true,
      secondWizardConcentrating: true, druidConcentrating: true, parentReads: [],
    },
  }

  action initMiss = initialize(false)
  action initHit = initialize(true)

  action change(fromPhase: Phase, toPhase: Phase, nextView: View): bool = all {
    phase == fromPhase,
    phase' = toPhase,
    withRebuke' = withRebuke,
    view' = nextView,
  }

  action doSelectSecondRay = change(FirstRayResponse, SecondTarget, {
    ...view, frontier: "Wizard B:targetChoice", damageSource: "",
    secondWizardReaction: false,
  })
  action doTargetSecondRay = change(SecondTarget, SecondAttack, {
    ...view, frontier: "Wizard B:attackRoll",
  })

  action doRestoreSecondRayAttack = all {
    not(withRebuke),
    change(SecondAttack, SecondRestored, view),
  }

  // A valid miss still grants no authority to the unasked damage or to a live
  // parent resume when the complete batch is refused.
  action doRejectMissWithUnaskedDamage = {
    nondet natural = Set(1).oneOf()
    all {
      not(attackHits(natural)),
      change(SecondRestored, SecondRetry, view),
    }
  }

  pure def readWorld(caster: str, world: View): ParentRead = {
    caster: caster, hp: world.hp, speed: world.speed, movementSpent: 0,
  }

  pure def finishShift(world: View): View = {
    val healed = applyHitPointHealing(
      vitals(world.hp), resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery, 3 + 5,
    )
    {
      ...world, frontier: "settled", damageSource: "", hp: healed.vitals.hitPoints,
      secondWizardReady: false, secondWizardConcentrating: false,
      movementCount: 1, movementCost: movementCostFeet({ distanceFeet: 5, extraCostFeet: 5 }),
      normalMoveBudget: world.speed,
      parentReads: world.parentReads.append(readWorld("Wizard", world)),
    }
  }

  action doMissSecondRay = {
    nondet natural = Set(1).oneOf()
    all {
      not(attackHits(natural)),
      change(SecondRetry, ShiftComplete, finishShift(view)),
    }
  }

  action doHitSecondRay = {
    nondet natural = Set(15).oneOf()
    all {
      withRebuke,
      attackHits(natural),
      change(SecondAttack, SecondDamage, { ...view, frontier: "Wizard B:rolledDice" }),
    }
  }

  // The same spell never doubles its overlapping modifier. Both damage
  // occurrences separately permit Rebuke given the supplied sight and range
  // (SRD spells.md:252–254,3125–3134). B's live caller awaits B's response.
  action doRollSecondRayDamage = {
    nondet cold = Set(4).oneOf()
    val damaged = applyResolvedDamageToPositiveHitPoints(vitals(view.hp), cold).vitals
    change(SecondDamage, SecondResponse, {
      ...view, frontier: rebukeResponse, damageSource: "Wizard B",
      hp: damaged.hitPoints, speed: walkSpeed - raySlow,
      secondWizardReady: false, secondWizardConcentrating: false,
    })
  }

  action doRejectPreviousResponse = change(SecondResponse, StaleRefused, view)
  action doRestoreSecondRayResponse = change(StaleRefused, ResponseRestored, view)

  action doDeclineSecondRayResponse = change(ResponseRestored, FirstRebuke, {
    ...view, damageSource: "Wizard",
    parentReads: [readWorld("Wizard B", view)],
  })
  action doDeclineFirstRayResponse = change(FirstRebuke, ShiftComplete, finishShift(view))
  action doFighterEndTurn = change(ShiftComplete, DruidTurn, {
    ...view, actor: "Druid", bonusAvailable: true, normalMoveBudget: 0,
  })

  action step = any {
    doSelectSecondRay, doTargetSecondRay, doRestoreSecondRayAttack,
    doRejectMissWithUnaskedDamage, doMissSecondRay, doHitSecondRay, doRollSecondRayDamage,
    doRejectPreviousResponse, doRestoreSecondRayResponse, doDeclineSecondRayResponse,
    doDeclineFirstRayResponse, doFighterEndTurn,
  }
}
