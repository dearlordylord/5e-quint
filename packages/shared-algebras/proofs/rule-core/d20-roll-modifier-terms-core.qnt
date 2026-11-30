// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.D20_TEST.ROLL_MODIFIER_TERMS

// RAW trace:
// - .references/srd-5.2.1/spells.md#Bless: "Whenever a target makes an attack
//   roll or a saving throw before the spell ends, the target adds 1d4 to the
//   attack roll or save."
// - .references/srd-5.2.1/spells.md#Bane: "must subtract 1d4 from the attack
//   roll or save".
// - .references/srd-5.2.1/spells.md#Guidance: the target "adds 1d4 to any
//   ability check using the chosen skill".
// - .references/srd-5.2.1/spells.md#Pass without Trace: "a +10 bonus to
//   Dexterity (Stealth) checks"; #Enthrall: "a -10 penalty to Wisdom
//   (Perception) checks".
//
// Scope: which of a creature's roll modifier effects reach one D20 Test, the
// fixed number a term adds when it has one, and what the terms add when the
// engine judges the roll (a Death Saving Throw) from the dice the roller
// gives. Which spell gives an effect, and how long it lasts, is owned by that
// spell's lifecycle; for other rolls the table rolls any dice and supplies the
// total or the outcome.

module d20RollModifierTermsCore {
  type D20RollKind = AttackRollKind | SavingThrowKind | AbilityCheckKind

  // A skill choice is made when the spell is cast, so an effect in the battle
  // holds either no filter or the chosen skill.
  type SkillFilter = NoSkillFilter | FixedSkill(str) | SkillStillToChoose

  type RollModifierDelta =
    | FixedAmount({ sign: int, amount: int })
    | Dice({ sign: int, dice: int, dieSize: int })

  // The spell or feature procedure that gave the effect, and its creature.
  type RollModifierEffect = {
    source: str,
    on: Set[D20RollKind],
    skillFilter: SkillFilter,
    delta: RollModifierDelta,
  }

  // A check's skill, when it uses one: the empty string for none.
  type D20Roll = { kind: D20RollKind, skill: str }

  pure val NoSkill: str = ""

  pure def skillFilterMatches(skillFilter: SkillFilter, roll: D20Roll): bool =
    match skillFilter {
      | NoSkillFilter => true
      | FixedSkill(skill) => roll.kind == AbilityCheckKind and roll.skill == skill
      | SkillStillToChoose => false
    }

  pure def reachesRoll(effect: RollModifierEffect, roll: D20Roll): bool =
    effect.on.contains(roll.kind) and skillFilterMatches(effect.skillFilter, roll)

  // The terms the hole for this roll carries: one for each effect that reaches
  // it, in the creature's order, each keeping its source, so two effects with
  // the same delta stay two terms.
  pure def rollModifierTerms(
    effects: List[RollModifierEffect],
    roll: D20Roll,
  ): List[RollModifierEffect] =
    effects.select(effect => reachesRoll(effect, roll))

  // A flat amount, or dice of size 1, always adds the same number.
  pure def hasFixedNumber(delta: RollModifierDelta): bool =
    match delta {
      | FixedAmount(_) => true
      | Dice(d) => d.dieSize == 1
    }

  // The signed number, for a term with one; 0 otherwise.
  pure def fixedNumber(delta: RollModifierDelta): int =
    match delta {
      | FixedAmount(f) => f.sign * f.amount
      | Dice(d) => if (d.dieSize == 1) d.sign * d.dice else 0
    }

  // The faces the roller gave for the term with this source.
  type DiceRoll = { source: str, results: List[int] }

  // What the terms add, or that the dice given don't fit them.
  type TermsTotal = TermsTotalOf(int) | DiceDontFit

  pure def rollsFor(source: str, rolls: List[DiceRoll]): List[DiceRoll] =
    rolls.select(roll => roll.source == source)

  // One face per die, each from 1 to the die's size.
  pure def rollFitsDice(delta: RollModifierDelta, roll: DiceRoll): bool =
    match delta {
      | FixedAmount(_) => false
      | Dice(d) =>
          d.dieSize != 1 and roll.results.length() == d.dice and
          roll.results.foldl(true, (fits, face) => fits and face >= 1 and face <= d.dieSize)
    }

  // A term with a fixed number needs no dice; any other needs exactly one
  // roll that fits its dice.
  pure def termHasItsDice(term: RollModifierEffect, rolls: List[DiceRoll]): bool =
    hasFixedNumber(term.delta) or (
      rollsFor(term.source, rolls).length() == 1 and
      rollsFor(term.source, rolls).foldl(true, (fits, roll) => fits and rollFitsDice(term.delta, roll))
    )

  pure def rollHasADiceTerm(roll: DiceRoll, terms: List[RollModifierEffect]): bool =
    terms.select(term => term.source == roll.source and not(hasFixedNumber(term.delta))).length() > 0

  // The signed number one term adds: its fixed number, or its rolled faces.
  pure def termValue(term: RollModifierEffect, rolls: List[DiceRoll]): int =
    match term.delta {
      | FixedAmount(f) => f.sign * f.amount
      | Dice(d) =>
          if (d.dieSize == 1) d.sign * d.dice
          else d.sign * rollsFor(term.source, rolls).foldl(0, (sum, roll) =>
            sum + roll.results.foldl(0, (faces, face) => faces + face))
    }

  pure def termsTotal(terms: List[RollModifierEffect], rolls: List[DiceRoll]): TermsTotal =
    if (
      terms.foldl(true, (fits, term) => fits and termHasItsDice(term, rolls)) and
      rolls.foldl(true, (fits, roll) => fits and rollHasADiceTerm(roll, terms))
    )
      TermsTotalOf(terms.foldl(0, (sum, term) => sum + termValue(term, rolls)))
    else DiceDontFit
}
