// -*- mode: Bluespec; -*-
// RAW-COVERAGE: qnt-owner RAW-QCORE9-UNIT-FEATURE-PROFILES-001
// UNIT-PROFILE-COVERAGE: qnt-owner unit-feature.potent-cantrip
// KERNEL-COVERAGE: qnt-owner BATTLE.FEATURE.PROCEDURE_PROFILE_SEMANTICS

module unitFeaturePotentCantripCore {
  // RAW anchors:
  // - .references/srd-5.2.1/classes.md:11528-11530: "When you cast a cantrip
  //   at a creature and you miss with the attack roll or the target succeeds
  //   on a saving throw against the cantrip, the target takes half the
  //   cantrip's damage (if any) but suffers no additional effect from the
  //   cantrip." The record names those two outcomes as Spell Outcome
  //   Triggers, each filtered to a level 0 spell (a cantrip) at a creature.
  // - UBIQUITOUS_LANGUAGE.md: Spellcasting, Attack Roll, Saving Throw, Damage,
  //   Objects, and Creature.

  type SpellOutcomeEvent =
    | AttackMissed
    | SavingThrowSucceeded

  type SpellOutcomeTarget =
    | CreatureTarget
    | ObjectTarget

  // A facet the filter leaves out doesn't constrain the spell, as an omitted
  // optional field in the record does.
  type SpellLevelFacet =
    | AnySpellLevel
    | SpellLevelIs(int)

  type TargetFacet =
    | AnyTarget
    | TargetIs(SpellOutcomeTarget)

  type SpellOutcomeFilter = {
    spellLevel: SpellLevelFacet,
    target: TargetFacet,
  }

  type SpellOutcomeTrigger = {
    on: SpellOutcomeEvent,
    filter: SpellOutcomeFilter,
  }

  type SpellOutcomeFacts = {
    event: SpellOutcomeEvent,
    spellLevel: int,
    target: SpellOutcomeTarget,
  }

  pure val cantripAtACreature: SpellOutcomeFilter = {
    spellLevel: SpellLevelIs(0),
    target: TargetIs(CreatureTarget),
  }

  pure val potentCantripTriggers: List[SpellOutcomeTrigger] = [
    { on: AttackMissed, filter: cantripAtACreature },
    { on: SavingThrowSucceeded, filter: cantripAtACreature },
  ]

  pure def spellLevelFacetHolds(named: SpellLevelFacet, spellLevel: int): bool =
    match named {
      | AnySpellLevel => true
      | SpellLevelIs(level) => level == spellLevel
    }

  pure def targetFacetHolds(named: TargetFacet, target: SpellOutcomeTarget): bool =
    match named {
      | AnyTarget => true
      | TargetIs(named_target) => named_target == target
    }

  pure def spellOutcomeTriggerFires(
    trigger: SpellOutcomeTrigger,
    facts: SpellOutcomeFacts,
  ): bool = and {
    trigger.on == facts.event,
    spellLevelFacetHolds(trigger.filter.spellLevel, facts.spellLevel),
    targetFacetHolds(trigger.filter.target, facts.target),
  }

  pure def potentCantripApplies(
    triggers: List[SpellOutcomeTrigger],
    facts: SpellOutcomeFacts,
  ): bool =
    triggers.indices().exists(i => spellOutcomeTriggerFires(triggers[i], facts))

  pure def potentCantripDamage(
    triggers: List[SpellOutcomeTrigger],
    facts: SpellOutcomeFacts,
    normalDamage: int,
  ): int =
    if (potentCantripApplies(triggers, facts)) normalDamage / 2 else 0

  pure def potentCantripAdditionalEffectsApply(
    triggers: List[SpellOutcomeTrigger],
    facts: SpellOutcomeFacts,
  ): bool =
    not(potentCantripApplies(triggers, facts))
}
