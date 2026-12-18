// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.spell-damage-roll-ability-modifier
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeatureSpellDamageRollAbilityModifierCore {
  import damageComponentAdjustments.* from "./damage-component-adjustments"
  import spellDamageProjectionCore.* from "./spell-damage-projection-core"
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:8676: Elemental Affinity: "when you
  //   cast a spell that deals damage of that type, you can add your Charisma
  //   modifier to one damage roll of that spell."
  // - .references/srd-5.2.1/rules-glossary.md: Critical Hit doubles a damage
  //   roll's dice, not its modifiers.
  // - UBIQUITOUS_LANGUAGE.md: Damage Roll, Ability Modifier, Critical Hit.

  // One damage roll of the cast spell: its damage type, the total of its
  // rolled dice and its own flat bonus.
  type SpellDamageRoll = {
    damageType: RuleDamageType,
    diceTotal: int,
    flat: int,
  }

  type SpellDamageRollAbilityModifierFeature = {
    damageType: RuleDamageType,
    abilityModifier: int,
  }

  // The caster adds the modifier to no roll, or to one roll of the spell named
  // by its position among all the cast's damage rolls (every attack of a
  // sequence or chain, an attack's roll and its burst's roll, each roll of an
  // area save). One choice per cast makes "one damage roll" structural.
  type SpellDamageRollChoice =
    | NoDamageRollChoice
    | AddToDamageRoll(int)

  // The spell deals the feature's damage type when any of its rolls does, so
  // any of its rolls may take the modifier.
  pure def spellDealsFeatureDamageType(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
  ): bool =
    rolls.foldl(false, (dealt, roll) => dealt or roll.damageType == feature.damageType)

  pure def legalSpellDamageRollChoice(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
    choice: SpellDamageRollChoice,
  ): bool =
    match choice {
      | NoDamageRollChoice => true
      | AddToDamageRoll(index) => all {
          spellDealsFeatureDamageType(rolls, feature),
          index >= 0,
          index < rolls.length(),
        }
    }

  pure def spellDamageRollBonus(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
    choice: SpellDamageRollChoice,
    index: int,
  ): int =
    if (not(legalSpellDamageRollChoice(rolls, feature, choice))) 0
    else match choice {
      | NoDamageRollChoice => 0
      | AddToDamageRoll(chosen) => if (chosen == index) feature.abilityModifier else 0
    }

  // A Critical Hit doubles the roll's dice only: its flat bonus and the added
  // modifier are added once.
  pure def spellDamageRollTotal(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
    choice: SpellDamageRollChoice,
    index: int,
    critical: bool,
  ): int = {
    val roll = rolls[index]
    val dice = if (critical) 2 * roll.diceTotal else roll.diceTotal
    dice + roll.flat + spellDamageRollBonus(rolls, feature, choice, index)
  }

  // A successful save's half damage halves the roll's total with the
  // modifier in it, through the shared spell save halving rule.
  pure def halvedSpellDamageRollTotal(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
    choice: SpellDamageRollChoice,
    index: int,
  ): int =
    spellSaveSuccessDamageAmount(
      SpellHalfDamageOnSuccessfulSave,
      spellDamageRollTotal(rolls, feature, choice, index, false),
    )

  // The damage of every roll of the cast, none critical.
  pure def spellDamageTotal(
    rolls: List[SpellDamageRoll],
    feature: SpellDamageRollAbilityModifierFeature,
    choice: SpellDamageRollChoice,
  ): int =
    rolls.indices().fold(0, (total, index) =>
      total + spellDamageRollTotal(rolls, feature, choice, index, false)
    )
}
