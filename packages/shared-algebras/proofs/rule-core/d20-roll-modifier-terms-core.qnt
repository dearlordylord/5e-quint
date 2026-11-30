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
// - .references/srd-5.2.1/spells.md#Combining Spell Effects: "the effects of
//   the same spell cast multiple times don't combine. Instead, the most potent
//   effect—such as the highest bonus—from those castings applies while their
//   durations overlap. The most recent effect applies if the castings are
//   equally potent and their durations overlap".
// - .references/srd-5.2.1/rules-glossary.md#Exhaustion [Condition]: "When
//   you make a D20 Test, the roll is reduced by 2 times your Exhaustion
//   level."
//
// Scope: which of a creature's roll modifier effects reach one D20 Test, the
// term its Exhaustion level gives every D20 Test, the fixed number a term adds when it has one, and what the terms add when the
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

  // The spell or feature procedure that gave the effect, and its creature;
  // and the spell it comes from, which is the same for every casting of it.
  type RollModifierEffect = {
    source: str,
    spellCombiningKey: str,
    on: Set[D20RollKind],
    skillFilter: SkillFilter,
    delta: RollModifierDelta,
  }

  // A term a D20 Test's hole carries: an effect's, named by the effect's
  // source, or the creature's Exhaustion.
  type RollModifierTerm = { source: str, delta: RollModifierDelta }

  pure val ExhaustionSource: str = "exhaustion"

  // rules-glossary.md#Exhaustion [Condition]: 2 times the level.
  pure val ExhaustionD20TestPenaltyPerLevel = 2

  pure def effectTerm(effect: RollModifierEffect): RollModifierTerm =
    { source: effect.source, delta: effect.delta }

  // Every D20 Test of a creature with Exhaustion is reduced; a level of 0 is
  // no Exhaustion and gives no term.
  pure def exhaustionTerms(exhaustionLevel: int): List[RollModifierTerm] =
    if (exhaustionLevel > 0)
      [{
        source: ExhaustionSource,
        delta: FixedAmount({ sign: -1, amount: ExhaustionD20TestPenaltyPerLevel * exhaustionLevel }),
      }]
    else []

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

  // How potent an effect is, as twice the magnitude of its average: a flat
  // amount, or the average of its dice. Doubling keeps a die's half whole.
  pure def doubledPotency(delta: RollModifierDelta): int =
    match delta {
      | FixedAmount(f) => 2 * f.amount
      | Dice(d) => d.dice * (d.dieSize + 1)
    }

  // Whether the effect at one position applies over another casting of the
  // same spell: it is more potent, or as potent and more recent. A creature's
  // effects are in the order they began, so a later position is more recent.
  pure def outranksSameSpellCasting(
    effects: List[RollModifierEffect],
    index: int,
    otherIndex: int,
  ): bool =
    val potency = doubledPotency(effects[index].delta)
    val otherPotency = doubledPotency(effects[otherIndex].delta)
    potency > otherPotency or (potency == otherPotency and index > otherIndex)

  pure def appliesAmongCastings(effects: List[RollModifierEffect], index: int): bool =
    range(0, effects.length()).foldl(true, (applies, otherIndex) =>
      applies and (
        otherIndex == index or
        effects[otherIndex].spellCombiningKey != effects[index].spellCombiningKey or
        outranksSameSpellCasting(effects, index, otherIndex)
      ))

  // Effects of different spells all apply; of the castings of one spell, only
  // the most potent, or the most recent of the equally potent, whatever rolls
  // each reaches. The castings stay on the creature, so the one that applies
  // changes when another ends.
  pure def combinedSpellEffects(effects: List[RollModifierEffect]): List[RollModifierEffect] =
    range(0, effects.length()).foldl([], (kept, index) =>
      if (appliesAmongCastings(effects, index)) kept.append(effects[index]) else kept)

  // The effects that apply and reach this roll, in the creature's order.
  // Castings combine before any roll is matched, so a casting that applies
  // stops an equally potent earlier one even on rolls only the earlier one
  // reaches.
  pure def appliedRollModifierEffects(
    effects: List[RollModifierEffect],
    roll: D20Roll,
  ): List[RollModifierEffect] =
    combinedSpellEffects(effects).select(effect => reachesRoll(effect, roll))

  // The terms the hole for this roll carries: one for each effect that reaches
  // it and applies, in the creature's order, each keeping its source, so two
  // effects of different spells with the same delta stay two terms; then the
  // creature's Exhaustion, which reaches every D20 Test.
  pure def rollModifierTerms(
    effects: List[RollModifierEffect],
    exhaustionLevel: int,
    roll: D20Roll,
  ): List[RollModifierTerm] =
    appliedRollModifierEffects(effects, roll)
      .foldl([], (terms, effect) => terms.append(effectTerm(effect)))
      .concat(exhaustionTerms(exhaustionLevel))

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
  pure def termHasItsDice(term: RollModifierTerm, rolls: List[DiceRoll]): bool =
    hasFixedNumber(term.delta) or (
      rollsFor(term.source, rolls).length() == 1 and
      rollsFor(term.source, rolls).foldl(true, (fits, roll) => fits and rollFitsDice(term.delta, roll))
    )

  pure def rollHasADiceTerm(roll: DiceRoll, terms: List[RollModifierTerm]): bool =
    terms.select(term => term.source == roll.source and not(hasFixedNumber(term.delta))).length() > 0

  // The signed number one term adds: its fixed number, or its rolled faces.
  pure def termValue(term: RollModifierTerm, rolls: List[DiceRoll]): int =
    match term.delta {
      | FixedAmount(f) => f.sign * f.amount
      | Dice(d) =>
          if (d.dieSize == 1) d.sign * d.dice
          else d.sign * rollsFor(term.source, rolls).foldl(0, (sum, roll) =>
            sum + roll.results.foldl(0, (faces, face) => faces + face))
    }

  pure def termsTotal(terms: List[RollModifierTerm], rolls: List[DiceRoll]): TermsTotal =
    if (
      terms.foldl(true, (fits, term) => fits and termHasItsDice(term, rolls)) and
      rolls.foldl(true, (fits, roll) => fits and rollHasADiceTerm(roll, terms))
    )
      TermsTotalOf(terms.foldl(0, (sum, term) => sum + termValue(term, rolls)))
    else DiceDontFit
}
