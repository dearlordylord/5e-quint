// -*- mode: Bluespec; -*-
// UNIT-PROFILE-COVERAGE: verification-owner:qnt-proof unit-feature.potent-cantrip

module unitFeaturePotentCantripCoreExamples {
  import unitFeaturePotentCantripCore.* from "./unit-feature-potent-cantrip-core"

  pure val missedCantripAtACreature: SpellOutcomeFacts = {
    event: AttackMissed,
    spellLevel: 0,
    target: CreatureTarget,
  }

  run test_potent_cantrip_halves_damage_for_creature_miss_or_success_and_suppresses_effects = {
    all {
      assert(potentCantripDamage(potentCantripTriggers, missedCantripAtACreature, 5) == 2),
      assert(potentCantripDamage(
        potentCantripTriggers,
        { ...missedCantripAtACreature, event: SavingThrowSucceeded },
        5,
      ) == 2),
      assert(not(potentCantripAdditionalEffectsApply(
        potentCantripTriggers,
        missedCantripAtACreature,
      ))),
    }
  }

  run test_potent_cantrip_needs_a_cantrip_at_a_creature = {
    all {
      assert(potentCantripDamage(
        potentCantripTriggers,
        { ...missedCantripAtACreature, target: ObjectTarget },
        5,
      ) == 0),
      assert(potentCantripDamage(
        potentCantripTriggers,
        { ...missedCantripAtACreature, spellLevel: 1 },
        5,
      ) == 0),
      assert(potentCantripAdditionalEffectsApply(
        potentCantripTriggers,
        { ...missedCantripAtACreature, spellLevel: 1 },
      )),
    }
  }

  run test_a_filter_that_names_no_facet_fires_for_every_spell_at_its_outcome = {
    val anySpell = { on: AttackMissed, filter: { spellLevel: AnySpellLevel, target: AnyTarget } }
    all {
      assert(spellOutcomeTriggerFires(anySpell, { ...missedCantripAtACreature, spellLevel: 3 })),
      assert(spellOutcomeTriggerFires(anySpell, { ...missedCantripAtACreature, target: ObjectTarget })),
      assert(not(spellOutcomeTriggerFires(
        anySpell,
        { ...missedCantripAtACreature, event: SavingThrowSucceeded },
      ))),
    }
  }
}
