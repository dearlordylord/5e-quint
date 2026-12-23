// -*- mode: Bluespec; -*-
// KERNEL-COVERAGE: qnt-owner BATTLE.STAT_BLOCK.CONSTANT_CONDITION BATTLE.STAT_BLOCK.AUTOMATIC_MAGIC_DEFENSE

// RAW anchors:
// - monsters-A-Z.md, "Invisible Stalker", Invisibility: "has the Invisible
//   condition".
// - monsters-A-Z.md, "Rakshasa", Greater Magic Resistance: "automatically
//   succeeds on saving throws against spells and other magical effects, and the
//   attack rolls of spells automatically miss it".
// - rules-glossary.md, "Immunity": a condition the creature is immune to
//   "doesn't affect" it.
// - playing-the-game.md, "Saving Throws": "If you don't want to resist the
//   effect, you can choose to fail the save without rolling."
module statBlockInvisibilityAndMagicDefenseTraits {
  type SavingThrowSource = AgainstMagicalEffect | AgainstNonmagicalEffect

  type AttackRollSource = AttackRollOfASpell | OtherAttackRoll

  type SavingThrowResolution =
    | SucceedsWithoutRolling
    | FailsWithoutRolling
    | Rolls

  type SavingThrowAnswer =
    | SuccessWithoutRoll
    | FailureWithoutRoll
    | RolledOutcome

  /// What the trait says the creature has doesn't end, but Immunity still
  /// keeps it off.
  pure def hasCondition(
    traitGivesIt: bool,
    somethingElseGivesIt: bool,
    immuneToIt: bool,
  ): bool =
    (traitGivesIt or somethingElseGivesIt) and not(immuneToIt)

  /// The trait's success stands where a condition would fail the save
  /// (ASSUMPTIONS.md A153).
  pure def savingThrowResolution(
    hasTrait: bool,
    source: SavingThrowSource,
    conditionFailsIt: bool,
  ): SavingThrowResolution =
    if (hasTrait and source == AgainstMagicalEffect) SucceedsWithoutRolling
    else if (conditionFailsIt) FailsWithoutRolling
    else Rolls

  /// The creature may still choose to fail a save it would succeed on.
  pure def answerIsAccepted(
    resolution: SavingThrowResolution,
    answer: SavingThrowAnswer,
  ): bool =
    match resolution {
      | SucceedsWithoutRolling => answer != RolledOutcome
      | FailsWithoutRolling => answer == FailureWithoutRoll
      | Rolls => true
    }

  /// An automatic miss is a miss on a natural 20 too.
  pure def attackRollHits(
    hasTrait: bool,
    source: AttackRollSource,
    naturalD20: int,
    total: int,
    armorClass: int,
  ): bool =
    if (hasTrait and source == AttackRollOfASpell) false
    else if (naturalD20 == 1) false
    else naturalD20 == 20 or total >= armorClass
}
