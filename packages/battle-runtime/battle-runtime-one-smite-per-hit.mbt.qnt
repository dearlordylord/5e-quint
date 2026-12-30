// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE
// SRD 5.2.1: playing-the-game.md:687 ("You can take only one Bonus Action on
// your turn"); spells.md, Divine Smite, Searing Smite and Ensnaring Strike
// (each a Bonus Action taken right after the hit); feats.md, Savage Attacker
// (no action). ASSUMPTIONS.md A88: what happens at a hit has an order.
// A Longsword hits. Its attacker has three spells for that and Savage
// Attacker. Once it took one of the spells, it isn't asked about the others,
// and it still is about Savage Attacker.
module battleRuntimeOneSmitePerHitMbt {
  import triggeredUseStageCore.* from "../shared-algebras/proofs/rule-core/triggered-use-stage-core"

  var decisions: Set[UseDecision]
  var orders: Set[SimultaneousEffectOrder]
  var bonusActionAtHit: bool
  var damageDealt: bool
  // What the table is asked now: "order", the uses' names, "save" or "damage".
  // Empty once the attack is over.
  var asked: Set[str]
  // Known once the attack is over.
  var spent: { bonusAction: bool, slots: int }

  pure val hit: OutcomePoint = { attackRoll: "attack", outcome: "hit" }
  pure def smite(name: str): OfferedUse = {
    point: hit, useRef: name, optional: true, timing: AttackDamageModifier,
    choices: Set("use", DECLINE), followUpSteps: Set(), spendsBonusAction: true,
  }
  pure val ensnaringStrike: OfferedUse = {
    ...smite("ensnaring_strike"), timing: IndependentEffect,
    followUpSteps: Set({ choice: "use", step: "save" }),
  }
  pure val savageAttacker: OfferedUse = {
    ...smite("feat_savage_attacker"), spendsBonusAction: false,
  }
  pure val spells = Set(smite("divine_smite"), smite("searing_smite"), ensnaringStrike)
  pure def offeredWith(bonusAction: bool): Set[OfferedUse] =
    Set(savageAttacker).union(if (bonusAction) spells else Set())

  pure def takes(name: str, taken: Set[UseDecision]): bool =
    taken.contains({ point: hit, useRef: name, choice: "use" })

  pure def questionsFor(
    offered: Set[OfferedUse], ordered: Set[SimultaneousEffectOrder],
    decided: Set[UseDecision], dealt: bool,
  ): Set[str] =
    if (orderAsked(hit, offered, Set(hit)) and ordered == Set()) Set("order")
    else {
      val awaited = nextAwaitedDecision(hit, offered, Set(hit), ordered, decided, dealt)
      if (awaited != Set()) awaited else if (not(dealt)) Set("damage") else Set()
    }

  action becomes(
    bonusAction: bool, ordered: Set[SimultaneousEffectOrder],
    decided: Set[UseDecision], dealt: bool, saves: bool,
  ): bool = {
    val now = if (saves) Set("save") else questionsFor(offeredWith(bonusAction), ordered, decided, dealt)
    val casts = bonusActionUsesTaken(hit, offeredWith(bonusAction), decided).size()
    all {
      bonusActionAtHit' = bonusAction,
      orders' = ordered,
      decisions' = decided,
      damageDealt' = dealt,
      asked' = now,
      spent' = if (now == Set()) { bonusAction: not(bonusAction) or casts > 0, slots: casts }
        else { bonusAction: false, slots: 0 },
    }
  }

  action init = all {
    bonusActionAtHit' = true, orders' = Set(), decisions' = Set(), damageDealt' = false,
    asked' = Set("attack"), spent' = { bonusAction: false, slots: 0 },
  }

  action hits = {
    nondet saved = oneOf(Set(true, false))
    nondet bonusActionLeft = oneOf(Set(true, false))
    all {
      asked == Set("attack"), saved or not(saved),
      becomes(bonusActionLeft, Set(), Set(), false, false),
    }
  }
  action putsInOrder = {
    nondet damageFirst = oneOf(Set(true, false))
    val spell = TriggeredUse("ensnaring_strike")
    all {
      asked == Set("order"),
      becomes(bonusActionAtHit, Set({
        point: hit,
        effects: if (damageFirst) [AttackDamage, spell] else [spell, AttackDamage],
      }), decisions, damageDealt, false),
    }
  }
  action decides(name: str, choice: str): bool = all {
    asked.contains(name),
    becomes(bonusActionAtHit, orders,
      decisions.union(Set({ point: hit, useRef: name, choice: choice })), damageDealt,
      name == "ensnaring_strike" and choice == "use"),
  }
  action usesSpell = {
    nondet name = oneOf(Set("divine_smite", "searing_smite", "ensnaring_strike"))
    decides(name, "use")
  }
  action declines = {
    nondet name = oneOf(Set("divine_smite", "searing_smite", "ensnaring_strike", "feat_savage_attacker"))
    decides(name, DECLINE)
  }
  action failsSave = all {
    asked == Set("save"),
    becomes(bonusActionAtHit, orders, decisions, damageDealt, false),
  }
  action rollsDamage = all {
    asked == Set("damage"),
    becomes(bonusActionAtHit, orders, decisions, true, false),
  }

  action step = any { hits, putsInOrder, usesSpell, declines, failsSave, rollsDamage }

  val atMostOneSpell = spent.slots <= 1
  // Violated by a run in which a smite is taken and Savage Attacker still asked.
  val nothingAskedAfterASmite =
    not(takes("divine_smite", decisions) and asked == Set("feat_savage_attacker"))
}
