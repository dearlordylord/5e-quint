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
// - .references/srd-5.2.1/classes.md "Stunning Strike": "when you hit a
//   creature with a Monk weapon or an Unarmed Strike"; "Martial Arts": Monk
//   weapons are "Simple Melee weapons" and "Martial Melee weapons that have the
//   Light property".
// - .references/srd-5.2.1/classes.md "Open Hand Technique": "Whenever you hit
//   a creature with an attack granted by your Flurry of Blows". An attack is
//   granted by the Attack action, a Bonus Action attack (the Light property's
//   extra attack, Martial Arts' Bonus Unarmed Strike), Flurry of Blows, an
//   Opportunity Attack, a readied attack, a spell or a companion's attack.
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

  // The sources a filter can name: feature text names a weapon, an Unarmed
  // Strike or the attack of a Beast form assumed with Wild Shape (Primal
  // Strike: "a Beast form's attack in Wild Shape"). Another stat block's own
  // attack (a monster's Bite) and a spell's attack (Fire Bolt's) are none of
  // these, so no source facet matches them.
  type AttackSource =
    | WeaponAttack
    | UnarmedStrikeAttack
    | WildShapeFormAttack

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

  // The act that granted the attack. Open Hand Technique names one: "an attack
  // granted by your Flurry of Blows". Cleave and Horde Breaker each grant
  // another attack with the same weapon.
  type AttackGrant =
    | AttackActionGrant
    | LightWeaponExtraAttackGrant
    | MartialArtsBonusUnarmedStrikeGrant
    | FlurryOfBlowsGrant
    | OpportunityAttackGrant
    | ReadiedAttackGrant
    | SpellGrant
    | RetaliationAttackGrant
    | AdditionalWeaponAttackGrant
    | CompanionAttackGrant

  type AttackWeaponMastery =
    | UsableWeaponMastery
    | NoWeaponMastery

  type AttackWeaponCategory =
    | SimpleWeapon
    | MartialWeapon

  // A thrown melee weapon is still a melee weapon, unlike the attack's range.
  type AttackWeaponUsage =
    | MeleeWeapon
    | RangedWeapon

  type AttackWeaponProperty =
    | AmmunitionProperty
    | FinesseProperty
    | HeavyProperty
    | LightProperty
    | LoadingProperty
    | ReachProperty
    | ThrownProperty
    | TwoHandedProperty
    | VersatileProperty

  type AttackWeaponFacts = {
    category: AttackWeaponCategory,
    usage: AttackWeaponUsage,
    properties: Set[AttackWeaponProperty],
  }

  // An attack made with a weapon: the weapon, and whether the attacker can use
  // its mastery property.
  type AttackWithWeapon = {
    weapon: AttackWeaponFacts,
    mastery: AttackWeaponMastery,
  }

  // What the attack is made with. Only an attack made with a weapon has weapon
  // facts, and only a weapon can have a mastery property the attacker can use.
  type AttackMadeWith =
    | MadeWithWeapon(AttackWithWeapon)
    | MadeWithUnarmedStrike
    | MadeWithWildShapeFormAttack
    // A character's own Unarmed Strike, made with the Beast form's body: both an
    // Unarmed Strike and a Beast form's attack (ASSUMPTIONS.md A198).
    | MadeWithWildShapeFormUnarmedStrike
    | MadeWithStatBlockAttack
    | MadeWithSpellAttack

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

  type AttackWeaponCategoryFacet =
    | AnyWeaponCategory
    | OnlyWeaponCategory(AttackWeaponCategory)

  type AttackWeaponUsageFacet =
    | AnyWeaponUsage
    | OnlyWeaponUsage(AttackWeaponUsage)

  // The weapon has every property listed; the runtime lists at least one.
  type AttackWeaponPropertiesFacet =
    | AnyWeaponProperties
    | AllWeaponProperties(Set[AttackWeaponProperty])

  type AttackGrantedByFacet =
    | AnyAttackGrant
    | OnlyGrantedBy(AttackGrant)

  type AttackOutcomeFacets = {
    attackSource: AttackSourceFacet,
    attackRange: AttackRangeFacet,
    target: AttackTargetFacet,
    attackAbility: AttackAbilityFacet,
    turn: AttackTurnFacet,
    weaponMastery: AttackWeaponMasteryFacet,
    weaponCategory: AttackWeaponCategoryFacet,
    weaponUsage: AttackWeaponUsageFacet,
    weaponProperties: AttackWeaponPropertiesFacet,
    grantedBy: AttackGrantedByFacet,
  }

  // The filter's alternatives are a non-empty list in the runtime; an empty
  // list here matches nothing, which no admitted record can carry.
  type AttackOutcomeTrigger = {
    on: AttackOutcomeEvent,
    anyOf: List[AttackOutcomeFacets],
  }

  type AttackOutcomeFacts = {
    madeWith: AttackMadeWith,
    attackRange: AttackRange,
    target: AttackTargetKind,
    attackAbility: AttackRollAbility,
    turn: AttackTurn,
    grantedBy: AttackGrant,
  }

  // Only a weapon has a mastery property to use.
  pure def weaponMasteryOf(madeWith: AttackMadeWith): AttackWeaponMastery = match madeWith {
    | MadeWithWeapon(attack) => attack.mastery
    | MadeWithUnarmedStrike => NoWeaponMastery
    | MadeWithWildShapeFormAttack => NoWeaponMastery
    | MadeWithWildShapeFormUnarmedStrike => NoWeaponMastery
    | MadeWithStatBlockAttack => NoWeaponMastery
    | MadeWithSpellAttack => NoWeaponMastery
  }

  pure val unconstrainedFacets: AttackOutcomeFacets = {
    attackSource: AnyAttackSource,
    attackRange: AnyAttackRange,
    target: AnyAttackTarget,
    attackAbility: AnyAttackAbility,
    turn: AnyAttackTurn,
    weaponMastery: AnyWeaponMastery,
    weaponCategory: AnyWeaponCategory,
    weaponUsage: AnyWeaponUsage,
    weaponProperties: AnyWeaponProperties,
    grantedBy: AnyAttackGrant,
  }

  pure def attackSourceFacetHolds(
    facet: AttackSourceFacet,
    madeWith: AttackMadeWith,
  ): bool = match facet {
    | AnyAttackSource => true
    | OnlyAttackSource(required) => match madeWith {
      | MadeWithWeapon(_) => required == WeaponAttack
      | MadeWithUnarmedStrike => required == UnarmedStrikeAttack
      | MadeWithWildShapeFormAttack => required == WildShapeFormAttack
      | MadeWithWildShapeFormUnarmedStrike =>
        required == UnarmedStrikeAttack or required == WildShapeFormAttack
      | MadeWithStatBlockAttack => false
      | MadeWithSpellAttack => false
    }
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

  pure def attackGrantedByFacetHolds(
    facet: AttackGrantedByFacet,
    grantedBy: AttackGrant,
  ): bool = match facet {
    | AnyAttackGrant => true
    | OnlyGrantedBy(required) => required == grantedBy
  }

  pure def attackWeaponMasteryFacetHolds(
    facet: AttackWeaponMasteryFacet,
    weaponMastery: AttackWeaponMastery,
  ): bool = match facet {
    | AnyWeaponMastery => true
    | OnlyWeaponMastery(required) => required == weaponMastery
  }

  pure def attackWeaponCategoryFacetHolds(
    facet: AttackWeaponCategoryFacet,
    madeWith: AttackMadeWith,
  ): bool = match facet {
    | AnyWeaponCategory => true
    | OnlyWeaponCategory(required) => match madeWith {
      | MadeWithUnarmedStrike => false
      | MadeWithWildShapeFormAttack => false
      | MadeWithWildShapeFormUnarmedStrike => false
      | MadeWithStatBlockAttack => false
      | MadeWithSpellAttack => false
      | MadeWithWeapon(attack) => attack.weapon.category == required
    }
  }

  pure def attackWeaponUsageFacetHolds(
    facet: AttackWeaponUsageFacet,
    madeWith: AttackMadeWith,
  ): bool = match facet {
    | AnyWeaponUsage => true
    | OnlyWeaponUsage(required) => match madeWith {
      | MadeWithUnarmedStrike => false
      | MadeWithWildShapeFormAttack => false
      | MadeWithWildShapeFormUnarmedStrike => false
      | MadeWithStatBlockAttack => false
      | MadeWithSpellAttack => false
      | MadeWithWeapon(attack) => attack.weapon.usage == required
    }
  }

  pure def attackWeaponPropertiesFacetHolds(
    facet: AttackWeaponPropertiesFacet,
    madeWith: AttackMadeWith,
  ): bool = match facet {
    | AnyWeaponProperties => true
    | AllWeaponProperties(required) => match madeWith {
      | MadeWithUnarmedStrike => false
      | MadeWithWildShapeFormAttack => false
      | MadeWithWildShapeFormUnarmedStrike => false
      | MadeWithStatBlockAttack => false
      | MadeWithSpellAttack => false
      | MadeWithWeapon(attack) => required.subseteq(attack.weapon.properties)
    }
  }

  pure def attackOutcomeFacetsHold(
    facets: AttackOutcomeFacets,
    facts: AttackOutcomeFacts,
  ): bool = all {
    attackSourceFacetHolds(facets.attackSource, facts.madeWith),
    attackRangeFacetHolds(facets.attackRange, facts.attackRange),
    attackTargetFacetHolds(facets.target, facts.target),
    attackAbilityFacetHolds(facets.attackAbility, facts.attackAbility),
    attackTurnFacetHolds(facets.turn, facts.turn),
    attackWeaponMasteryFacetHolds(facets.weaponMastery, weaponMasteryOf(facts.madeWith)),
    attackWeaponCategoryFacetHolds(facets.weaponCategory, facts.madeWith),
    attackWeaponUsageFacetHolds(facets.weaponUsage, facts.madeWith),
    attackWeaponPropertiesFacetHolds(facets.weaponProperties, facts.madeWith),
    attackGrantedByFacetHolds(facets.grantedBy, facts.grantedBy),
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

  pure def attackWeaponCategoryFacetRequired(
    required: AttackWeaponCategoryFacet,
    named: AttackWeaponCategoryFacet,
  ): bool = match required {
    | AnyWeaponCategory => true
    | OnlyWeaponCategory(_) => required == named
  }

  pure def attackWeaponUsageFacetRequired(
    required: AttackWeaponUsageFacet,
    named: AttackWeaponUsageFacet,
  ): bool = match required {
    | AnyWeaponUsage => true
    | OnlyWeaponUsage(_) => required == named
  }

  pure def attackGrantedByFacetRequired(
    required: AttackGrantedByFacet,
    named: AttackGrantedByFacet,
  ): bool = match required {
    | AnyAttackGrant => true
    | OnlyGrantedBy(_) => required == named
  }

  // A property list is at least as narrow when it lists every required
  // property.
  pure def attackWeaponPropertiesFacetRequired(
    required: AttackWeaponPropertiesFacet,
    named: AttackWeaponPropertiesFacet,
  ): bool = match required {
    | AnyWeaponProperties => true
    | AllWeaponProperties(requiredProperties) => match named {
      | AnyWeaponProperties => false
      | AllWeaponProperties(namedProperties) =>
        requiredProperties.subseteq(namedProperties)
    }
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
    attackWeaponCategoryFacetRequired(required.weaponCategory, named.weaponCategory),
    attackWeaponUsageFacetRequired(required.weaponUsage, named.weaponUsage),
    attackWeaponPropertiesFacetRequired(required.weaponProperties, named.weaponProperties),
    attackGrantedByFacetRequired(required.grantedBy, named.grantedBy),
  }

  pure def attackOutcomeTriggerFiresOnlyFor(
    trigger: AttackOutcomeTrigger,
    event: AttackOutcomeEvent,
    required: AttackOutcomeFacets,
  ): bool = attackOutcomeTriggerFiresOnlyForAnyOf(trigger, event, [required])

  // A feature whose text names several kinds of attack, such as "a Monk weapon
  // or an Unarmed Strike", needs every alternative to be at least as narrow as
  // one of them.
  pure def attackOutcomeTriggerFiresOnlyForAnyOf(
    trigger: AttackOutcomeTrigger,
    event: AttackOutcomeEvent,
    requiredAnyOf: List[AttackOutcomeFacets],
  ): bool = all {
    trigger.on == event,
    trigger.anyOf.foldl(true, (every, facets) =>
      every and requiredAnyOf.foldl(false, (found, required) =>
        found or attackOutcomeFacetsNameRequired(required, facets)
      )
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
