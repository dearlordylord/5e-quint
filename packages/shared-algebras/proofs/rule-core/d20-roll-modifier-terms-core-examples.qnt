// -*- mode: Bluespec; -*-

module d20RollModifierTermsCoreExamples {
  import d20RollModifierTermsCore.* from "./d20-roll-modifier-terms-core"

  pure val d4: RollModifierDelta = Dice({ sign: 1, dice: 1, dieSize: 4 })
  pure val minusD4: RollModifierDelta = Dice({ sign: -1, dice: 1, dieSize: 4 })
  pure val plusTen: RollModifierDelta = Dice({ sign: 1, dice: 10, dieSize: 1 })
  pure val minusTen: RollModifierDelta = FixedAmount({ sign: -1, amount: 10 })

  pure val bless: RollModifierEffect = {
    source: "bless",
    spellCombiningKey: "bless",
    on: Set(AttackRollKind, SavingThrowKind),
    skillFilter: NoSkillFilter,
    delta: d4,
  }
  pure val bane: RollModifierEffect = {
    ...bless,
    source: "bane",
    spellCombiningKey: "bane",
    delta: minusD4,
  }
  pure val stealthGuidance: RollModifierEffect = {
    source: "stealthGuidance",
    spellCombiningKey: "guidance",
    on: Set(AbilityCheckKind),
    skillFilter: FixedSkill("stealth"),
    delta: d4,
  }
  pure val passWithoutTrace: RollModifierEffect = {
    ...stealthGuidance,
    source: "passWithoutTrace",
    spellCombiningKey: "passWithoutTrace",
    delta: plusTen,
  }
  pure val enthrall: RollModifierEffect = {
    source: "enthrall",
    spellCombiningKey: "enthrall",
    on: Set(AbilityCheckKind),
    skillFilter: FixedSkill("perception"),
    delta: minusTen,
  }
  pure val perceptionGuidance: RollModifierEffect = {
    ...stealthGuidance,
    source: "perceptionGuidance",
    skillFilter: FixedSkill("perception"),
  }
  pure val unchosenGuidance: RollModifierEffect = {
    ...stealthGuidance,
    source: "unchosenGuidance",
    skillFilter: SkillStillToChoose,
  }

  pure val everyEffect: List[RollModifierEffect] =
    [bless, bane, stealthGuidance, passWithoutTrace, enthrall]

  // A d4 from a second creature's effect of another spell: the same delta as
  // Bless.
  pure val otherD4: RollModifierEffect = {
    ...bless,
    source: "otherD4",
    spellCombiningKey: "otherD4",
  }

  // Bless cast on the same creature by a second caster.
  pure val secondBless: RollModifierEffect = { ...bless, source: "secondBless" }

  // A more potent casting of the same spell: two dice where Bless has one.
  pure val strongerBless: RollModifierEffect = {
    ...bless,
    source: "strongerBless",
    delta: Dice({ sign: 1, dice: 2, dieSize: 4 }),
  }

  pure def termsOf(effects: List[RollModifierEffect]): List[RollModifierTerm] =
    effects.foldl([], (terms, effect) => terms.append(effectTerm(effect)))

  pure val exhaustionThree: RollModifierTerm =
    { source: ExhaustionSource, delta: FixedAmount({ sign: -1, amount: 6 }) }

  pure val attack: D20Roll = { kind: AttackRollKind, skill: NoSkill }
  pure val save: D20Roll = { kind: SavingThrowKind, skill: NoSkill }
  pure val stealthCheck: D20Roll = { kind: AbilityCheckKind, skill: "stealth" }
  pure val perceptionCheck: D20Roll = { kind: AbilityCheckKind, skill: "perception" }
  pure val checkWithoutSkill: D20Roll = { kind: AbilityCheckKind, skill: NoSkill }

  run blessAndBaneReachAttackRollsAndSaves = all {
    assert(appliedRollModifierEffects(everyEffect, attack) == [bless, bane]),
    assert(appliedRollModifierEffects(everyEffect, save) == [bless, bane]),
  }

  run equalDeltasStaySeparateTerms = all {
    assert(appliedRollModifierEffects([bless, otherD4], attack) == [bless, otherD4]),
  }

  run castingsOfOneSpellGiveOneTerm = all {
    assert(appliedRollModifierEffects([bless, secondBless], attack) == [secondBless]),
    assert(appliedRollModifierEffects([secondBless, bless], attack) == [bless]),
    assert(appliedRollModifierEffects([bless, bane, secondBless], save) == [bane, secondBless]),
  }

  run theMostPotentCastingAppliesWhateverItsOrder = all {
    assert(appliedRollModifierEffects([strongerBless, bless], attack) == [strongerBless]),
    assert(appliedRollModifierEffects([bless, strongerBless], attack) == [strongerBless]),
    assert(doubledPotency(d4) == 5),
    assert(doubledPotency(minusTen) == 20),
    assert(doubledPotency(plusTen) == 20),
  }

  run theOtherCastingAppliesOnceOneEnds = all {
    assert(appliedRollModifierEffects([bless], attack) == [bless]),
    assert(appliedRollModifierEffects([secondBless], attack) == [secondBless]),
  }

  // Guidance cast for Perception after Guidance for Stealth: equally potent,
  // so the more recent applies, and Stealth checks get neither.
  run theMostRecentCastingAppliesEvenToRollsItDoesntReach = all {
    assert(appliedRollModifierEffects([stealthGuidance, perceptionGuidance], stealthCheck) == []),
    assert(appliedRollModifierEffects([stealthGuidance, perceptionGuidance], perceptionCheck) == [perceptionGuidance]),
    assert(appliedRollModifierEffects([perceptionGuidance, stealthGuidance], stealthCheck) == [stealthGuidance]),
    assert(appliedRollModifierEffects([perceptionGuidance, stealthGuidance], perceptionCheck) == []),
  }

  run aSkillFilterReachesOnlyChecksWithThatSkill = all {
    assert(appliedRollModifierEffects(everyEffect, stealthCheck) == [stealthGuidance, passWithoutTrace]),
    assert(appliedRollModifierEffects(everyEffect, perceptionCheck) == [enthrall]),
    assert(appliedRollModifierEffects(everyEffect, checkWithoutSkill) == []),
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

  run termsAddTheirDiceAndFixedNumbers = all {
    assert(
      termsTotal(
        termsOf([bless, bane, passWithoutTrace]),
        [{ source: "bless", results: [3] }, { source: "bane", results: [1] }],
      ) == TermsTotalOf(12)
    ),
    assert(termsTotal(termsOf([passWithoutTrace, enthrall]), []) == TermsTotalOf(0)),
    assert(termsTotal(termsOf([]), []) == TermsTotalOf(0)),
  }

  run diceThatDontFitTheTermsAreRefused = all {
    assert(termsTotal(termsOf([bless]), []) == DiceDontFit),
    assert(termsTotal(termsOf([bless]), [{ source: "bless", results: [5] }]) == DiceDontFit),
    assert(termsTotal(termsOf([bless]), [{ source: "bless", results: [1, 2] }]) == DiceDontFit),
    assert(
      termsTotal(termsOf([bless]), [{ source: "bless", results: [1] }, { source: "bless", results: [2] }])
        == DiceDontFit
    ),
    assert(
      termsTotal(termsOf([bless]), [{ source: "bless", results: [1] }, { source: "bane", results: [2] }])
        == DiceDontFit
    ),
    assert(termsTotal(termsOf([passWithoutTrace]), [{ source: "passWithoutTrace", results: [1] }]) == DiceDontFit),
  }

  run exhaustionReducesEveryD20TestByTwicePerLevel = all {
    assert(rollModifierTerms(everyEffect, 3, attack) == termsOf([bless, bane]).append(exhaustionThree)),
    assert(rollModifierTerms([], 3, save) == [exhaustionThree]),
    assert(rollModifierTerms([], 3, checkWithoutSkill) == [exhaustionThree]),
    assert(rollModifierTerms(everyEffect, 0, perceptionCheck) == termsOf([enthrall])),
    assert(exhaustionTerms(0) == []),
    assert(exhaustionTerms(5) == [{ source: ExhaustionSource, delta: FixedAmount({ sign: -1, amount: 10 }) }]),
  }

  run exhaustionNeedsNoDiceAndCombinesWithEveryEffect = all {
    assert(
      termsTotal(
        rollModifierTerms([bless, secondBless], 2, save),
        [{ source: "secondBless", results: [4] }],
      ) == TermsTotalOf(0)
    ),
    assert(termsTotal(exhaustionTerms(1), []) == TermsTotalOf(-2)),
    assert(termsTotal(exhaustionTerms(1), [{ source: ExhaustionSource, results: [1] }]) == DiceDontFit),
  }
}
