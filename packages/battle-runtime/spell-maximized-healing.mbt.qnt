// -*- mode: Bluespec; -*-
module spellMaximizedHealingMbt {
  import savingThrowModifierCollectorCore.* from "../shared-algebras/proofs/rule-core/saving-throw-modifier-collector-core"
  import hitPointDamage.* from "../shared-algebras/proofs/rule-core/hit-point-damage"
  import zeroHitPointLifecycle.* from "../shared-algebras/proofs/rule-core/zero-hit-point-lifecycle"
  import hitPointRecovery.* from "../shared-algebras/proofs/rule-core/hit-point-recovery"
  import spellMaximizedHealingCore.* from "../shared-algebras/proofs/rule-core/spell-maximized-healing-core"

  // One Mass Healing Word (2d4 + 3) after Beacon of Hope: the target of the
  // Beacon and another creature are healed from the same roll.
  var qIndex: int
  var qTargetHp: int
  var qOtherHp: int
  var qWisdomSaveAdvantage: bool
  var qConstitutionSaveAdvantage: bool
  var qDeathSaveAdvantage: bool

  pure val healingDice: HealingDice = { dice: 2, dieSize: 4 }
  pure val healingModifier = 3
  pure val hitPointMaximum = 20

  pure def creature(hitPoints: int): CreatureVitals = {
    kind: PlayerCharacter,
    hitPoints: hitPoints,
    hitPointMaximum: hitPointMaximum,
    temporaryHitPoints: 0,
    dead: false,
    unconscious: hitPoints == 0,
  }

  pure def healedHitPoints(hitPoints: int, rolled: int, maximized: bool): int =
    applyHitPointHealing(
      creature(hitPoints),
      resetDeathSavingThrowLifecycle,
      NoPositiveHitPointUnconsciousRecovery,
      healingDiceTotal(healingDice, rolled, maximized) + healingModifier
    ).vitals.hitPoints

  action init = all {
    qIndex' = 0,
    qTargetHp' = 0,
    qOtherHp' = 0,
    qWisdomSaveAdvantage' = false,
    qConstitutionSaveAdvantage' = false,
    qDeathSaveAdvantage' = false,
  }

  action observeHealing(index: int, hitPoints: int, rolled: int, beacon: bool): bool = all {
    qIndex == 0,
    legalHealingRoll(healingDice, rolled),
    qIndex' = index,
    qTargetHp' = healedHitPoints(hitPoints, rolled, beacon),
    qOtherHp' = healedHitPoints(hitPoints, rolled, false),
    qWisdomSaveAdvantage' = (beacon and spellGivesSavingThrowAdvantage(WisdomSave, AbilitySave(WisdomSave))),
    qConstitutionSaveAdvantage' = (beacon and spellGivesSavingThrowAdvantage(WisdomSave, AbilitySave(ConstitutionSave))),
    qDeathSaveAdvantage' = (beacon and spellGivesSavingThrowAdvantage(WisdomSave, DeathSave)),
  }

  action doOrdinaryHealing = observeHealing(1, 1, 2, false)
  action doLowestRoll = observeHealing(2, 1, 2, true)
  action doHighestRoll = observeHealing(3, 1, 8, true)
  action doZeroHitPoints = observeHealing(4, 0, 3, true)
  action doNearMaximum = observeHealing(5, 12, 2, true)

  action replayOrdinaryHealing = any { doOrdinaryHealing }
  action replayLowestRoll = any { doLowestRoll }
  action replayHighestRoll = any { doHighestRoll }
  action replayZeroHitPoints = any { doZeroHitPoints }
  action replayNearMaximum = any { doNearMaximum }

  action step = any {
    doOrdinaryHealing,
    doLowestRoll,
    doHighestRoll,
    doZeroHitPoints,
    doNearMaximum,
  }
}
