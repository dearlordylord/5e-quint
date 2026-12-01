// -*- mode: Bluespec; -*-

// KERNEL-COVERAGE: qnt-owner BATTLE.ATTACK.OUTCOME_TRIGGER

// RAW trace:
// - Features that fire during an attack name the event and the attack in their
//   own text. .references/srd-5.2.1/equipment.md "Cleave": "If you hit a
//   creature with a melee attack roll using this weapon"; "Graze": "If your
//   attack roll with this weapon misses a creature"; "Push", "Sap" and
//   "Topple": "If you hit a creature with this weapon"; "Slow" and "Vex": "If
//   you hit a creature with this weapon and deal damage to it".
// - .references/srd-5.2.1/feats.md "Savage Attacker": "when you hit a target
//   with a weapon", so an object hit counts as well as a creature hit.
// - UBIQUITOUS_LANGUAGE.md defines Attack Outcome Trigger.
//
// Scope: this module owns whether one attack matches a trigger: its event, and
// a filter that is a list of alternatives, each a set of facets that must all
// hold; and whether a trigger fires only for attacks with given facets, which
// a feature whose effect needs one of those facts requires. It does not model
// what a feature does once it fires, its costs or its once-per-turn limits.

module attackOutcomeTriggerCore {
  type AttackOutcomeEvent =
    | AttackHit
    | AttackMissed
    | AttackDamageDealt

  type AttackSource =
    | WeaponAttack
    | UnarmedStrikeAttack

  type AttackRange =
    | MeleeAttack
    | RangedAttack

  type AttackTargetKind =
    | CreatureTarget
    | ObjectTarget

  // A facet a filter alternative leaves out doesn't constrain the attack.
  type AttackSourceFacet =
    | AnyAttackSource
    | OnlyAttackSource(AttackSource)

  type AttackRangeFacet =
    | AnyAttackRange
    | OnlyAttackRange(AttackRange)

  type AttackTargetFacet =
    | AnyAttackTarget
    | OnlyAttackTarget(AttackTargetKind)

  type AttackOutcomeFacets = {
    attackSource: AttackSourceFacet,
    attackRange: AttackRangeFacet,
    target: AttackTargetFacet,
  }

  // The filter's alternatives are a non-empty list in the runtime; an empty
  // list here matches nothing, which no admitted record can carry.
  type AttackOutcomeTrigger = {
    on: AttackOutcomeEvent,
    anyOf: List[AttackOutcomeFacets],
  }

  type AttackOutcomeFacts = {
    attackSource: AttackSource,
    attackRange: AttackRange,
    target: AttackTargetKind,
  }

  pure val unconstrainedFacets: AttackOutcomeFacets = {
    attackSource: AnyAttackSource,
    attackRange: AnyAttackRange,
    target: AnyAttackTarget,
  }

  pure def attackSourceFacetHolds(
    facet: AttackSourceFacet,
    source: AttackSource,
  ): bool = match facet {
    | AnyAttackSource => true
    | OnlyAttackSource(required) => required == source
  }

  pure def attackRangeFacetHolds(
    facet: AttackRangeFacet,
    attackRange: AttackRange,
  ): bool = match facet {
    | AnyAttackRange => true
    | OnlyAttackRange(required) => required == attackRange
  }

  pure def attackTargetFacetHolds(
    facet: AttackTargetFacet,
    target: AttackTargetKind,
  ): bool = match facet {
    | AnyAttackTarget => true
    | OnlyAttackTarget(required) => required == target
  }

  pure def attackOutcomeFacetsHold(
    facets: AttackOutcomeFacets,
    facts: AttackOutcomeFacts,
  ): bool = all {
    attackSourceFacetHolds(facets.attackSource, facts.attackSource),
    attackRangeFacetHolds(facets.attackRange, facts.attackRange),
    attackTargetFacetHolds(facets.target, facts.target),
  }

  pure def attackOutcomeFilterMatches(
    anyOf: List[AttackOutcomeFacets],
    facts: AttackOutcomeFacts,
  ): bool = anyOf.foldl(false, (matched, facets) =>
    matched or attackOutcomeFacetsHold(facets, facts)
  )

  // A required facet holds in an alternative only when the alternative names
  // it with the same value; a facet left out could be anything.
  pure def attackSourceFacetRequired(
    required: AttackSourceFacet,
    named: AttackSourceFacet,
  ): bool = match required {
    | AnyAttackSource => true
    | OnlyAttackSource(_) => required == named
  }

  pure def attackRangeFacetRequired(
    required: AttackRangeFacet,
    named: AttackRangeFacet,
  ): bool = match required {
    | AnyAttackRange => true
    | OnlyAttackRange(_) => required == named
  }

  pure def attackTargetFacetRequired(
    required: AttackTargetFacet,
    named: AttackTargetFacet,
  ): bool = match required {
    | AnyAttackTarget => true
    | OnlyAttackTarget(_) => required == named
  }

  pure def attackOutcomeFacetsNameRequired(
    required: AttackOutcomeFacets,
    named: AttackOutcomeFacets,
  ): bool = all {
    attackSourceFacetRequired(required.attackSource, named.attackSource),
    attackRangeFacetRequired(required.attackRange, named.attackRange),
    attackTargetFacetRequired(required.target, named.target),
  }

  pure def attackOutcomeTriggerFiresOnlyFor(
    trigger: AttackOutcomeTrigger,
    event: AttackOutcomeEvent,
    required: AttackOutcomeFacets,
  ): bool = all {
    trigger.on == event,
    trigger.anyOf.foldl(true, (every, facets) =>
      every and attackOutcomeFacetsNameRequired(required, facets)
    ),
  }

  pure def attackOutcomeTriggerFires(
    trigger: AttackOutcomeTrigger,
    event: AttackOutcomeEvent,
    facts: AttackOutcomeFacts,
  ): bool = all {
    trigger.on == event,
    attackOutcomeFilterMatches(trigger.anyOf, facts),
  }
}
