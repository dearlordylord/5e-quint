// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.ongoing-feature-metamagic-options-per-spell

module unitFeatureMetamagicSpellModificationAdmissionCoreExamples {
  import unitFeatureMetamagicOptionFactCore.* from "./unit-feature-metamagic-option-fact-core"
  import unitFeatureMetamagicSpellModificationAdmissionCore.* from "./unit-feature-metamagic-spell-modification-admission-core"

  pure def metamagicAdmissionKnownOptions: Set[BattleRuntimeMetamagicOptionFact] =
    Set(
      quickenedSpellMetamagicFact,
      empoweredSpellMetamagicFact,
      heightenedSpellMetamagicFact,
      seekingSpellMetamagicFact,
    )

  run test_metamagic_spell_modification_admits_known_affordable_selection = {
    all {
      assert(selectedMetamagicOptionsKnown(
        metamagicAdmissionKnownOptions,
        Set(quickenedSpellMetamagicFact),
      )),
      assert(selectedMetamagicOptionsAffordable(
        Set(quickenedSpellMetamagicFact),
        2,
      )),
      assert(selectedMetamagicSpellModificationAdmission(
        metamagicAdmissionKnownOptions,
        Set(quickenedSpellMetamagicFact),
        2,
      )),
    }
  }

  run test_metamagic_spell_modification_rejects_unknown_selection = {
    all {
      assert(not(selectedMetamagicOptionsKnown(
        Set(quickenedSpellMetamagicFact),
        Set(quickenedSpellMetamagicFact, empoweredSpellMetamagicFact),
      ))),
      assert(not(selectedMetamagicSpellModificationAdmission(
        Set(quickenedSpellMetamagicFact),
        Set(quickenedSpellMetamagicFact, empoweredSpellMetamagicFact),
        3,
      ))),
    }
  }

  run test_metamagic_spell_modification_rejects_unaffordable_selection = {
    all {
      assert(selectedMetamagicSorceryPointCost(Set(quickenedSpellMetamagicFact)) == 2),
      assert(not(selectedMetamagicOptionsAffordable(
        Set(quickenedSpellMetamagicFact),
        1,
      ))),
      assert(not(selectedMetamagicSpellModificationAdmission(
        metamagicAdmissionKnownOptions,
        Set(quickenedSpellMetamagicFact),
        1,
      ))),
    }
  }

  run test_metamagic_spell_modification_admits_stacking_exception = {
    val selected = Set(quickenedSpellMetamagicFact, empoweredSpellMetamagicFact)
    all {
      assert(selectedMetamagicSorceryPointCost(selected) == 3),
      assert(selectedMetamagicOptionsCanStack(selected)),
      assert(selectedMetamagicSpellModificationAdmission(
        metamagicAdmissionKnownOptions,
        selected,
        3,
      )),
    }
  }

  run test_metamagic_spell_modification_rejects_non_stackable_pair = {
    val selected = Set(quickenedSpellMetamagicFact, heightenedSpellMetamagicFact)
    all {
      assert(not(selectedMetamagicOptionsCanStack(selected))),
      assert(not(selectedMetamagicSpellModificationAdmission(
        metamagicAdmissionKnownOptions,
        selected,
        4,
      ))),
    }
  }

  run test_metamagic_spell_modification_counts_neither_exception_toward_the_limit = {
    val selected = Set(
      quickenedSpellMetamagicFact,
      empoweredSpellMetamagicFact,
      seekingSpellMetamagicFact,
    )
    all {
      assert(selectedMetamagicOptionsCanStack(selected)),
      assert(selectedMetamagicOptionsCanStack(
        Set(empoweredSpellMetamagicFact, seekingSpellMetamagicFact),
      )),
      assert(selectedMetamagicSpellModificationAdmission(
        metamagicAdmissionKnownOptions,
        selected,
        4,
      )),
    }
  }

  run test_metamagic_spell_modification_raised_limit_admits_a_pair = {
    val pair = Set(quickenedSpellMetamagicFact, heightenedSpellMetamagicFact)
    val all4 = Set(
      quickenedSpellMetamagicFact,
      heightenedSpellMetamagicFact,
      empoweredSpellMetamagicFact,
      seekingSpellMetamagicFact,
    )
    all {
      assert(selectedMetamagicSorceryPointCost(all4) == 6),
      assert(selectedMetamagicOptionsWithinLimit(pair, 2)),
      assert(selectedMetamagicOptionsWithinLimit(all4, 2)),
      assert(not(selectedMetamagicOptionsWithinLimit(all4, 1))),
      assert(selectedMetamagicSpellModificationAdmissionWithinLimit(
        metamagicAdmissionKnownOptions,
        all4,
        6,
        2,
      )),
      assert(not(selectedMetamagicSpellModificationAdmissionWithinLimit(
        metamagicAdmissionKnownOptions,
        all4,
        5,
        2,
      ))),
    }
  }
}
