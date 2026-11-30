// -*- mode: Bluespec; -*-

module d20RollModifierTermsCoreExamples {
  import d20RollModifierTermsCore.* from "./d20-roll-modifier-terms-core"

  pure val d4: RollModifierDelta = Dice({ sign: 1, dice: 1, dieSize: 4 })
  pure val minusD4: RollModifierDelta = Dice({ sign: -1, dice: 1, dieSize: 4 })
  pure val plusTen: RollModifierDelta = Dice({ sign: 1, dice: 10, dieSize: 1 })
  pure val minusTen: RollModifierDelta = FixedAmount({ sign: -1, amount: 10 })

  pure val bless: RollModifierEffect = {
    on: Set(AttackRollKind, SavingThrowKind),
    skillFilter: NoSkillFilter,
    delta: d4,
  }
  pure val bane: RollModifierEffect = { ...bless, delta: minusD4 }
  pure val stealthGuidance: RollModifierEffect = {
    on: Set(AbilityCheckKind),
    skillFilter: FixedSkill("stealth"),
    delta: d4,
  }
  pure val passWithoutTrace: RollModifierEffect = { ...stealthGuidance, delta: plusTen }
  pure val enthrall: RollModifierEffect = {
    on: Set(AbilityCheckKind),
    skillFilter: FixedSkill("perception"),
    delta: minusTen,
  }
  pure val unchosenGuidance: RollModifierEffect = {
    ...stealthGuidance,
    skillFilter: SkillStillToChoose,
  }

  pure val everyEffect: Set[RollModifierEffect] =
    Set(bless, bane, stealthGuidance, passWithoutTrace, enthrall, unchosenGuidance)

  pure val attack: D20Roll = { kind: AttackRollKind, skill: NoSkill }
  pure val save: D20Roll = { kind: SavingThrowKind, skill: NoSkill }
  pure val stealthCheck: D20Roll = { kind: AbilityCheckKind, skill: "stealth" }
  pure val perceptionCheck: D20Roll = { kind: AbilityCheckKind, skill: "perception" }
  pure val checkWithoutSkill: D20Roll = { kind: AbilityCheckKind, skill: NoSkill }

  run blessAndBaneReachAttackRollsAndSaves = all {
    assert(rollModifierTerms(everyEffect, attack) == Set(d4, minusD4)),
    assert(rollModifierTerms(everyEffect, save) == Set(d4, minusD4)),
  }

  run aSkillFilterReachesOnlyChecksWithThatSkill = all {
    assert(rollModifierTerms(everyEffect, stealthCheck) == Set(d4, plusTen)),
    assert(rollModifierTerms(everyEffect, perceptionCheck) == Set(minusTen)),
    assert(rollModifierTerms(everyEffect, checkWithoutSkill) == Set()),
  }

  run anUnchosenSkillReachesNoCheck = all {
    assert(not(reachesRoll(unchosenGuidance, stealthCheck))),
  }

  run fixedNumbersAreSigned = all {
    assert(fixedNumber(plusTen) == 10),
    assert(fixedNumber(minusTen) == -10),
    assert(not(hasFixedNumber(d4))),
    assert(fixedNumber(d4) == 0),
  }
}
