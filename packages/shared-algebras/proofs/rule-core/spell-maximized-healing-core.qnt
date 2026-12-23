// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.SPELL.MAXIMIZED_HEALING
// UNIT-PROFILE-COVERAGE: qnt-owner spell.invocation-saving-throw-advantage-and-maximized-healing

module spellMaximizedHealingCore {
  import savingThrowModifierCollectorCore.* from "./saving-throw-modifier-collector-core"

  // SRD 5.2.1 spells.md, Beacon of Hope: "each target has Advantage on Wisdom
  // saving throws and Death Saving Throws and regains the maximum number of
  // Hit Points possible from any healing."

  type HealingDice = { dice: int, dieSize: int }

  // What the dice of a healing roll count as for one creature: the roll is
  // shared, so each creature it heals reads it for itself (ASSUMPTIONS A108).
  pure def healingDiceTotal(expr: HealingDice, rolled: int, maximized: bool): int =
    if (maximized) expr.dice * expr.dieSize else rolled

  pure def legalHealingRoll(expr: HealingDice, rolled: int): bool = all {
    expr.dice >= 1,
    expr.dieSize >= 1,
    rolled >= expr.dice,
    rolled <= expr.dice * expr.dieSize,
  }

  type SavingThrow = AbilitySave(SavingThrowAbility) | DeathSave

  pure def spellGivesSavingThrowAdvantage(spellAbility: SavingThrowAbility, savingThrow: SavingThrow): bool =
    match savingThrow {
      | AbilitySave(ability) => ability == spellAbility
      | DeathSave => true
    }
}
