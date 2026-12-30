// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// A88: damage modifiers join the attack damage; independent hit effects are ordered.
module battleRuntimeTriggeredDamageUseStageMbt {
  import triggeredUseStageCore.* from "../shared-algebras/proofs/rule-core/triggered-use-stage-core"

  pure val point: OutcomePoint = { attackRoll: "attack", outcome: "hit" }
  pure def use(ref: str, timing: UseTiming): OfferedUse = {
    point: point, useRef: ref, optional: true, timing: timing,
    choices: Set("use", DECLINE), followUpSteps: Set(), spendsBonusAction: false,
  }
  pure def bodyPresent(s: int): bool = s >= 2 and s <= 12
  pure def riderPresent(s: int): bool = s <= 10 or s == 13
  pure def secondRider(s: int): bool = s == 1 or s == 13
  pure def damagePresent(s: int): bool = s != 9 and s != 10 and s != 12
  pure def offered(s: int): Set[OfferedUse] =
    (if (bodyPresent(s)) Set(use("body", IndependentEffect)) else Set())
      .union(if (riderPresent(s)) Set(use("rider", AttackDamageModifier)) else Set())
      .union(if (secondRider(s)) Set(use("second", AttackDamageModifier)) else Set())
  pure def orders(s: int): Set[SimultaneousEffectOrder] =
    if (s >= 3 and s <= 5) Set({point: point, effects: List(TriggeredUse("body"), AttackDamage)})
    else if (s >= 6 and s <= 8) Set({point: point, effects: List(AttackDamage, TriggeredUse("body"))})
    else Set()
  pure def decisions(s: int): Set[UseDecision] =
    if (s == 4 or s == 10) Set({point: point, useRef: "body", choice: "use"})
    else if (s == 5) Set({point: point, useRef: "body", choice: DECLINE})
    else if (s == 7) Set({point: point, useRef: "rider", choice: DECLINE})
    else if (s == 8 or s == 13) Set({point: point, useRef: "rider", choice: "use"})
    else Set()

  var qCase: int
  var qOrder: bool
  var qAwaited: Set[str]

  action selectCase(s: int): bool = all {
    qCase' = s,
    qOrder' = (orderAsked(point, offered(s), if (damagePresent(s)) Set(point) else Set()) and orders(s).size() == 0),
    qAwaited' = nextAwaitedDecision(point, offered(s), if (damagePresent(s)) Set(point) else Set(), orders(s), decisions(s), s == 8),
  }
  action init = selectCase(0)
  action doNext: bool = all { qCase < 13, selectCase(qCase + 1) }
  action step = any { doNext, }
}
