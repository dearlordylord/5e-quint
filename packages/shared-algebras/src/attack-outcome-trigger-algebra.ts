// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// RAW: features that fire during an attack say when in their own text, as an
// event and the attack it applies to. For example .references/srd-5.2.1/
// equipment.md "Cleave": "If you hit a creature with a melee attack roll using
// this weapon"; "Graze": "If your attack roll with this weapon misses a
// creature"; "Slow": "If you hit a creature with this weapon and deal damage to
// it"; .references/srd-5.2.1/feats.md "Savage Attacker": "when you hit a target
// with a weapon"; classes.md "Remarkable Athlete": "immediately after you
// score a Critical Hit"; "Tactical Master": "When you attack with a weapon
// whose mastery property you can use"; "Brutal Strike": "one Strength-based
// attack roll of your choice on your turn"; "Open Hand Technique":
// "Whenever you hit a creature with an attack granted by your Flurry of
// Blows". spells.md "Alter Self" Natural
// Weapons: "you use your spellcasting ability modifier for the attack and
// damage rolls". This algebra owns whether one attack matches such a trigger;
// each feature still owns what it does once it fires.
import { ABILITIES, type Ability } from "@dnd/shared/game-facts";
import {
  WEAPON_PROPERTIES,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type {
  WeaponCategory,
  WeaponPropertyDetail,
  WeaponUsage,
} from "@dnd/surface/surface/types";

/** The points in an attack that a feature's trigger can name. */
export const ATTACK_OUTCOME_EVENTS = [
  "attackMade",
  "attackHit",
  "criticalHit",
  "attackMissed",
  "attackDamageDealt",
] as const;
export type AttackOutcomeEvent = (typeof ATTACK_OUTCOME_EVENTS)[number];

/**
 * What the attack is made with: a weapon, an Unarmed Strike, the attack of the
 * Beast form its attacker assumed with Wild Shape (Primal Strike: "a Beast
 * form's attack in Wild Shape"), a character's own Unarmed Strike in such a
 * form (ASSUMPTIONS.md A198), another attack a stat block lists (a monster's
 * Bite) or a spell's attack (Fire Bolt's). Feature text names a weapon, an
 * Unarmed Strike or a Wild Shape form's attack, so a filter never names another
 * stat block attack or a spell attack, and a filter that names a source never
 * matches one.
 */
export const ATTACK_SOURCES = [
  "weapon",
  "unarmedStrike",
  "wildShapeFormAttack",
  "wildShapeFormUnarmedStrike",
  "statBlockAttack",
  "spellAttack",
] as const;
export type AttackSource = (typeof ATTACK_SOURCES)[number];

/**
 * The sources a filter can name that are not a weapon: an Unarmed Strike and a
 * Wild Shape form's attack. Neither has weapon facts.
 */
export const NON_WEAPON_FILTER_ATTACK_SOURCES = [
  "unarmedStrike",
  "wildShapeFormAttack",
] as const satisfies readonly AttackSource[];
export type NonWeaponFilterAttackSource =
  (typeof NON_WEAPON_FILTER_ATTACK_SOURCES)[number];

/**
 * The sources a filter can name that each attack answers to. A character's own
 * Unarmed Strike in a Wild Shape form is an Unarmed Strike (Stunning Strike)
 * and the attack of the Beast form, whose body strikes (Primal Strike).
 */
const FILTER_SOURCES_OF_ATTACK: Record<
  AttackSource,
  readonly ("weapon" | NonWeaponFilterAttackSource)[]
> = {
  weapon: ["weapon"],
  unarmedStrike: ["unarmedStrike"],
  wildShapeFormAttack: ["wildShapeFormAttack"],
  wildShapeFormUnarmedStrike: ["unarmedStrike", "wildShapeFormAttack"],
  statBlockAttack: [],
  spellAttack: [],
};

/**
 * Whether the attack roll is a melee or a ranged attack roll. Battle's
 * execution reads this vocabulary, so it doesn't import Surface's; the
 * authored-trigger parser maps every authored value onto it.
 */
export const ATTACK_RANGES = ["melee", "ranged"] as const;
export type AttackRange = (typeof ATTACK_RANGES)[number];

/** What the attack is made against. */
export const ATTACK_TARGET_KINDS = ["creature", "object"] as const;
export type AttackTargetKind = (typeof ATTACK_TARGET_KINDS)[number];

/**
 * The ability an attack roll uses: one of the six, or the attacker's
 * spellcasting ability, as Alter Self's Natural Weapons use, whichever ability
 * that is. Battle's attack options carry this type.
 */
export const ATTACK_ROLL_ABILITIES = [...ABILITIES, "spellcasting"] as const;
export type AttackRollAbility = (typeof ATTACK_ROLL_ABILITIES)[number];

/** Whether the attack is made on the attacker's own turn. */
export const ATTACK_TURNS = ["attackersTurn", "anotherTurn"] as const;
export type AttackTurn = (typeof ATTACK_TURNS)[number];

/**
 * Whether the attack is made with a weapon whose mastery property the attacker
 * can use.
 */
export const ATTACK_WEAPON_MASTERIES = ["usable", "none"] as const;
export type AttackWeaponMastery = (typeof ATTACK_WEAPON_MASTERIES)[number];

/**
 * What granted the attack: the Attack action, a Bonus Action attack (the Light
 * property's extra attack, Martial Arts' Bonus Unarmed Strike), Flurry of
 * Blows, an Opportunity Attack, a readied attack, a spell, a Reaction attack
 * against a creature that damaged the attacker, another attack with the same
 * weapon that an earlier attack lets its attacker make (Cleave, Horde
 * Breaker), or a companion's attack. Open Hand Technique names one: "an attack
 * granted by your Flurry of Blows".
 */
export const ATTACK_GRANTS = [
  "attackAction",
  "lightWeaponExtraAttack",
  "martialArtsBonusUnarmedStrike",
  "flurryOfBlows",
  "opportunityAttack",
  "readiedAttack",
  "spell",
  "retaliationAttack",
  "additionalWeaponAttack",
  "companionAttack",
] as const;
export type AttackGrant = (typeof ATTACK_GRANTS)[number];

/** The category of the weapon the attack is made with. */
export const ATTACK_WEAPON_CATEGORIES = ["simple", "martial"] as const;
export type AttackWeaponCategory = (typeof ATTACK_WEAPON_CATEGORIES)[number];

/**
 * Whether the weapon the attack is made with is a melee or a ranged weapon.
 * Unlike the attack's range, a thrown melee weapon is still a melee weapon.
 */
export const ATTACK_WEAPON_USAGES = ["melee", "ranged"] as const;
export type AttackWeaponUsage = (typeof ATTACK_WEAPON_USAGES)[number];

/**
 * A property of the weapon the attack is made with: the shared weapon property
 * vocabulary, so the two can't drift apart.
 */
export const ATTACK_WEAPON_PROPERTIES = WEAPON_PROPERTIES;
export type AttackWeaponProperty = (typeof ATTACK_WEAPON_PROPERTIES)[number];

/**
 * One alternative of a filter. Every facet it names must hold; a facet it
 * leaves out doesn't constrain the attack.
 */
export type AttackOutcomeFacets = {
  readonly attackRange?: AttackRange;
  readonly target?: AttackTargetKind;
  /**
   * The ability the attack roll uses, as in "a Strength-based attack roll".
   * Feature text names one of the six, never "your spellcasting ability", so
   * an attack that uses its spellcasting ability matches no named ability.
   */
  readonly attackAbility?: Ability;
  readonly turn?: AttackTurn;
  readonly grantedBy?: AttackGrant;
} & (
  | {
      readonly attackSource?: "weapon";
      readonly weaponMastery?: AttackWeaponMastery;
      readonly weaponCategory?: AttackWeaponCategory;
      readonly weaponUsage?: AttackWeaponUsage;
      readonly weaponProperties?: ReadonlyNonEmptyArray<AttackWeaponProperty>;
    }
  | {
      readonly attackSource: NonWeaponFilterAttackSource;
      readonly weaponMastery?: "none";
      readonly weaponCategory?: never;
      readonly weaponUsage?: never;
      readonly weaponProperties?: never;
    }
);

/** An attack matches the filter when it matches any one of its alternatives. */
export type AttackOutcomeFilter = {
  readonly anyOf: ReadonlyNonEmptyArray<AttackOutcomeFacets>;
};

/** When a feature fires: the event, and the attacks it fires for. */
export type AttackOutcomeTrigger = {
  readonly on: AttackOutcomeEvent;
  readonly filter: AttackOutcomeFilter;
};

/** The weapon an attack is made with, as a filter reads it. */
export type AttackWeaponFacts = {
  readonly category: AttackWeaponCategory;
  readonly usage: AttackWeaponUsage;
  readonly properties: readonly AttackWeaponProperty[];
};

/**
 * How each weapon property, as a weapon record spells it, reads in this
 * vocabulary.
 */
export const ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY = {
  ammunition: "ammunition",
  finesse: "finesse",
  heavy: "heavy",
  light: "light",
  loading: "loading",
  reach: "reach",
  thrown: "thrown",
  two_handed: "twoHanded",
  versatile: "versatile",
} as const satisfies Record<WeaponPropertyDetail["kind"], AttackWeaponProperty>;

/** A weapon, as a filter reads it. */
export function attackWeaponFacts(weapon: {
  readonly category: WeaponCategory;
  readonly usage: WeaponUsage;
  readonly properties?: readonly WeaponPropertyDetail[];
}): AttackWeaponFacts {
  return {
    category: weapon.category,
    usage: weapon.usage,
    properties: (weapon.properties ?? []).map(
      (property) => ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY[property.kind],
    ),
  };
}

/** The facets that read the weapon itself. */
export type AttackWeaponFacets = Pick<
  AttackOutcomeFacets,
  "weaponCategory" | "weaponUsage" | "weaponProperties"
>;

/**
 * What the attack is made with. Only an attack made with a weapon has weapon
 * facts, and only a weapon can have a mastery property the attacker can use.
 */
export type AttackMadeWith =
  | {
      readonly attackSource: "weapon";
      readonly weapon: AttackWeaponFacts;
      readonly weaponMastery: AttackWeaponMastery;
    }
  | { readonly attackSource: "unarmedStrike" }
  | { readonly attackSource: "wildShapeFormAttack" }
  | { readonly attackSource: "wildShapeFormUnarmedStrike" }
  | { readonly attackSource: "statBlockAttack" }
  | { readonly attackSource: "spellAttack" };

/**
 * Compiles only while every attack source has its own branch above, so a
 * source added to the list must say whether it carries weapon facts.
 */
const _attackMadeWithCoversEverySource: Exclude<
  AttackSource,
  AttackMadeWith["attackSource"]
> extends never
  ? true
  : never = true;
void _attackMadeWithCoversEverySource;

/** The facts of one attack that a filter reads. */
export type AttackOutcomeFacts = AttackMadeWith & {
  readonly attackRange: AttackRange;
  readonly target: AttackTargetKind;
  readonly attackAbility: AttackRollAbility;
  readonly turn: AttackTurn;
  readonly grantedBy: AttackGrant;
};

/** The weapon the attack is made with, if it is made with one. */
function attackWeapon(facts: AttackMadeWith): AttackWeaponFacts | undefined {
  return facts.attackSource === "weapon" ? facts.weapon : undefined;
}

/** Only a weapon has a mastery property to use. */
function attackWeaponMastery(facts: AttackMadeWith): AttackWeaponMastery {
  return facts.attackSource === "weapon" ? facts.weaponMastery : "none";
}

type AttackOutcomeFacet = keyof AttackOutcomeFacets;

/** Every facet a filter alternative can name. */
const ATTACK_OUTCOME_FACETS = [
  "attackSource",
  "attackRange",
  "target",
  "attackAbility",
  "turn",
  "weaponMastery",
  "weaponCategory",
  "weaponUsage",
  "weaponProperties",
  "grantedBy",
] as const satisfies readonly AttackOutcomeFacet[];

/**
 * Compiles only while the list above names every facet, so a facet added to
 * the facets type is compared too.
 */
type UnlistedAttackOutcomeFacet = Exclude<
  AttackOutcomeFacet,
  (typeof ATTACK_OUTCOME_FACETS)[number]
>;
const _attackOutcomeFacetsAreExhaustive: UnlistedAttackOutcomeFacet extends never
  ? true
  : never = true;
void _attackOutcomeFacetsAreExhaustive;

/** Whether a facet an alternative names holds for the attack. */
type AttackOutcomeFacetHolds = (
  facets: AttackOutcomeFacets,
  facts: AttackOutcomeFacts,
) => boolean;

/**
 * Whether the first alternative is at least as narrow as the second in one
 * facet: it names the facet whenever the second does, with the same value, or
 * for a property list with every property the second lists.
 */
type AttackOutcomeFacetNarrows = (
  named: AttackOutcomeFacets,
  required: AttackOutcomeFacets,
) => boolean;

/** Every facet that reads the weapon itself. */
const ATTACK_WEAPON_FACETS = [
  "weaponCategory",
  "weaponUsage",
  "weaponProperties",
] as const satisfies readonly (keyof AttackWeaponFacets)[];

/** Compiles only while the list above names every weapon facet. */
const _attackWeaponFacetsAreExhaustive: Exclude<
  keyof AttackWeaponFacets,
  (typeof ATTACK_WEAPON_FACETS)[number]
> extends never
  ? true
  : never = true;
void _attackWeaponFacetsAreExhaustive;

/** How each weapon facet reads the weapon, when the facet is named. */
const ATTACK_WEAPON_FACET_HOLDS: {
  readonly [Facet in keyof AttackWeaponFacets]-?: (
    facets: AttackWeaponFacets,
    weapon: AttackWeaponFacts,
  ) => boolean;
} = {
  weaponCategory: (facets, weapon) =>
    facets.weaponCategory === undefined ||
    facets.weaponCategory === weapon.category,
  weaponUsage: (facets, weapon) =>
    facets.weaponUsage === undefined || facets.weaponUsage === weapon.usage,
  weaponProperties: (facets, weapon) =>
    facets.weaponProperties === undefined ||
    facets.weaponProperties.every((property) =>
      weapon.properties.includes(property),
    ),
};

/** Each facet compares one value, or every listed property. */
const ATTACK_OUTCOME_FACET_MATCHERS: {
  readonly [Facet in AttackOutcomeFacet]: {
    readonly holds: AttackOutcomeFacetHolds;
    readonly narrows: AttackOutcomeFacetNarrows;
  };
} = {
  attackSource: {
    holds: ({ attackSource }, facts) =>
      attackSource === undefined ||
      FILTER_SOURCES_OF_ATTACK[facts.attackSource].includes(attackSource),
    narrows: valueFacetNarrows("attackSource"),
  },
  attackRange: valueFacetMatcher("attackRange", (facts) => facts.attackRange),
  target: valueFacetMatcher("target", (facts) => facts.target),
  attackAbility: valueFacetMatcher(
    "attackAbility",
    (facts) => facts.attackAbility,
  ),
  turn: valueFacetMatcher("turn", (facts) => facts.turn),
  weaponMastery: valueFacetMatcher("weaponMastery", attackWeaponMastery),
  grantedBy: valueFacetMatcher("grantedBy", (facts) => facts.grantedBy),
  weaponCategory: weaponFacetMatcher("weaponCategory"),
  weaponUsage: weaponFacetMatcher("weaponUsage"),
  weaponProperties: {
    holds: weaponFacetHolds("weaponProperties"),
    narrows: (named, required) =>
      required.weaponProperties === undefined ||
      (named.weaponProperties !== undefined &&
        required.weaponProperties.every((property) =>
          named.weaponProperties?.includes(property),
        )),
  },
};

/** A facet that names one value, compared with the attack's value. */
function valueFacetMatcher<
  Facet extends Exclude<AttackOutcomeFacet, keyof AttackWeaponFacets>,
>(
  facet: Facet,
  attackValue: (facts: AttackOutcomeFacts) => string,
): {
  readonly holds: AttackOutcomeFacetHolds;
  readonly narrows: AttackOutcomeFacetNarrows;
} {
  return {
    holds: (facets, facts) =>
      facets[facet] === undefined || facets[facet] === attackValue(facts),
    narrows: valueFacetNarrows(facet),
  };
}

/** A weapon facet that names one value, compared with the weapon's value. */
function weaponFacetMatcher(facet: "weaponCategory" | "weaponUsage"): {
  readonly holds: AttackOutcomeFacetHolds;
  readonly narrows: AttackOutcomeFacetNarrows;
} {
  return { holds: weaponFacetHolds(facet), narrows: valueFacetNarrows(facet) };
}

/** An alternative naming one value is narrower only with the same value. */
function valueFacetNarrows(
  facet: Exclude<AttackOutcomeFacet, "weaponProperties">,
): AttackOutcomeFacetNarrows {
  return (named, required) =>
    required[facet] === undefined || named[facet] === required[facet];
}

/** A weapon facet holds only for an attack made with a weapon. */
function weaponFacetHolds(
  facet: keyof AttackWeaponFacets,
): AttackOutcomeFacetHolds {
  return (facets, facts) => {
    const weapon = attackWeapon(facts);
    return (
      facets[facet] === undefined ||
      (weapon !== undefined && ATTACK_WEAPON_FACET_HOLDS[facet](facets, weapon))
    );
  };
}

/**
 * Whether every weapon facet the alternative names holds for this weapon.
 * Martial Arts reads its Monk weapons this way, with the same alternatives
 * Stunning Strike's trigger names.
 */
export function attackWeaponFacetsHold(
  facets: AttackWeaponFacets,
  weapon: AttackWeaponFacts,
): boolean {
  return ATTACK_WEAPON_FACETS.every((facet) =>
    ATTACK_WEAPON_FACET_HOLDS[facet](facets, weapon),
  );
}

/** Whether every facet the alternative names holds for the attack. */
export function attackOutcomeFacetsHold(
  facets: AttackOutcomeFacets,
  facts: AttackOutcomeFacts,
): boolean {
  return ATTACK_OUTCOME_FACETS.every((facet) =>
    ATTACK_OUTCOME_FACET_MATCHERS[facet].holds(facets, facts),
  );
}

/** Whether the first alternative is at least as narrow as the second. */
function attackOutcomeFacetsNarrow(
  named: AttackOutcomeFacets,
  required: AttackOutcomeFacets,
): boolean {
  return ATTACK_OUTCOME_FACETS.every((facet) =>
    ATTACK_OUTCOME_FACET_MATCHERS[facet].narrows(named, required),
  );
}

/** Whether the attack matches any alternative of the filter. */
export function attackOutcomeFilterMatches(
  filter: AttackOutcomeFilter,
  facts: AttackOutcomeFacts,
): boolean {
  return filter.anyOf.some((facets) => attackOutcomeFacetsHold(facets, facts));
}

/** Whether the trigger fires at this event of this attack. */
export function attackOutcomeTriggerFires(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  facts: AttackOutcomeFacts,
): boolean {
  return (
    trigger.on === event && attackOutcomeFilterMatches(trigger.filter, facts)
  );
}

/**
 * Whether the trigger fires only at the given event, and only for attacks with
 * every facet the requirement names: each alternative of its filter names each
 * of those facets with the same value. A feature whose effect needs one of
 * those facts, such as a creature to act on, admits only such a trigger.
 */
export function attackOutcomeTriggerFiresOnlyFor(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  required: AttackOutcomeFacets,
): boolean {
  return attackOutcomeTriggerFiresOnlyForAnyOf(trigger, event, [required]);
}

/**
 * Whether the trigger fires only at the given event, and only for attacks one
 * of the required alternatives describes: each alternative of its filter is at
 * least as narrow as one of them. A feature whose own text names several kinds
 * of attack, such as "a Monk weapon or an Unarmed Strike", admits only such a
 * trigger.
 */
export function attackOutcomeTriggerFiresOnlyForAnyOf(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  requiredAnyOf: ReadonlyNonEmptyArray<AttackOutcomeFacets>,
): boolean {
  return (
    trigger.on === event &&
    trigger.filter.anyOf.every((facets) =>
      requiredAnyOf.some((required) =>
        attackOutcomeFacetsNarrow(facets, required),
      ),
    )
  );
}

/**
 * Whether the trigger fires at the given event for every attack: some
 * alternative of its filter names no facet. A feature that acts on attacks a
 * filter can't describe, such as a spell attack, admits only such a trigger.
 */
export function attackOutcomeTriggerFiresForEveryAttack(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
): boolean {
  return (
    trigger.on === event &&
    trigger.filter.anyOf.some((facets) =>
      ATTACK_OUTCOME_FACETS.every((facet) => facets[facet] === undefined),
    )
  );
}
