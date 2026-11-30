// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR

// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md#Poisoned: "You have Disadvantage
//   on attack rolls and ability checks."
// - .references/srd-5.2.1/rules-glossary.md#Help [Action]: the ally "has
//   Advantage on the next ability check it makes with the chosen skill".
// - .references/srd-5.2.1/rules-glossary.md#Advantage and #Disadvantage, with
//   playing-the-game.md "D20 Tests": one source of each cancels, however many
//   there are. d20TestRollMode owns that combination.
// - Feature, spell and effect sources (Large Form's "Advantage on Strength
//   checks", Hex's "Disadvantage on ability checks made with the chosen
//   ability", Hunter's Mark's Advantage on checks to find the target, a
//   feature's Advantage on checks to end a condition) reach the check as
//   counted Advantage and Disadvantage.
//
// Scope: how the sources that reach one ability check combine, and that a
// Help benefit for the check's skill is used up by it. Which feature, effect
// or procedure gives a source is owned by its own core; this core takes each
// as a flag or count.

module abilityCheckRollModeCollectorCore {
  import d20TestRollMode.* from "./d20-test-roll-mode"

  type AbilityCheckCircumstances = {
    poisoned: bool,
    // A Help benefit for the check's skill: none for a check without a skill.
    helpBenefit: bool,
    otherAdvantageSources: int,
    otherDisadvantageSources: int,
  }

  type AbilityCheckRoll = { mode: D20TestRollMode, helpUsed: bool }

  pure def abilityCheckRollModeSources(
    c: AbilityCheckCircumstances,
  ): D20TestRollModeSources = {
    advantage: c.helpBenefit or c.otherAdvantageSources > 0,
    disadvantage: c.poisoned or c.otherDisadvantageSources > 0,
  }

  // What the table rolls, and whether the check uses up a Help benefit.
  pure def abilityCheckRoll(c: AbilityCheckCircumstances): AbilityCheckRoll = {
    mode: d20TestRollModeFromSources(abilityCheckRollModeSources(c)),
    helpUsed: c.helpBenefit,
  }
}
