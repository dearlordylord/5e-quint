// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import type {
  AttackOutcomeEvent,
  AttackOutcomeFacets,
  AttackOutcomeTrigger,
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

/**
 * How each authored facet reads in the runtime's vocabulary. Every authored
 * facet has an entry, so a facet Surface adds can't be dropped silently and
 * widen the attacks a trigger fires for.
 */
const ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET = {
  attackSource: {
    weapon: "weapon",
    unarmed_strike: "unarmedStrike",
  },
  attackRange: { melee: "melee", ranged: "ranged" },
  target: { creature: "creature", object: "object" },
} as const satisfies {
  readonly [Facet in keyof Required<AuthoredAttackOutcomeFacets>]: Record<
    NonNullable<AuthoredAttackOutcomeFacets[Facet]>,
    NonNullable<AttackOutcomeFacets[Facet]>
  >;
};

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
  const byFacet = ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET;
  return {
    ...(facets.attackSource === undefined
      ? {}
      : { attackSource: byFacet.attackSource[facets.attackSource] }),
    ...(facets.attackRange === undefined
      ? {}
      : { attackRange: byFacet.attackRange[facets.attackRange] }),
    ...(facets.target === undefined
      ? {}
      : { target: byFacet.target[facets.target] }),
  };
}
