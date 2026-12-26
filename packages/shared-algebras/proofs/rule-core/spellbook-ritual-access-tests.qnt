// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof character-sheet.spellbook-ritual-invocation
// SRD 5.2.1 classes.md:10239: "You can cast any spell as a Ritual if that spell
// has the Ritual tag and the spell is in your spellbook. You needn't have the
// spell prepared, but you must read from the book to cast a spell in this way."
module spellbook_ritual_access_tests {
  import spellbookRitualAccess.* from "./spellbook-ritual-access"

  pure val ritualInTheBook: SpellbookRitualAccessFacts = {
    spellDefinition: SpellbookRitualTaggedLevelOnePlusSpell,
    accessPath: SpellbookRitualInSpellbook,
    feature: SpellbookRitualFeaturePresentForSpellbookSource,
  }

  // The Ritual takes 10 minutes longer and no spell slot
  // (rules-glossary.md:1226).
  run castsARitualFromTheBook_test =
    assert(applySpellbookRitualAccess(ritualInTheBook) == SpellbookRitualAccepted({ invocation: {
      spellSlotCostKind: "none",
      preparationRequirement: "not_required",
      requiredSpellAccess: "spellbook",
      additionalCastingTimeMinutes: 10,
      requiresReadingSpellbook: true,
    } }))

  // Ritual Adept doesn't admit it. The general rule for a prepared Ritual spell
  // (spells.md:97) does, and no model states that rule yet (#1524).
  run rejectsAPreparedSpellThatIsNotInTheBook_test =
    assert(applySpellbookRitualAccess({ ...ritualInTheBook, accessPath: SpellbookRitualPreparedOnlyNotInSpellbook }) == SpellbookRitualRejected)

  run rejectsASpellWithoutTheRitualTag_test =
    assert(applySpellbookRitualAccess({ ...ritualInTheBook, spellDefinition: SpellbookNonRitualLevelOnePlusSpell }) == SpellbookRitualRejected)

  run rejectsAWizardWithoutTheFeature_test =
    assert(applySpellbookRitualAccess({ ...ritualInTheBook, feature: SpellbookRitualFeatureMissing }) == SpellbookRitualRejected)

  run rejectsACantrip_test =
    assert(applySpellbookRitualAccess({ ...ritualInTheBook, spellDefinition: SpellbookNonLeveledSpell }) == SpellbookRitualRejected)
}
