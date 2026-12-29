module battleRuntimeReadyRayShield {
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import hitPointRecovery.* from "../shared-algebras/proofs/rule-core/hit-point-recovery"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import actionTurnProcedures.movementCostFeet from "../shared-algebras/proofs/rule-core/action-turn-procedures"

  type Phase = RayAttack | ShieldOffer | Restored | Refused | Cold | Rebuke | ShiftComplete | DruidTurn
  type View = {
    actor: str, frontier: str, hp: int, speed: int, armorClass: int,
    shieldUses: int, pactSpent: int, fighterReaction: bool, wizardReaction: bool,
    druidConcentrating: bool, acceptedNatural: int, acceptedTotal: int,
    offeredReactions: Set[str],
    bonusAvailable: bool, secondWindUses: int, movementCount: int,
    movementCost: int, normalMoveBudget: int, regularMovementSpent: int,
  }

  var phase: Phase
  var castShield: bool
  var view: View

  pure def vitals(hp: int): CreatureVitals = {
    kind: PlayerCharacter, hitPoints: hp, hitPointMaximum: 40,
    temporaryHitPoints: 0, dead: false, unconscious: false,
  }

  pure def hits(natural: int, total: int, ac: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: total, armorClass: ac, criticalThreshold: 20,
    }))

  // Spike Growth dealt 2 + 2 to a Fighter at 22 HP. Tactical Shift has
  // already spent Second Wind and its Bonus Action, with healing still owed.
  // The other Wizard released the held Ray with their own Reaction.
  // SRD classes.md:4794–4800,4830–4832; spells.md:5140–5145;
  // rules-glossary.md:1195–1208.
  action initialize(shield: bool): bool = all {
    phase' = RayAttack,
    castShield' = shield,
    view' = {
      actor: "Fighter", frontier: "attackRoll", hp: 18, speed: 30, armorClass: 10,
      shieldUses: 1, pactSpent: 0, fighterReaction: true, wizardReaction: false,
      druidConcentrating: true, acceptedNatural: 0, acceptedTotal: 0,
      offeredReactions: Set(), bonusAvailable: false,
      secondWindUses: 2, movementCount: 0, movementCost: 0,
      normalMoveBudget: 0, regularMovementSpent: 0,
    },
  }

  action initAcceptShield = initialize(true)
  action initDeclineShield = initialize(false)

  action change(fromPhase: Phase, toPhase: Phase, nextView: View): bool = all {
    phase == fromPhase,
    phase' = toPhase,
    castShield' = castShield,
    view' = nextView,
  }

  action doAnswerAttack = {
    nondet natural = Set(9).oneOf()
    val total = natural + 5
    all {
      hits(natural, total, view.armorClass),
      change(RayAttack, ShieldOffer, {
        ...view, frontier: "attackHit:Fighter:castTriggeredReactionSpell:Fighter:castTriggeredReactionSpell",
        acceptedNatural: natural, acceptedTotal: total,
        // Magic Initiate allows either its free cast or an available spell
        // slot. This Fighter also has an unspent Pact slot. SRD feats.md:39.
        offeredReactions: Set("shield:spellAccessFreeCast", "shield:spellSlot"),
      }),
    }
  }

  action doRestoreShield = change(ShieldOffer, Restored, view)
  action doRefuseStaleAttack = change(Restored, Refused, view)

  pure def noOffer(world: View): View = {
    ...world, acceptedNatural: 0, acceptedTotal: 0,
    offeredReactions: Set(),
  }

  pure def finishShift(world: View): View = {
    val healed = applyHitPointHealing(
      vitals(world.hp), resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery, 3 + 5,
    )
    val cleared = noOffer(world)
    {
      ...cleared, frontier: "settled", hp: healed.vitals.hitPoints,
      movementCount: 1, movementCost: movementCostFeet({ distanceFeet: 5, extraCostFeet: 5 }),
      normalMoveBudget: world.speed,
    }
  }

  // Shield applies its +5 AC to the triggering roll as well. Magic Initiate
  // spends the free cast and the Defender spends their Reaction. No damage or
  // Speed change follows the same roll becoming a miss. SRD spells.md:4505–4512,
  // 4905–4915; feats.md:31–39; playing-the-game.md:340,389–393.
  action doAcceptShield = {
    val raisedAc = view.armorClass + 5
    all {
      castShield,
      view.fighterReaction and view.shieldUses == 1,
      not(hits(view.acceptedNatural, view.acceptedTotal, raisedAc)),
      change(Refused, ShiftComplete, finishShift({
        ...view, armorClass: raisedAc, shieldUses: view.shieldUses - 1,
        fighterReaction: false,
      })),
    }
  }

  action doDeclineShield = {
    val cleared = noOffer(view)
    all {
      not(castShield),
      change(Refused, Cold, { ...cleared, frontier: "rolledDice" }),
    }
  }

  // The table supplied sight and range to the attacking Wizard. Untouched
  // Reaction and Pact slot make Rebuke legal on this damage. SRD spells.md:3125–3134.
  action doAnswerCold = {
    nondet cold = Set(4).oneOf()
    val damaged = applyResolvedDamageToPositiveHitPoints(vitals(view.hp), cold).vitals
    change(Cold, Rebuke, {
      ...view, hp: damaged.hitPoints, speed: view.speed - 10,
      frontier: "afterDamage:Fighter:castTriggeredReactionSpell",
      offeredReactions: Set("hellish_rebuke:spellSlot"),
    })
  }

  action doDeclineRebuke = change(Rebuke, ShiftComplete, finishShift(view))
  action doFighterEndTurn = change(ShiftComplete, DruidTurn, {
    ...view, actor: "Druid", bonusAvailable: true, normalMoveBudget: 0,
  })

  action step = any {
    doAnswerAttack, doRestoreShield, doRefuseStaleAttack, doAcceptShield, doDeclineShield,
    doAnswerCold, doDeclineRebuke, doFighterEndTurn,
  }
}
