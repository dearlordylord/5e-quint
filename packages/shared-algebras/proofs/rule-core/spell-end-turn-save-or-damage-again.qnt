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
  type SpellRule = {
    level: int,
    dice: int,
    dicePerSlotLevel: int,
    dieSize: int,
    rounds: int,
  }

  // What the spell still does to its target. The caster concentrates on it
  // exactly while it lasts.
  type Haunting =
    | Ended
    | Lasting({ slotLevel: int, roundsLeft: int })

  type SaveOutcome = { damage: int, haunting: Haunting }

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
      { damage: roll / 2, haunting: Ended }
    else
      {
        damage: roll,
        haunting: Lasting({ slotLevel: slotLevel, roundsLeft: rule.rounds }),
      }

  pure def endTurnSaveIsDue(haunting: Haunting): bool =
    match haunting {
      | Ended => false
      | Lasting(_) => true
    }

  // A success deals nothing: only the casting's own save halves the damage.
  pure def endTurnSave(
    haunting: Haunting, succeeded: bool, roll: int
  ): SaveOutcome =
    if (succeeded or not(endTurnSaveIsDue(haunting)))
      { damage: 0, haunting: Ended }
    else
      { damage: roll, haunting: haunting }

  pure def roundPasses(haunting: Haunting): Haunting =
    match haunting {
      | Ended => Ended
      | Lasting(casting) =>
        if (casting.roundsLeft <= 1) Ended
        else Lasting({ ...casting, roundsLeft: casting.roundsLeft - 1 })
    }

  pure def concentrationEnds(haunting: Haunting): Haunting = Ended

  pure def casterConcentrates(haunting: Haunting): bool =
    endTurnSaveIsDue(haunting)

  pure def hasDisadvantage(haunting: Haunting, test: D20Test): bool =
    match test {
      | SavingThrow => false
      | AttackRoll => haunting != Ended
      | AbilityCheck => haunting != Ended
    }
}
