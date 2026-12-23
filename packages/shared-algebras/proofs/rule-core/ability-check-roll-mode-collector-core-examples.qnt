// -*- mode: Bluespec; -*-

module abilityCheckRollModeCollectorCoreExamples {
  import d20TestRollMode.* from "./d20-test-roll-mode"
  import abilityCheckRollModeCollectorCore.* from "./ability-check-roll-mode-collector-core"

  pure val plainCheck: AbilityCheckCircumstances = {
    poisoned: false,
    frightenedSourceWithinLineOfSight: false,
    helpBenefit: false,
    otherAdvantageSources: 0,
    otherDisadvantageSources: 0,
  }

  run plainCheckIsNormal = all {
    assert(abilityCheckRollMode(plainCheck) == NormalD20TestRoll)
  }

  run poisonedHasDisadvantageOnEveryCheck = all {
    assert(abilityCheckRollMode({ ...plainCheck, poisoned: true }) == DisadvantageD20TestRoll)
  }

  run frightenedHasDisadvantageWithItsSourceWithinLineOfSight = all {
    assert(abilityCheckRollMode({ ...plainCheck, frightenedSourceWithinLineOfSight: true }) == DisadvantageD20TestRoll)
  }

  run helpCancelsPoisoned = all {
    val helpedWhilePoisoned = { ...plainCheck, poisoned: true, helpBenefit: true }
    assert(abilityCheckRollMode(helpedWhilePoisoned) == NormalD20TestRoll)
  }

  run manySourcesOfOneKindDoNotStack = all {
    val twiceAdvantaged = { ...plainCheck, helpBenefit: true, otherAdvantageSources: 2 }
    assert(abilityCheckRollMode(twiceAdvantaged) == AdvantageD20TestRoll)
  }

  run oneSourceOfEachCancels = all {
    val hexedWithLargeForm = { ...plainCheck, otherAdvantageSources: 1, otherDisadvantageSources: 1 }
    assert(abilityCheckRollMode(hexedWithLargeForm) == NormalD20TestRoll)
  }

  run oneAdvantageCancelsSeveralDisadvantages = all {
    val helpedHexedAndPoisoned = {
      ...plainCheck,
      poisoned: true,
      helpBenefit: true,
      otherDisadvantageSources: 1,
    }
    assert(abilityCheckRollMode(helpedHexedAndPoisoned) == NormalD20TestRoll)
  }

  // The Kobold Warrior's Passive Perception is 8.
  run sunlightSensitivityReachesChecksAndPassivePerception = all {
    assert(abilityCheckRollMode(lightSensitiveCheck(plainCheck, false)) == NormalD20TestRoll),
    assert(abilityCheckRollMode(lightSensitiveCheck(plainCheck, true)) == DisadvantageD20TestRoll),
    assert(abilityCheckRollMode(lightSensitiveCheck({ ...plainCheck, helpBenefit: true }, true)) == NormalD20TestRoll),
    assert(passivePerception(8, lightSensitiveCheck(plainCheck, true)) == 3),
  }

  // The rules' own example: a level 1 character with Wisdom 15 and proficiency
  // in Perception.
  run passivePerceptionFollowsTheRollMode = all {
    assert(passivePerception(14, plainCheck) == 14),
    assert(passivePerception(14, { ...plainCheck, otherAdvantageSources: 1 }) == 19),
    assert(passivePerception(14, { ...plainCheck, poisoned: true }) == 9),
    assert(
      passivePerception(14, { ...plainCheck, poisoned: true, otherAdvantageSources: 1 }) == 14
    ),
  }
}
