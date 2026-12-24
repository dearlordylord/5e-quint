// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ABILITY_CHECK.ROLL_MODE_COLLECTOR

// RAW trace:
// - .references/srd-5.2.1/rules-glossary.md#Poisoned: "You have Disadvantage
//   on attack rolls and ability checks."
// - .references/srd-5.2.1/rules-glossary.md#Frightened: "You have Disadvantage
//   on ability checks and attack rolls while the source of fear is within line
//   of sight." The Frightened core owns when it is.
// - .references/srd-5.2.1/rules-glossary.md#Help [Action]: the ally "has
//   Advantage on the next ability check they make with the chosen skill or
//   tool".
// - .references/srd-5.2.1/playing-the-game.md#Initiative: combatants "make a
//   Dexterity check", so Initiative's sources combine the same way.
// - .references/srd-5.2.1/rules-glossary.md#Advantage and #Disadvantage, with
//   playing-the-game.md "D20 Tests": one source of each cancels, however many
//   there are. d20TestRollMode owns that combination.
// - Feature, spell and effect sources (Large Form's and Rage's "Advantage on
//   Strength checks", Hex's "Disadvantage on ability checks made with the
//   chosen ability", Hunter's Mark's Advantage on checks to find the target, a
//   feature's Advantage on checks to end a condition) and worn armor's
//   "Disadvantage on Dexterity (Stealth) checks" (equipment.md#Stealth) reach
//   the check as counted Advantage and Disadvantage. So does a held Sentinel
//   Shield's Advantage on Wisdom (Perception) checks (magic-items.md), and a
//   Stat Block trait's Disadvantage (monsters-A-Z.md#Kobold Warrior, Sunlight
//   Sensitivity: "While in sunlight, the kobold has Disadvantage on ability
//   checks and attack rolls") while the table reports its creature in the
//   light the trait names (ASSUMPTIONS.md A148).
// - .references/srd-5.2.1/rules-glossary.md#Passive Perception: "If the
//   creature has Advantage on such checks, increase the score by 5. If the
//   creature has Disadvantage on them, decrease the score by 5."
//
// Scope: how the sources that reach one ability check combine. Which feature,
// effect or procedure gives a source, and when a Help benefit is used up
// (help-ability-check-core), is owned by that source's own core; this core
// takes each as a flag or count.

module abilityCheckRollModeCollectorCore {
  import d20TestRollMode.* from "./d20-test-roll-mode"

  type AbilityCheckCircumstances = {
    poisoned: bool,
    frightenedSourceWithinLineOfSight: bool,
    // A Help benefit for the check's skill: none for a check without a skill.
    helpBenefit: bool,
    otherAdvantageSources: int,
    otherDisadvantageSources: int,
  }

  pure def abilityCheckRollModeSources(
    c: AbilityCheckCircumstances,
  ): D20TestRollModeSources = {
    advantage: c.helpBenefit or c.otherAdvantageSources > 0,
    disadvantage: c.poisoned or c.frightenedSourceWithinLineOfSight or c.otherDisadvantageSources > 0,
  }

  // What the table rolls.
  pure def abilityCheckRollMode(c: AbilityCheckCircumstances): D20TestRollMode =
    d20TestRollModeFromSources(abilityCheckRollModeSources(c))

  // The same check by a creature whose trait gives it Disadvantage on ability
  // checks while it is in a light.
  pure def lightSensitiveCheck(c: AbilityCheckCircumstances, inNamedLight: bool): AbilityCheckCircumstances =
    if (inNamedLight) { ...c, otherDisadvantageSources: c.otherDisadvantageSources + 1 } else c

  // `score` is 10 plus the creature's Wisdom (Perception) check bonus, and `c`
  // is what reaches its Wisdom (Perception) checks.
  pure def passivePerception(score: int, c: AbilityCheckCircumstances): int =
    match abilityCheckRollMode(c) {
      | AdvantageD20TestRoll => score + 5
      | DisadvantageD20TestRoll => score - 5
      | NormalD20TestRoll => score
    }
}
