// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import type {
  AttackOutcomeEvent,
  AttackOutcomeFacets,
  AttackOutcomeTrigger,
  AttackSource,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  AttackOutcomeFacets as AuthoredAttackOutcomeFacets,
  AttackOutcomeTrigger as AuthoredAttackOutcomeTrigger,
} from "@dnd/surface/surface/types";

const ATTACK_OUTCOME_EVENT_BY_AUTHORED_EVENT = {
  attack_hit: "attackHit",
  attack_missed: "attackMissed",
  attack_damage_dealt: "attackDamageDealt",
} as const satisfies Record<
  AuthoredAttackOutcomeTrigger["on"],
  AttackOutcomeEvent
>;

const ATTACK_SOURCE_BY_AUTHORED_SOURCE = {
  weapon: "weapon",
  unarmed_strike: "unarmedStrike",
} as const satisfies Record<
  NonNullable<AuthoredAttackOutcomeFacets["attackSource"]>,
  AttackSource
>;

/** Parses a record's attack outcome trigger into the runtime's vocabulary. */
export function attackOutcomeTriggerForAuthoredTrigger(
  trigger: AuthoredAttackOutcomeTrigger,
): AttackOutcomeTrigger {
  const [first, ...rest] = trigger.filter.anyOf;
  return {
    on: ATTACK_OUTCOME_EVENT_BY_AUTHORED_EVENT[trigger.on],
    filter: {
      anyOf: [
        attackOutcomeFacetsForAuthoredFacets(first),
        ...rest.map(attackOutcomeFacetsForAuthoredFacets),
      ],
    },
  };
}

function attackOutcomeFacetsForAuthoredFacets(
  facets: AuthoredAttackOutcomeFacets,
): AttackOutcomeFacets {
  return {
    ...(facets.attackSource === undefined
      ? {}
      : {
          attackSource: ATTACK_SOURCE_BY_AUTHORED_SOURCE[facets.attackSource],
        }),
    ...(facets.attackRange === undefined
      ? {}
      : { attackRange: facets.attackRange }),
    ...(facets.target === undefined ? {} : { target: facets.target }),
  };
}

/**
 * Whether the trigger fires only at the given event, and only for attacks that
 * have every given facet: each alternative of its filter must name each facet
 * with that value. A feature whose effect needs one of those facts, such as a
 * creature to act on or a weapon's damage dice, admits only such a trigger.
 */
export function attackOutcomeTriggerFiresOnlyFor(
  trigger: AttackOutcomeTrigger,
  event: AttackOutcomeEvent,
  required: AttackOutcomeFacets,
): boolean {
  return (
    trigger.on === event &&
    trigger.filter.anyOf.every(
      (facets) =>
        (required.attackSource === undefined ||
          facets.attackSource === required.attackSource) &&
        (required.attackRange === undefined ||
          facets.attackRange === required.attackRange) &&
        (required.target === undefined || facets.target === required.target),
    )
  );
}
