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
// attack roll of your choice on your turn". spells.md "Alter Self" Natural
// Weapons: "you use your spellcasting ability modifier for the attack and
// damage rolls". This algebra owns whether one attack matches such a trigger;
// each feature still owns what it does once it fires.
import { ABILITIES, type Ability } from "@dnd/shared/game-facts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

/** The points in an attack that a feature's trigger can name. */
export const ATTACK_OUTCOME_EVENTS = [
  "attackMade",
  "attackHit",
  "criticalHit",
  "attackMissed",
  "attackDamageDealt",
] as const;
export type AttackOutcomeEvent = (typeof ATTACK_OUTCOME_EVENTS)[number];

/** What the attack is made with. */
export const ATTACK_SOURCES = ["weapon", "unarmedStrike"] as const;
export type AttackSource = (typeof ATTACK_SOURCES)[number];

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
 * One alternative of a filter. Every facet it names must hold; a facet it
 * leaves out doesn't constrain the attack.
 */
export type AttackOutcomeFacets = {
  readonly attackSource?: AttackSource;
  readonly attackRange?: AttackRange;
  readonly target?: AttackTargetKind;
  /**
   * The ability the attack roll uses, as in "a Strength-based attack roll".
   * Feature text names one of the six, never "your spellcasting ability", so
   * an attack that uses its spellcasting ability matches no named ability.
   */
  readonly attackAbility?: Ability;
  readonly turn?: AttackTurn;
  readonly weaponMastery?: AttackWeaponMastery;
};

/** An attack matches the filter when it matches any one of its alternatives. */
export type AttackOutcomeFilter = {
  readonly anyOf: ReadonlyNonEmptyArray<AttackOutcomeFacets>;
};

/** When a feature fires: the event, and the attacks it fires for. */
export type AttackOutcomeTrigger = {
  readonly on: AttackOutcomeEvent;
  readonly filter: AttackOutcomeFilter;
};

/** The facts of one attack that a filter reads. */
export type AttackOutcomeFacts = {
  readonly attackSource: AttackSource;
  readonly attackRange: AttackRange;
  readonly target: AttackTargetKind;
  readonly attackAbility: AttackRollAbility;
  readonly turn: AttackTurn;
  readonly weaponMastery: AttackWeaponMastery;
};

type AttackOutcomeFacet = keyof AttackOutcomeFacets;

/** Every facet a filter alternative can name. */
const ATTACK_OUTCOME_FACETS = [
  "attackSource",
  "attackRange",
  "target",
  "attackAbility",
  "turn",
  "weaponMastery",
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

/** Whether every facet the alternative names holds for the attack. */
export function attackOutcomeFacetsHold(
  facets: AttackOutcomeFacets,
  facts: AttackOutcomeFacts,
): boolean {
  return facetsAgreeWhereNamed(facets, facts);
}

/** Whether each facet the first names has the same value in the second. */
function facetsAgreeWhereNamed(
  named: AttackOutcomeFacets,
  values: Partial<AttackOutcomeFacts>,
): boolean {
  return ATTACK_OUTCOME_FACETS.every(
    (facet) => named[facet] === undefined || named[facet] === values[facet],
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
  return (
    trigger.on === event &&
    trigger.filter.anyOf.every((facets) =>
      facetsAgreeWhereNamed(required, facets),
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
