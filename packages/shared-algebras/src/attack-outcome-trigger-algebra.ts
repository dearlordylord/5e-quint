// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
// RAW: features that fire during an attack say when in their own text, as an
// event and the attack it applies to. For example .references/srd-5.2.1/
// equipment.md "Cleave": "If you hit a creature with a melee attack roll using
// this weapon"; "Graze": "If your attack roll with this weapon misses a
// creature"; "Slow": "If you hit a creature with this weapon and deal damage to
// it"; .references/srd-5.2.1/feats.md "Savage Attacker": "when you hit a target
// with a weapon". This algebra owns whether one attack matches such a trigger;
// each feature still owns what it does once it fires.
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";

/** The points in an attack that a feature's trigger can name. */
export const ATTACK_OUTCOME_EVENTS = [
  "attackHit",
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
 * One alternative of a filter. Every facet it names must hold; a facet it
 * leaves out doesn't constrain the attack.
 */
export type AttackOutcomeFacets = {
  readonly attackSource?: AttackSource;
  readonly attackRange?: AttackRange;
  readonly target?: AttackTargetKind;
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
};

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
  values: AttackOutcomeFacets,
): boolean {
  return (
    (named.attackSource === undefined ||
      named.attackSource === values.attackSource) &&
    (named.attackRange === undefined ||
      named.attackRange === values.attackRange) &&
    (named.target === undefined || named.target === values.target)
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
