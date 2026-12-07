// KERNEL-COVERAGE: parity-witness BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.REACTION.OFFER_DECLINE_RESUME
// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK_OUTCOME.TRIGGERED_USE BATTLE.REACTION.OFFER_DECLINE_RESUME
// Playing the Game, Reactions: the interrupted turn continues after the Reaction.
// Rules Glossary, Simultaneous Effects, and ASSUMPTIONS.md A88/A90 fix this
// bounded hit order: first failed-save use, casting use, damage, last use,
// with the casting also ordered after damage in the second initialization.
// Counters count executions, not decisions: resuming an answered window must
// neither run an earlier use again nor skip the rest of the suspended use.
module battleRuntimeHitOrderSuspensionMbt {
  type Frontier = Fresh | FirstSave | BeforeCast | AfterCast | CastSave | Damage | LastSave | Done
  type Execution = { first: int, cast: int, last: int }
  type State = { phase: Frontier, executions: Execution, damageFirst: bool }
  var qState: State

  pure val none: Execution = { first: 0, cast: 0, last: 0 }
  action init = qState' = { phase: Fresh, executions: none, damageFirst: false }
  action initDamageFirst = qState' = { phase: Fresh, executions: none, damageFirst: true }
  action doFirst = all {
    qState.phase == Fresh,
    qState' = { ...qState, phase: FirstSave, executions: { ...none, first: 1 } },
  }
  action doResumeFirst = all {
    qState.phase == FirstSave,
    qState' = { ...qState, phase: if (qState.damageFirst) Damage else BeforeCast },
  }
  action doResumeCast = all {
    qState.phase == BeforeCast,
    qState' = { ...qState, phase: AfterCast, executions: { ...qState.executions, cast: 1 } },
  }
  action doResumePostCast = all {
    qState.phase == AfterCast,
    qState' = { ...qState, phase: CastSave },
  }
  action doResumeSave = all {
    qState.phase == CastSave,
    qState' = { ...qState, phase: if (qState.damageFirst) LastSave else Damage,
      executions: if (qState.damageFirst) { ...qState.executions, last: 1 } else qState.executions },
  }
  action doDamage = all {
    qState.phase == Damage,
    qState' = { ...qState, phase: if (qState.damageFirst) BeforeCast else LastSave,
      executions: if (qState.damageFirst) qState.executions else { ...qState.executions, last: 1 } },
  }
  action doResumeLast = all {
    qState.phase == LastSave,
    qState' = { ...qState, phase: Done },
  }
  action step = any { doFirst, doResumeFirst, doResumeCast, doResumePostCast, doResumeSave, doDamage, doResumeLast }
  val exactlyOnce = and {
    qState.executions.first >= 0 and qState.executions.first <= 1,
    qState.executions.cast >= 0 and qState.executions.cast <= 1,
    qState.executions.last >= 0 and qState.executions.last <= 1,
    qState.phase == Done implies qState.executions == { first: 1, cast: 1, last: 1 },
  }
  run orderedWindowsTest = init.then(doFirst).then(doResumeFirst)
    .then(doResumeCast).then(doResumePostCast).then(doResumeSave)
    .then(doDamage).then(doResumeLast).expect(exactlyOnce)
  run afterDamageWindowsTest = initDamageFirst.then(doFirst).then(doResumeFirst)
    .then(doDamage).then(doResumeCast).then(doResumePostCast)
    .then(doResumeSave).then(doResumeLast).expect(exactlyOnce)
}
