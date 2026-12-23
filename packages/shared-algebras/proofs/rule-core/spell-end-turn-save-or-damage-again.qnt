// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.END_TURN_SAVE_OR_DAMAGE_AGAIN
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-end-turn-save-or-damage-again

// RAW trace:
// - .references/srd-5.2.1/spells.md, "Phantasmal Killer": "The target makes a
//   Wisdom saving throw. On a failed save, the target takes 4d10 Psychic
//   damage and has Disadvantage on ability checks and attack rolls for the
//   duration. On a successful save, the target takes half as much damage, and
//   the spell ends."
// - Same entry: "For the duration, the target makes a Wisdom saving throw at
//   the end of each of its turns. On a failed save, it takes the Psychic
//   damage again. On a successful save, the spell ends."
// - Same entry: "The damage increases by 1d10 for each spell slot level above
//   4."
// - .references/srd-5.2.1/rules-glossary.md, "Concentration": the spell ends
//   when its caster's Concentration does.
//
// Scope: what one casting does to its target at the cast and at each end of
// the target's turn, how long it lasts, and which of the target's D20 Tests it
// hinders. Damage taken here is before Resistance and Temporary Hit Points.
// ASSUMPTIONS.md A114: the damage again is a new roll of the casting's dice.

module spellEndTurnSaveOrDamageAgain {
  import combiningSpellEffectsCore.* from "./combining-spell-effects-core"

  // A107/A114: twice average damage compares potency; list order is recency.
  pure def recurringCastingApplies(
    spellKeys: List[str], dice: List[int], dieSizes: List[int], index: int
  ): bool = {
    val castings = range(0, spellKeys.length()).foldl([], (items, i) => items.append({
      spellCombiningKey: spellKeys[i],
      potency: wholePotency(dice[i] * (dieSizes[i] + 1)),
    }))
    appliesAmongCastings(castings, index)
  }

  type SpellRule = {
    level: int,
    dice: int,
    dicePerSlotLevel: int,
    dieSize: int,
    rounds: int,
  }

  // What the spell still does to its target. The caster concentrates on it
  // exactly while it lasts.
  type SpellEffect =
    | Ended
    | Lasting({ slotLevel: int, roundsLeft: int })

  type SaveOutcome = { damage: int, effect: SpellEffect }

  type D20Test = AttackRoll | AbilityCheck | SavingThrow

  pure def castingDice(rule: SpellRule, slotLevel: int): int =
    rule.dice + rule.dicePerSlotLevel * (slotLevel - rule.level)

  pure def isRollOf(rule: SpellRule, slotLevel: int, roll: int): bool = {
    val dice = castingDice(rule, slotLevel)
    dice <= roll and roll <= dice * rule.dieSize
  }

  pure def castingSave(
    rule: SpellRule, slotLevel: int, succeeded: bool, roll: int
  ): SaveOutcome =
    if (succeeded)
      { damage: roll / 2, effect: Ended }
    else
      {
        damage: roll,
        effect: Lasting({ slotLevel: slotLevel, roundsLeft: rule.rounds }),
      }

  pure def endTurnSaveIsDue(effect: SpellEffect): bool =
    match effect {
      | Ended => false
      | Lasting(_) => true
    }

  // A success deals nothing: only the casting's own save halves the damage.
  pure def endTurnSave(
    effect: SpellEffect, succeeded: bool, roll: int
  ): SaveOutcome =
    if (succeeded or not(endTurnSaveIsDue(effect)))
      { damage: 0, effect: Ended }
    else
      { damage: roll, effect: effect }

  pure def roundPasses(effect: SpellEffect): SpellEffect =
    match effect {
      | Ended => Ended
      | Lasting(casting) =>
        if (casting.roundsLeft <= 1) Ended
        else Lasting({ ...casting, roundsLeft: casting.roundsLeft - 1 })
    }

  pure def concentrationEnds(effect: SpellEffect): SpellEffect = Ended

  pure def casterConcentrates(effect: SpellEffect): bool =
    endTurnSaveIsDue(effect)

  pure def hasDisadvantage(effect: SpellEffect, test: D20Test): bool =
    match test {
      | SavingThrow => false
      | AttackRoll => effect != Ended
      | AbilityCheck => effect != Ended
    }
}
