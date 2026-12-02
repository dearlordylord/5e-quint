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

  pure val topple: OfferedUse = { point: hit, useRef: "topple", optional: true }
  pure val sap: OfferedUse = { point: hit, useRef: "sap", optional: false }
  pure val slow: OfferedUse = { point: damageDealt, useRef: "slow", optional: true }

  run anOptionalUseWaitsForItsOwnersDecision = all {
    assert(awaitingDecision(hit, Set(topple), Set()) == Set("topple")),
    assert(awaitingDecision(hit, Set(topple), Set({ point: hit, useRef: "topple", use: false }))
      == Set()),
    // A use that just happens is never asked.
    assert(awaitingDecision(hit, Set(sap), Set()) == Set()),
    // Each point asks only for its own uses.
    assert(awaitingDecision(hit, Set(topple, slow), Set()) == Set("topple")),
    assert(awaitingDecision(damageDealt, Set(topple, slow), Set()) == Set("slow")),
  }

  run aChosenUseAndEveryAutomaticUseRun = all {
    assert(usesThatRun(hit, Set(topple, sap), Set({ point: hit, useRef: "topple", use: true }))
      == Set("topple", "sap")),
    assert(usesThatRun(hit, Set(topple, sap), Set({ point: hit, useRef: "topple", use: false }))
      == Set("sap")),
    assert(usesThatRun(hit, Set(topple, sap), Set()) == Set("sap")),
  }

  run aDecisionMustNameAnOptionalUseOfferedAtItsPoint = all {
    assert(decisionsValid(hit, Set(topple), Set({ point: hit, useRef: "topple", use: true }))),
    // The trigger did not fire: a miss offers no Topple.
    assert(not(decisionsValid(hit, Set(), Set({ point: hit, useRef: "topple", use: true })))),
    // A use that just happens takes no decision.
    assert(not(decisionsValid(hit, Set(sap), Set({ point: hit, useRef: "sap", use: false })))),
    // A use offered at one point can't be decided at another.
    assert(not(decisionsValid(
      damageDealt,
      Set(topple),
      Set({ point: damageDealt, useRef: "topple", use: true }),
    ))),
    // One decision per use.
    assert(not(decisionsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", use: true }, { point: hit, useRef: "topple", use: false }),
    ))),
    // Another attack's decisions don't touch this point.
    assert(decisionsValid(
      hit,
      Set(),
      Set({ point: otherAttackHit, useRef: "topple", use: true }),
    )),
  }

  pure val toppleSave: FollowUpFill = { point: hit, useRef: "topple", step: "save" }

  run aFollowUpBelongsToAUseThatRuns = all {
    assert(followUpsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", use: true }),
      Set(toppleSave),
    )),
    // A declined Topple asks for no save.
    assert(not(followUpsValid(
      hit,
      Set(topple),
      Set({ point: hit, useRef: "topple", use: false }),
      Set(toppleSave),
    ))),
    assert(not(followUpsValid(hit, Set(), Set(), Set(toppleSave)))),
  }
}
