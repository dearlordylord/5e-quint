// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-condition-immunity
// -*- mode: Bluespec; -*-

module mindlessRageExamples {
  import actionTurnProcedures.* from "./action-turn-procedures"
  import reactionsContinuationsConcentration.* from "./reactions-continuations-concentration"
  import unitFeatureRageRecklessCore.* from "./unit-feature-rage-reckless-core"
  import mindlessRage.* from "./mindless-rage"

  run test_mindless_rage_follows_admitted_entry_extension_and_ending = {
    val initial = {
      turn: initialTurnProcedureState,
      pool: { usesRemaining: 2, maximumUses: 2 },
      occurrence: NoRageOccurrence,
      concentration: { interruptedActor: NoConcentration, reactor: NoConcentration },
    }
    val activation = { wearingHeavyArmor: false, incapacitated: false, persistentRage: false }
    val rejected = startRage(initial, { ...activation, wearingHeavyArmor: true })
    val raging = startRage(initial, activation)
    val extension = {
      madeAttackRollAgainstEnemy: true,
      forcedEnemySavingThrow: false,
      spendsBonusAction: false,
      incapacitated: false,
      unconscious: false,
      wearingHeavyArmor: false,
    }
    val extended = extendRage(raging, extension)
    val ended = endRageIfBlocked(extended, { ...extension, incapacitated: true })
    val initialConditions = Set(Charmed, Frightened, OtherCondition)
    val remaining = conditionsAfterRageTransition(true, initial.occurrence, raging.occurrence, initialConditions)
    all {
      assert(not(mindlessRageImmune(true, rejected.occurrence, Charmed))),
      assert(conditionsAfterRageTransition(true, initial.occurrence, rejected.occurrence, initialConditions) == initialConditions),
      assert(mindlessRageImmune(true, raging.occurrence, Charmed)),
      assert(mindlessRageImmune(true, extended.occurrence, Frightened)),
      assert(not(mindlessRageImmune(true, raging.occurrence, OtherCondition))),
      assert(not(mindlessRageImmune(false, raging.occurrence, Frightened))),
      assert(conditionsAfterRageTransition(false, initial.occurrence, raging.occurrence, initialConditions) == initialConditions),
      assert(remaining == Set(OtherCondition)),
      assert(conditionsAfterRageTransition(true, raging.occurrence, extended.occurrence, initialConditions) == initialConditions),
      assert(not(mindlessRageImmune(true, ended.occurrence, Frightened))),
      assert(conditionsAfterRageTransition(true, extended.occurrence, ended.occurrence, remaining) == remaining),
    }
  }
}
