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
    choices: useOrDecline,
    followUpSteps: Set({ choice: "use", step: "save" }),
  }
  pure val sap: OfferedUse = {
    point: hit,
    useRef: "sap",
    optional: false,
    choices: Set(),
    followUpSteps: Set(),
  }
  pure val slow: OfferedUse = {
    point: damageDealt,
    useRef: "slow",
    optional: true,
    choices: useOrDecline,
    followUpSteps: Set(),
  }
  // Open Hand Technique: the owner imposes one of three effects or declines;
  // Push and Topple ask for a save, Addle does not.
  pure val openHand: OfferedUse = {
    point: hit,
    useRef: "openHand",
    optional: true,
    choices: Set("addle", "push", "topple", DECLINE),
    followUpSteps: Set({ choice: "push", step: "save" }, { choice: "topple", step: "save" }),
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
    choices: Set(),
    followUpSteps: Set({ choice: JUST_HAPPENS, step: "save" }),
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
    choices: useOrDecline,
    followUpSteps: Set(),
  }

  pure val pushThenTopple: UseOrder = { point: hit, useRefs: ["push", "topple"] }

  run twoOptionalUsesAreOrderedByTheTurnsPerson = all {
    assert(orderAsked(hit, Set(push, topple))),
    // One optional use, with Sap beside it, is not ordered.
    assert(not(orderAsked(hit, Set(topple, sap)))),
    assert(orderValid(hit, Set(push, topple), Set(pushThenTopple))),
    assert(orderValid(hit, Set(push, topple), Set({ point: hit, useRefs: ["topple", "push"] }))),
    // An order lists each offered use once.
    assert(not(orderValid(hit, Set(push, topple), Set({ point: hit, useRefs: ["push"] })))),
    assert(not(orderValid(hit, Set(push, topple), Set({ point: hit, useRefs: ["push", "push"] })))),
    assert(not(orderValid(
      hit,
      Set(push, topple),
      Set({ point: hit, useRefs: ["push", "topple", "sap"] }),
    ))),
    // A point with one optional use asks for no order.
    assert(not(orderValid(hit, Set(topple), Set({ point: hit, useRefs: ["topple"] })))),
  }

  run eachUseIsDecidedWhenItsTurnInTheOrderComes = all {
    // Nothing is decided before the order.
    assert(nextAwaitedDecision(hit, Set(push, topple), Set(), Set()) == Set()),
    assert(nextAwaitedDecision(hit, Set(push, topple), Set(pushThenTopple), Set()) == Set("push")),
    // Push answered, whichever way: Topple's turn comes.
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      Set(pushThenTopple),
      Set({ point: hit, useRef: "push", choice: DECLINE }),
    ) == Set("topple")),
    assert(nextAwaitedDecision(
      hit,
      Set(push, topple),
      Set({ point: hit, useRefs: ["topple", "push"] }),
      Set(),
    ) == Set("topple")),
    // One optional use is asked without an order.
    assert(nextAwaitedDecision(hit, Set(topple, sap), Set(), Set()) == Set("topple")),
  }
}
