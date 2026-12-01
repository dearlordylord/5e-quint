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

/** How each authored facet value reads in the runtime's vocabulary. */
const ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET = {
  attackSource: {
    weapon: "weapon",
    unarmed_strike: "unarmedStrike",
  },
  attackRange: { melee: "melee", ranged: "ranged" },
  target: { creature: "creature", object: "object" },
} as const satisfies {
  readonly [Facet in AuthoredAttackOutcomeFacet]: Record<
    NonNullable<AuthoredAttackOutcomeFacets[Facet]>,
    NonNullable<AttackOutcomeFacets[Facet]>
  >;
};

type AuthoredAttackOutcomeFacet = keyof Required<AuthoredAttackOutcomeFacets>;

/**
 * How each authored facet parses. Every authored facet has an entry and the
 * parsed alternative is built from every entry, so a facet Surface adds can't
 * be dropped silently and widen the attacks a trigger fires for.
 */
const ATTACK_OUTCOME_FACET_PARSERS: {
  readonly [Facet in AuthoredAttackOutcomeFacet]: (
    facets: AuthoredAttackOutcomeFacets,
  ) => Pick<AttackOutcomeFacets, Facet>;
} = {
  attackSource: ({ attackSource }) =>
    attackSource === undefined
      ? {}
      : {
          attackSource:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.attackSource[attackSource],
        },
  attackRange: ({ attackRange }) =>
    attackRange === undefined
      ? {}
      : {
          attackRange:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.attackRange[attackRange],
        },
  target: ({ target }) =>
    target === undefined
      ? {}
      : { target: ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.target[target] },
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
  return Object.values(
    ATTACK_OUTCOME_FACET_PARSERS,
  ).reduce<AttackOutcomeFacets>(
    (parsed, parseFacet) => ({ ...parsed, ...parseFacet(facets) }),
    {},
  );
}
