import { type Ability } from "@dnd/shared/game-facts";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  WeaponCategory,
  WeaponPropertyDetail,
  WeaponUsage,
} from "@dnd/surface/surface/types";
/** The points in an attack that a feature's trigger can name. */
export declare const ATTACK_OUTCOME_EVENTS: readonly [
  "attackMade",
  "attackHit",
  "criticalHit",
  "attackMissed",
  "attackDamageDealt",
];
export type AttackOutcomeEvent = (typeof ATTACK_OUTCOME_EVENTS)[number];
/**
 * What the attack is made with: a weapon, an Unarmed Strike, the attack of the
 * Beast form its attacker assumed with Wild Shape (Primal Strike: "a Beast
 * form's attack in Wild Shape"), another attack a stat block lists (a
 * monster's Bite) or a spell's attack (Fire Bolt's). Feature text names a
 * weapon, an Unarmed Strike or a Wild Shape form's attack, so a filter never
 * names another stat block attack or a spell attack, and a filter that names a
 * source never matches one.
 */
export declare const ATTACK_SOURCES: readonly [
  "weapon",
  "unarmedStrike",
  "wildShapeFormAttack",
  "statBlockAttack",
  "spellAttack",
];
export type AttackSource = (typeof ATTACK_SOURCES)[number];
/**
 * The sources a filter can name that are not a weapon: an Unarmed Strike and a
 * Wild Shape form's attack. Neither has weapon facts.
 */
export declare const NON_WEAPON_FILTER_ATTACK_SOURCES: readonly [
  "unarmedStrike",
  "wildShapeFormAttack",
];
export type NonWeaponFilterAttackSource =
  (typeof NON_WEAPON_FILTER_ATTACK_SOURCES)[number];
/**
 * Whether the attack roll is a melee or a ranged attack roll. Battle's
 * execution reads this vocabulary, so it doesn't import Surface's; the
 * authored-trigger parser maps every authored value onto it.
 */
export declare const ATTACK_RANGES: readonly ["melee", "ranged"];
export type AttackRange = (typeof ATTACK_RANGES)[number];
/** What the attack is made against. */
export declare const ATTACK_TARGET_KINDS: readonly ["creature", "object"];
export type AttackTargetKind = (typeof ATTACK_TARGET_KINDS)[number];
/**
 * The ability an attack roll uses: one of the six, or the attacker's
 * spellcasting ability, as Alter Self's Natural Weapons use, whichever ability
 * that is. Battle's attack options carry this type.
 */
export declare const ATTACK_ROLL_ABILITIES: readonly [
  "str",
  "dex",
  "con",
  "int",
  "wis",
  "cha",
  "spellcasting",
];
export type AttackRollAbility = (typeof ATTACK_ROLL_ABILITIES)[number];
/** Whether the attack is made on the attacker's own turn. */
export declare const ATTACK_TURNS: readonly ["attackersTurn", "anotherTurn"];
export type AttackTurn = (typeof ATTACK_TURNS)[number];
/**
 * Whether the attack is made with a weapon whose mastery property the attacker
 * can use.
 */
export declare const ATTACK_WEAPON_MASTERIES: readonly ["usable", "none"];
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
export declare const ATTACK_GRANTS: readonly [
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
];
export type AttackGrant = (typeof ATTACK_GRANTS)[number];
/** The category of the weapon the attack is made with. */
export declare const ATTACK_WEAPON_CATEGORIES: readonly ["simple", "martial"];
export type AttackWeaponCategory = (typeof ATTACK_WEAPON_CATEGORIES)[number];
/**
 * Whether the weapon the attack is made with is a melee or a ranged weapon.
 * Unlike the attack's range, a thrown melee weapon is still a melee weapon.
 */
export declare const ATTACK_WEAPON_USAGES: readonly ["melee", "ranged"];
export type AttackWeaponUsage = (typeof ATTACK_WEAPON_USAGES)[number];
/**
 * A property of the weapon the attack is made with: the shared weapon property
 * vocabulary, so the two can't drift apart.
 */
export declare const ATTACK_WEAPON_PROPERTIES: readonly [
  "ammunition",
  "finesse",
  "heavy",
  "light",
  "loading",
  "reach",
  "thrown",
  "twoHanded",
  "versatile",
];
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
export declare const ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY: {
  readonly ammunition: "ammunition";
  readonly finesse: "finesse";
  readonly heavy: "heavy";
  readonly light: "light";
  readonly loading: "loading";
  readonly reach: "reach";
  readonly thrown: "thrown";
  readonly two_handed: "twoHanded";
  readonly versatile: "versatile";
};
/** A weapon, as a filter reads it. */
export declare function attackWeaponFacts(weapon: {
  readonly category: WeaponCategory;
  readonly usage: WeaponUsage;
  readonly properties?: readonly WeaponPropertyDetail[];
}): AttackWeaponFacts;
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
  | {
      readonly attackSource: "unarmedStrike";
    }
  | {
      readonly attackSource: "wildShapeFormAttack";
    }
  | {
      readonly attackSource: "statBlockAttack";
    }
  | {
      readonly attackSource: "spellAttack";
    };
/** The facts of one attack that a filter reads. */
export type AttackOutcomeFacts = AttackMadeWith & {
  readonly attackRange: AttackRange;
  readonly target: AttackTargetKind;
  readonly attackAbility: AttackRollAbility;
  readonly turn: AttackTurn;
  readonly grantedBy: AttackGrant;
};
/**
 * Whether every weapon facet the alternative names holds for this weapon.
 * Martial Arts reads its Monk weapons this way, with the same alternatives
 * Stunning Strike's trigger names.
 */
export declare function attackWeaponFacetsHold(
  facets: AttackWeaponFacets,
  weapon: AttackWeaponFacts,
): boolean;
/** Whether every facet the alternative names holds for the attack. */
export declare function attackOutcomeFacetsHold(
  facets: AttackOutcomeFacets,
  facts: AttackOutcomeFacts,
): boolean;
/** Whether the attack matches any alternative of the filter. */
export declare function attackOutcomeFilterMatches(
  filter: AttackOutcomeFilter,
  facts: AttackOutcomeFacts,
): boolean;
/** Whether the trigger fires at this event of this attack. */
export declare function attackOutcomeTriggerFires(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  facts: AttackOutcomeFacts,
): boolean;
/**
 * Whether the trigger fires only at the given event, and only for attacks with
 * every facet the requirement names: each alternative of its filter names each
 * of those facets with the same value. A feature whose effect needs one of
 * those facts, such as a creature to act on, admits only such a trigger.
 */
export declare function attackOutcomeTriggerFiresOnlyFor(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  required: AttackOutcomeFacets,
): boolean;
/**
 * Whether the trigger fires only at the given event, and only for attacks one
 * of the required alternatives describes: each alternative of its filter is at
 * least as narrow as one of them. A feature whose own text names several kinds
 * of attack, such as "a Monk weapon or an Unarmed Strike", admits only such a
 * trigger.
 */
export declare function attackOutcomeTriggerFiresOnlyForAnyOf(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  requiredAnyOf: ReadonlyNonEmptyArray<AttackOutcomeFacets>,
): boolean;
/**
 * Whether the trigger fires at the given event for every attack: some
 * alternative of its filter names no facet. A feature that acts on attacks a
 * filter can't describe, such as a spell attack, admits only such a trigger.
 */
export declare function attackOutcomeTriggerFiresForEveryAttack(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
): boolean;
