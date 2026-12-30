// -*- mode: Bluespec; -*-

module triggeredUseStageCoreExamples {
  import triggeredUseStageCore.* from "./triggered-use-stage-core"

  pure val hit: OutcomePoint = { attackRoll: "attack-1", outcome: "attackHit" }
  pure val damageDealt: OutcomePoint = {
    attackRoll: "attack-1",
    outcome: "attackDamageDealt",
  }
  pure val otherAttackHit: OutcomePoint = {
    attackRoll: "attack-2",
    outcome: "attackHit",
  }

  pure val useOrDecline = Set("use", DECLINE)

  pure val topple: OfferedUse = {
    point: hit,
    useRef: "topple",
    optional: true,
    timing: IndependentEffect,
    choices: useOrDecline,
    followUpSteps: Set({ choice: "use", step: "save" }),
    spendsBonusAction: false,
  }
  pure val sap: OfferedUse = {
    point: hit,
    useRef: "sap",
    optional: false,
    timing: IndependentEffect,
    choices: Set(),
    followUpSteps: Set(),
    spendsBonusAction: false,
  }
  pure val slow: OfferedUse = {
    point: damageDealt,
    useRef: "slow",
    optional: true,
    timing: IndependentEffect,
    choices: useOrDecline,
    followUpSteps: Set(),
    spendsBonusAction: false,
  }
  // Open Hand Technique: the owner imposes one of three effects or declines;
  // Push and Topple ask for a save, Addle does not.
  pure val openHand: OfferedUse = {
    point: hit,
    useRef: "openHand",
    optional: true,
    timing: IndependentEffect,
    choices: Set("addle", "push", "topple", DECLINE),
    followUpSteps: Set({ choice: "push", step: "save" }, { choice: "topple", step: "save" }),
    spendsBonusAction: false,
  }

  run anOptionalUseWaitsForItsOwnersDecision = all {
    assert(awaitingDecision(hit, Set(topple), Set()) == Set("topple")),
    assert(awaitingDecision(hit, Set(topple), Set({ point: hit, useRef: "topple", choice: DECLINE }))
      == Set()),
    // A use that just happens is never asked.
    assert(awaitingDecision(hit, Set(sap), Set()) == Set()),
    // Each point asks only for its own uses.
    assert(awaitingDecision(hit, Set(topple, slow), Set()) == Set("topple")),
    assert(awaitingDecision(damageDealt, Set(topple, slow), Set()) == Set("slow")),
  }

  run aChosenUseAndEveryAutomaticUseRun = all {
    assert(usesThatRun(hit, Set(topple, sap), Set({ point: hit, useRef: "topple", choice: "use" }))
      == Set("topple", "sap")),
    assert(usesThatRun(hit, Set(topple, sap), Set({ point: hit, useRef: "topple", choice: DECLINE }))
      == Set("sap")),
    assert(usesThatRun(hit, Set(topple, sap), Set()) == Set("sap")),
  }

  run aDecisionMustNameAnOptionalUseOfferedAtItsPoint = all {
    assert(decisionsValid(hit, Set(topple), Set({ point: hit, useRef: "topple", choice: "use" }))),
    // The trigger did not fire: a miss offers no Topple.
    assert(not(decisionsValid(hit, Set(), Set({ point: hit, useRef: "topple", choice: "use" })))),
    // A use that just happens takes no decision.
    assert(not(decisionsValid(hit, Set(sap), Set({ point: hit, useRef: "sap", choice: DECLINE })))),
    // A use offered at one point can't be decided at another.
    assert(not(decisionsValid(
      damageDealt,
      Set(topple),
      Set({ point: damageDealt, useRef: "topple", choice: "use" }),
    ))),
    // One decision per use.
    assert(not(decisionsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", choice: "use" }, { point: hit, useRef: "topple", choice: DECLINE }),
    ))),
    // Another attack's decisions don't touch this point.
    assert(decisionsValid(
      hit,
      Set(),
      Set({ point: otherAttackHit, useRef: "topple", choice: "use" }),
    )),
  }

  pure val toppleSave: FollowUpFill = { point: hit, useRef: "topple", step: "save" }

  run aFollowUpBelongsToAUseThatRuns = all {
    assert(followUpsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", choice: "use" }),
      Set(toppleSave),
    )),
    // A declined Topple asks for no save.
    assert(not(followUpsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", choice: DECLINE }),
      Set(toppleSave),
    ))),
    assert(not(followUpsValid(hit, Set(), Set(), Set(toppleSave)))),
  }

  run aUseWithEffectsTakesOneOfItsOwnChoices = all {
    assert(decisionsValid(hit, Set(openHand), Set({ point: hit, useRef: "openHand", choice: "addle" }))),
    assert(decisionsValid(hit, Set(openHand), Set({ point: hit, useRef: "openHand", choice: DECLINE }))),
    // "use" is not one of Open Hand's answers, and "addle" is not one of Topple's.
    assert(not(decisionsValid(hit, Set(openHand), Set({ point: hit, useRef: "openHand", choice: "use" })))),
    assert(not(decisionsValid(hit, Set(topple), Set({ point: hit, useRef: "topple", choice: "addle" })))),
    assert(usesThatRun(hit, Set(openHand), Set({ point: hit, useRef: "openHand", choice: "addle" }))
      == Set("openHand")),
    assert(usesThatRun(hit, Set(openHand), Set({ point: hit, useRef: "openHand", choice: DECLINE }))
      == Set()),
  }

  pure val openHandSave: FollowUpFill = { point: hit, useRef: "openHand", step: "save" }

  run aFollowUpBelongsToTheChosenEffect = all {
    assert(followUpsValid(
      hit,
      Set(openHand),
      Set({ point: hit, useRef: "openHand", choice: "topple" }),
      Set(openHandSave),
    )),
    // Addle runs, but asks for no save.
    assert(not(followUpsValid(
      hit,
      Set(openHand),
      Set({ point: hit, useRef: "openHand", choice: "addle" }),
      Set(openHandSave),
    ))),
  }

  // A use that just happens and whose effect asks for a save: no decision
  // chooses its effect.
  pure val automaticWithSave: OfferedUse = {
    point: hit,
    useRef: "automaticWithSave",
    optional: false,
    timing: IndependentEffect,
    choices: Set(),
    followUpSteps: Set({ choice: JUST_HAPPENS, step: "save" }),
    spendsBonusAction: false,
  }

  run aFollowUpBelongsToAUseThatJustHappens = all {
    assert(followUpsValid(
      hit,
      Set(automaticWithSave),
      Set(),
      Set({ point: hit, useRef: "automaticWithSave", step: "save" }),
    )),
    // Sap asks for no save.
    assert(not(followUpsValid(
      hit,
      Set(sap),
      Set(),
      Set({ point: hit, useRef: "sap", step: "save" }),
    ))),
  }

  pure val push: OfferedUse = {
    point: hit,
    useRef: "push",
    optional: true,
    timing: IndependentEffect,
    choices: useOrDecline,
    followUpSteps: Set(),
    spendsBonusAction: false,
  }

  pure val noDamage: Set[OutcomePoint] = Set()
  pure val damageAtHit: Set[OutcomePoint] = Set(hit)

  pure val pushThenTopple: SimultaneousEffectOrder = {
    point: hit,
    effects: [TriggeredUse("push"), TriggeredUse("topple")],
  }

  run twoOptionalUsesAreOrderedByTheTurnsPerson = all {
    assert(orderAsked(hit, Set(push, topple), noDamage)),
    // One optional use, with Sap beside it, is not ordered.
    assert(not(orderAsked(hit, Set(topple, sap), noDamage))),
    assert(orderValid(hit, Set(push, topple), noDamage, Set(pushThenTopple))),
    assert(orderValid(
      hit,
      Set(push, topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("topple"), TriggeredUse("push")] }),
    )),
    // An order lists each offered use once.
    assert(not(orderValid(
      hit,
      Set(push, topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("push")] }),
    ))),
    assert(not(orderValid(
      hit,
      Set(push, topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("push"), TriggeredUse("push")] }),
    ))),
    assert(not(orderValid(
      hit,
      Set(push, topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("push"), TriggeredUse("topple"), TriggeredUse("sap")] }),
    ))),
    // A point with one optional use asks for no order.
    assert(not(orderValid(
      hit,
      Set(topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("topple")] }),
    ))),
  }

  run eachUseIsDecidedWhenItsTurnInTheOrderComes = all {
    // Nothing is decided before the order.
    assert(nextAwaitedDecision(hit, Set(push, topple), noDamage, Set(), Set(), false) == Set()),
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      noDamage,
      Set(pushThenTopple),
      Set(),
      false,
    ) == Set("push")),
    // Push answered, whichever way: Topple's turn comes.
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      noDamage,
      Set(pushThenTopple),
      Set({ point: hit, useRef: "push", choice: DECLINE }),
      false,
    ) == Set("topple")),
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      noDamage,
      Set({ point: hit, effects: [TriggeredUse("topple"), TriggeredUse("push")] }),
      Set(),
      false,
    ) == Set("topple")),
    // One optional use is asked without an order.
    assert(nextAwaitedDecision(hit, Set(topple, sap), noDamage, Set(), Set(), false) == Set("topple")),
  }

  pure val toppleThenDamage: SimultaneousEffectOrder = {
    point: hit,
    effects: [TriggeredUse("topple"), AttackDamage],
  }
  pure val damageThenTopple: SimultaneousEffectOrder = {
    point: hit,
    effects: [AttackDamage, TriggeredUse("topple")],
  }

  run theAttacksDamageIsOrderedWithTheUsesAtItsHit = all {
    // One use and the damage are two things at the hit, so they are ordered.
    assert(orderAsked(hit, Set(topple, sap), damageAtHit)),
    // The damage alone happens without an order.
    assert(not(orderAsked(hit, Set(sap), damageAtHit))),
    assert(orderValid(hit, Set(topple), damageAtHit, Set(toppleThenDamage))),
    assert(orderValid(hit, Set(topple), damageAtHit, Set(damageThenTopple))),
    // An order at the hit lists the damage once, beside each use.
    assert(not(orderValid(
      hit,
      Set(topple),
      damageAtHit,
      Set({ point: hit, effects: [TriggeredUse("topple")] }),
    ))),
    assert(not(orderValid(
      hit,
      Set(topple),
      damageAtHit,
      Set({ point: hit, effects: [AttackDamage, TriggeredUse("topple"), AttackDamage] }),
    ))),
    // A point without the attack's damage cannot list it.
    assert(not(orderValid(hit, Set(push, topple), noDamage, Set({
      point: hit,
      effects: [TriggeredUse("push"), AttackDamage, TriggeredUse("topple")],
    })))),
  }

  run aUseOrderedAfterTheDamageIsDecidedOnceItIsDealt = all {
    // Ordered before the damage, Topple is decided first.
    assert(nextAwaitedDecision(hit, Set(topple), damageAtHit, Set(toppleThenDamage), Set(), false)
      == Set("topple")),
    // Ordered after it, Topple waits for the damage, then its turn comes.
    assert(nextAwaitedDecision(hit, Set(topple), damageAtHit, Set(damageThenTopple), Set(), false)
      == Set()),
    assert(nextAwaitedDecision(hit, Set(topple), damageAtHit, Set(damageThenTopple), Set(), true)
      == Set("topple")),
    // Push before the damage and Topple after it: Push first, then the damage.
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      damageAtHit,
      Set({ point: hit, effects: [TriggeredUse("push"), AttackDamage, TriggeredUse("topple")] }),
      Set({ point: hit, useRef: "push", choice: "use" }),
      false,
    ) == Set()),
  }

  pure val sneakAttack: OfferedUse = {
    point: hit,
    useRef: "sneakAttack",
    optional: true,
    timing: AttackDamageModifier,
    choices: useOrDecline,
    followUpSteps: Set(),
    spendsBonusAction: false,
  }
  pure val savageAttacker: OfferedUse = { ...sneakAttack, useRef: "savageAttacker" }

  run damageModifiersJoinOneDamageEvent = all {
    assert(simultaneousEffectsAt(hit, Set(sneakAttack, savageAttacker), damageAtHit)
      == Set(AttackDamage)),
    assert(not(orderAsked(hit, Set(sneakAttack, savageAttacker), damageAtHit))),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, savageAttacker), damageAtHit, Set(), Set(), false)
      == Set("sneakAttack", "savageAttacker")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, savageAttacker), damageAtHit, Set(),
      Set({ point: hit, useRef: "sneakAttack", choice: DECLINE }), false) == Set("savageAttacker")),
    assert(decisionsValid(hit, Set(sneakAttack),
      Set({ point: hit, useRef: "sneakAttack", choice: "use" }))),
    assert(not(followUpsValid(hit, Set(sneakAttack),
      Set({ point: hit, useRef: "sneakAttack", choice: "use" }),
      Set({ point: hit, useRef: "sneakAttack", step: "save" })))),
    assert(not(orderValid(hit, Set(sneakAttack, topple), damageAtHit,
      Set({ point: hit, effects: [TriggeredUse("sneakAttack"), AttackDamage, TriggeredUse("topple")] })))),
  }

  run damageModifiersWaitForTheDamageTurn = all {
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit, Set(), Set(), false)
      == Set()),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit,
      Set(toppleThenDamage), Set(), false) == Set("topple")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit,
      Set(toppleThenDamage), Set({ point: hit, useRef: "topple", choice: DECLINE }), false)
      == Set("sneakAttack")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit,
      Set(damageThenTopple), Set(), false) == Set("sneakAttack")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit,
      Set(damageThenTopple), Set({ point: hit, useRef: "sneakAttack", choice: "use" }), false)
      == Set()),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), damageAtHit,
      Set(damageThenTopple), Set({ point: hit, useRef: "sneakAttack", choice: "use" }), true)
      == Set("topple")),
  }

  run withoutADamageMarkerTheBodiesPrecedeTheDamageModifiers = all {
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), noDamage, Set(), Set(), false)
      == Set("topple")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, topple), noDamage, Set(),
      Set({ point: hit, useRef: "topple", choice: DECLINE }), false) == Set("sneakAttack")),
    assert(nextAwaitedDecision(hit, Set(sneakAttack, push, topple), noDamage,
      Set(pushThenTopple), Set({ point: hit, useRef: "push", choice: DECLINE },
        { point: hit, useRef: "topple", choice: DECLINE }), false) == Set("sneakAttack")),
  }

  pure val searingSmite: OfferedUse = {
    ...savageAttacker, useRef: "searingSmite", spendsBonusAction: true,
  }
  pure val divineSmite: OfferedUse = { ...searingSmite, useRef: "divineSmite" }
  pure val ensnaringStrike: OfferedUse = {
    ...topple, useRef: "ensnaringStrike", spendsBonusAction: true,
  }

  // One Bonus Action pays for one of them. A use of another cost is still
  // asked about, and a declined smite leaves the rest open.
  run theBonusActionPaysForOneUseOfAHit = {
    val offered = Set(searingSmite, divineSmite, savageAttacker, ensnaringStrike)
    pure def takes(ref: str): UseDecision = { point: hit, useRef: ref, choice: "use" }
    all {
      assert(awaitingDecision(hit, offered, Set(takes("divineSmite"))) == Set("savageAttacker")),
      assert(awaitingDecision(hit, offered, Set(takes("ensnaringStrike"))) == Set("savageAttacker")),
      assert(awaitingDecision(hit, offered, Set(takes("savageAttacker")))
        == Set("searingSmite", "divineSmite", "ensnaringStrike")),
      assert(awaitingDecision(hit, offered,
        Set({ point: hit, useRef: "divineSmite", choice: DECLINE }))
        == Set("searingSmite", "savageAttacker", "ensnaringStrike")),
      assert(decisionsValid(hit, offered, Set(takes("divineSmite"), takes("savageAttacker")))),
      assert(not(decisionsValid(hit, offered, Set(takes("divineSmite"), takes("ensnaringStrike"))))),
    }
  }
}
