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
//   "Boon of Combat Prowess": "When you miss with an attack roll".
// - .references/srd-5.2.1/classes.md "Remarkable Athlete": "immediately after
//   you score a Critical Hit"; "Tactical Master": "When you attack with a
//   weapon whose mastery property you can use"; "Brutal Strike": "one
//   Strength-based attack roll of your choice on your turn"; "Hunter's Prey"
//   Horde Breaker: "Once on each of your turns when you make an attack with a
//   weapon".
// - .references/srd-5.2.1/spells.md "Alter Self" Natural Weapons: "you use
//   your spellcasting ability modifier for the attack and damage rolls".
// - UBIQUITOUS_LANGUAGE.md defines Attack Outcome Trigger.
//
// Scope: this module owns whether one attack matches a trigger: its event, and
// a filter that is a list of alternatives, each a set of facets that must all
// hold; whether a trigger fires only for attacks with given facets, which a
// feature whose effect needs one of those facts requires; and whether it fires
// for every attack, which a feature that acts on any attack requires. It does not model
// what a feature does once it fires, its costs or its once-per-turn limits.

module attackOutcomeTriggerCore {
  type AttackOutcomeEvent =
    | AttackMade
    | AttackHit
    | CriticalHit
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

  // A filter names one of the six abilities, as in "a Strength-based attack
  // roll".
  type AttackAbility =
    | StrengthAttack
    | DexterityAttack
    | ConstitutionAttack
    | IntelligenceAttack
    | WisdomAttack
    | CharismaAttack

  // An attack roll uses one of the six abilities, or the attacker's
  // spellcasting ability, whichever that is (Alter Self's Natural Weapons).
  // No filter names the spellcasting ability, so such an attack matches no
  // named ability.
  type AttackRollAbility =
    | NamedAbilityAttack(AttackAbility)
    | SpellcastingAbilityAttack

  type AttackTurn =
    | AttackersTurn
    | AnotherTurn

  type AttackWeaponMastery =
    | UsableWeaponMastery
    | NoWeaponMastery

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

  type AttackAbilityFacet =
    | AnyAttackAbility
    | OnlyAttackAbility(AttackAbility)

  type AttackTurnFacet =
    | AnyAttackTurn
    | OnlyAttackTurn(AttackTurn)

  type AttackWeaponMasteryFacet =
    | AnyWeaponMastery
    | OnlyWeaponMastery(AttackWeaponMastery)

  type AttackOutcomeFacets = {
    attackSource: AttackSourceFacet,
    attackRange: AttackRangeFacet,
    target: AttackTargetFacet,
    attackAbility: AttackAbilityFacet,
    turn: AttackTurnFacet,
    weaponMastery: AttackWeaponMasteryFacet,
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
    attackAbility: AttackRollAbility,
    turn: AttackTurn,
    weaponMastery: AttackWeaponMastery,
  }

  pure val unconstrainedFacets: AttackOutcomeFacets = {
    attackSource: AnyAttackSource,
    attackRange: AnyAttackRange,
    target: AnyAttackTarget,
    attackAbility: AnyAttackAbility,
    turn: AnyAttackTurn,
    weaponMastery: AnyWeaponMastery,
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

  pure def attackAbilityFacetHolds(
    facet: AttackAbilityFacet,
    ability: AttackRollAbility,
  ): bool = match facet {
    | AnyAttackAbility => true
    | OnlyAttackAbility(required) => NamedAbilityAttack(required) == ability
  }

  pure def attackTurnFacetHolds(
    facet: AttackTurnFacet,
    turn: AttackTurn,
  ): bool = match facet {
    | AnyAttackTurn => true
    | OnlyAttackTurn(required) => required == turn
  }

  pure def attackWeaponMasteryFacetHolds(
    facet: AttackWeaponMasteryFacet,
    weaponMastery: AttackWeaponMastery,
  ): bool = match facet {
    | AnyWeaponMastery => true
    | OnlyWeaponMastery(required) => required == weaponMastery
  }

  pure def attackOutcomeFacetsHold(
    facets: AttackOutcomeFacets,
    facts: AttackOutcomeFacts,
  ): bool = all {
    attackSourceFacetHolds(facets.attackSource, facts.attackSource),
    attackRangeFacetHolds(facets.attackRange, facts.attackRange),
    attackTargetFacetHolds(facets.target, facts.target),
    attackAbilityFacetHolds(facets.attackAbility, facts.attackAbility),
    attackTurnFacetHolds(facets.turn, facts.turn),
    attackWeaponMasteryFacetHolds(facets.weaponMastery, facts.weaponMastery),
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

  pure def attackAbilityFacetRequired(
    required: AttackAbilityFacet,
    named: AttackAbilityFacet,
  ): bool = match required {
    | AnyAttackAbility => true
    | OnlyAttackAbility(_) => required == named
  }

  pure def attackTurnFacetRequired(
    required: AttackTurnFacet,
    named: AttackTurnFacet,
  ): bool = match required {
    | AnyAttackTurn => true
    | OnlyAttackTurn(_) => required == named
  }

  pure def attackWeaponMasteryFacetRequired(
    required: AttackWeaponMasteryFacet,
    named: AttackWeaponMasteryFacet,
  ): bool = match required {
    | AnyWeaponMastery => true
    | OnlyWeaponMastery(_) => required == named
  }

  pure def attackOutcomeFacetsNameRequired(
    required: AttackOutcomeFacets,
    named: AttackOutcomeFacets,
  ): bool = all {
    attackSourceFacetRequired(required.attackSource, named.attackSource),
    attackRangeFacetRequired(required.attackRange, named.attackRange),
    attackTargetFacetRequired(required.target, named.target),
    attackAbilityFacetRequired(required.attackAbility, named.attackAbility),
    attackTurnFacetRequired(required.turn, named.turn),
    attackWeaponMasteryFacetRequired(required.weaponMastery, named.weaponMastery),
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

  // A feature that acts on attacks the facets can't describe, such as a spell
  // attack, needs a trigger with an alternative that names no facet.
  pure def attackOutcomeTriggerFiresForEveryAttack(
    trigger: AttackOutcomeTrigger,
    event: AttackOutcomeEvent,
  ): bool = all {
    trigger.on == event,
    trigger.anyOf.foldl(false, (found, facets) =>
      found or facets == unconstrainedFacets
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
