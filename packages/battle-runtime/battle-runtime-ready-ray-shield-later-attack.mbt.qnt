// A readied Ray of Frost is released while another Wizard casts a Ray of Frost
// at the same defender. The defender may answer the released Ray with Shield.
// The other Ray of the same turn and the next one after the defender's turn
// show how long the bonus counts.
// SRD 5.2.1: spells.md:4501-4512 (Ray of Frost), 4905-4915 (Shield);
// playing-the-game.md:338-393; rules-glossary.md:1195-1208 (Reaction).
module battleRuntimeReadyRayShieldLaterAttackMbt {
  import attackRollDamageDiceCore.* from "../shared-algebras/proofs/rule-core/attack-roll-damage-dice-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"

  type Phase =
    | RayRoll | ShieldOffer | RayDamage | TurnRoll | TurnOffer | TurnDamage
    | TurnDone | DefenderTurn | NextTurn | NextRoll | NextOffer
  type View = {
    turn: str, asks: str, shieldOffered: bool, armorClass: int,
    hp: int, reaction: bool, slotsSpent: int,
  }
  type Plan = { ray: int, castsShield: bool }

  var plan: Plan
  var phase: Phase
  var rayRoll: int
  var view: View

  pure val baseArmorClass = 10
  pure val shieldBonus = 5
  pure val rayBonus = 5
  pure val slots = 2

  action initialize(chosen: Plan): bool = all {
    plan' = chosen,
    phase' = RayRoll,
    rayRoll' = 0,
    view' = {
      turn: "turn-wizard", asks: "attackRoll", shieldOffered: false,
      armorClass: baseArmorClass, hp: 30, reaction: true, slotsSpent: 0,
    },
  }
  action initMiss = initialize({ ray: 4, castsShield: false })
  action initShieldMakesItMiss = initialize({ ray: 8, castsShield: true })
  action initShieldTooLow = initialize({ ray: 10, castsShield: true })
  action initShieldDeclined = initialize({ ray: 8, castsShield: false })
  action initCriticalHit = initialize({ ray: 20, castsShield: true })

  pure def hits(natural: int, armorClass: int): bool =
    attackRollOutcomeHits(resolveAttackRoll({
      naturalD20: natural, total: natural + rayBonus, armorClass: armorClass,
      criticalThreshold: 20,
    }))
  pure def canCastShield(now: View): bool = now.reaction and now.slotsSpent < slots
  pure def harmed(hp: int, damage: int): int =
    applyResolvedDamageToPositiveHitPoints({
      kind: PlayerCharacter, hitPoints: hp, hitPointMaximum: 30,
      temporaryHitPoints: 0, dead: false, unconscious: false,
    }, damage).vitals.hitPoints

  action go(fromPhase: Phase, toPhase: Phase, natural: int, after: View): bool = all {
    phase == fromPhase,
    phase' = toPhase,
    rayRoll' = natural,
    view' = after,
    plan' = plan,
  }
  pure def asks(now: View, question: str): View =
    { ...now, asks: question, shieldOffered: false }
  pure def offers(now: View): View =
    { ...now, asks: "attackHit", shieldOffered: true }

  // "Which you take when you are hit by an attack roll" (spells.md:4909).
  action rollRay = {
    nondet natural = Set(plan.ray).oneOf()
    if (hits(natural, view.armorClass) and canCastShield(view))
      go(RayRoll, ShieldOffer, natural, offers(view))
    else
      go(RayRoll, TurnRoll, natural, asks(view, "attackRoll"))
  }

  // "Including against the triggering attack" (spells.md:4915).
  action castShield = {
    val shielded = {
      ...view, armorClass: view.armorClass + shieldBonus, reaction: false,
      slotsSpent: view.slotsSpent + 1,
    }
    all {
      plan.castsShield,
      if (hits(rayRoll, shielded.armorClass))
        go(ShieldOffer, RayDamage, rayRoll, asks(shielded, "rolledDice"))
      else
        go(ShieldOffer, TurnRoll, rayRoll, asks(shielded, "attackRoll")),
    }
  }
  action declineShield = all {
    not(plan.castsShield),
    go(ShieldOffer, RayDamage, rayRoll, asks(view, "rolledDice")),
  }

  // A Critical Hit rolls the dice twice.
  action rollRayDamage = {
    nondet cold = Set(4).oneOf()
    val dice = if (rayRoll == 20) 2 else 1
    go(RayDamage, TurnRoll, rayRoll,
      { ...asks(view, "attackRoll"), hp: harmed(view.hp, cold * dice) })
  }

  // 8 + 5 = 13 hits Armor Class 10 and misses 15.
  action rollTurnRay = {
    nondet natural = Set(8).oneOf()
    if (not(hits(natural, view.armorClass)))
      go(TurnRoll, TurnDone, rayRoll, asks(view, "acts"))
    else if (canCastShield(view))
      go(TurnRoll, TurnOffer, rayRoll, offers(view))
    else
      go(TurnRoll, TurnDamage, rayRoll, asks(view, "rolledDice"))
  }
  action declineTurnShield =
    go(TurnOffer, TurnDamage, rayRoll, asks(view, "rolledDice"))
  action rollTurnDamage = {
    nondet cold = Set(3).oneOf()
    go(TurnDamage, TurnDone, rayRoll,
      { ...asks(view, "acts"), hp: harmed(view.hp, cold) })
  }

  // "Until the start of your next turn" (spells.md:4914).
  action endTurn = go(TurnDone, DefenderTurn, rayRoll, {
    ...view, turn: "defender", armorClass: baseArmorClass, reaction: true,
  })
  action endDefenderTurn =
    go(DefenderTurn, NextTurn, rayRoll, { ...view, turn: "ready-wizard" })
  action castNextRay = go(NextTurn, NextRoll, rayRoll, asks(view, "attackRoll"))
  action rollNextRay = {
    nondet natural = Set(5).oneOf()
    all {
      hits(natural, view.armorClass) and canCastShield(view),
      go(NextRoll, NextOffer, rayRoll, offers(view)),
    }
  }

  val terminalWitness = phase == NextOffer

  action step = any {
    rollRay, castShield, declineShield, rollRayDamage, rollTurnRay,
    declineTurnShield, rollTurnDamage, endTurn, endDefenderTurn, castNextRay,
    rollNextRay,
  }
}
