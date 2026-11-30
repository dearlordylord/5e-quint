// -*- mode: Bluespec; -*-

module abilityCheckRollModeCollectorCoreExamples {
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import abilityCheckRollModeCollectorCore.* from "./ability-check-roll-mode-collector-core"

  pure val plainCheck: AbilityCheckCircumstances = {
    poisoned: false,
    helpBenefit: false,
    otherAdvantageSources: 0,
    otherDisadvantageSources: 0,
  }

  run plainCheckIsNormal = all {
    assert(abilityCheckRoll(plainCheck) == { mode: NormalD20TestRoll, helpUsed: false })
  }

  run poisonedHasDisadvantageOnEveryCheck = all {
    assert(abilityCheckRoll({ ...plainCheck, poisoned: true }).mode == DisadvantageD20TestRoll)
  }

  run helpCancelsPoisonedAndIsUsedUp = all {
    val helpedWhilePoisoned = { ...plainCheck, poisoned: true, helpBenefit: true }
    assert(abilityCheckRoll(helpedWhilePoisoned) == { mode: NormalD20TestRoll, helpUsed: true })
  }

  run manySourcesOfOneKindDoNotStack = all {
    val twiceAdvantaged = { ...plainCheck, helpBenefit: true, otherAdvantageSources: 2 }
    assert(abilityCheckRoll(twiceAdvantaged).mode == AdvantageD20TestRoll)
  }

  run oneSourceOfEachCancels = all {
    val hexedWithLargeForm = { ...plainCheck, otherAdvantageSources: 1, otherDisadvantageSources: 2 }
    assert(abilityCheckRoll(hexedWithLargeForm).mode == NormalD20TestRoll)
  }
}
