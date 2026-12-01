// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.OUTCOME_TRIGGER
import {
  ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY,
  type AttackOutcomeEvent,
  type AttackOutcomeFacets,
  type AttackOutcomeFilter,
  type AttackOutcomeTrigger,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";
import type {
  AttackOutcomeFacets as AuthoredAttackOutcomeFacets,
  AttackOutcomeTrigger as AuthoredAttackOutcomeTrigger,
} from "@dnd/surface/surface/types";

const ATTACK_OUTCOME_EVENT_BY_AUTHORED_EVENT = {
  attack_made: "attackMade",
  attack_hit: "attackHit",
  critical_hit: "criticalHit",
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
  attackAbility: {
    str: "str",
    dex: "dex",
    con: "con",
    int: "int",
    wis: "wis",
    cha: "cha",
  },
  turn: { your_turn: "attackersTurn", another_turn: "anotherTurn" },
  weaponMastery: { usable: "usable", none: "none" },
  weaponCategory: { simple: "simple", martial: "martial" },
  weaponUsage: { melee: "melee", ranged: "ranged" },
  grantedBy: {
    attack_action: "attackAction",
    light_weapon_extra_attack: "lightWeaponExtraAttack",
    martial_arts_bonus_unarmed_strike: "martialArtsBonusUnarmedStrike",
    flurry_of_blows: "flurryOfBlows",
    opportunity_attack: "opportunityAttack",
    readied_attack: "readiedAttack",
    spell: "spell",
    retaliation_attack: "retaliationAttack",
    additional_weapon_attack: "additionalWeaponAttack",
    companion_attack: "companionAttack",
  },
} as const satisfies {
  readonly [Facet in AuthoredAttackOutcomeValueFacet]: Record<
    NonNullable<AuthoredAttackOutcomeFacets[Facet]>,
    NonNullable<AttackOutcomeFacets[Facet]>
  >;
};

type AuthoredAttackOutcomeFacet = keyof Required<AuthoredAttackOutcomeFacets>;
/** The facets that name one value; `weaponProperties` lists several. */
type AuthoredAttackOutcomeValueFacet = Exclude<
  AuthoredAttackOutcomeFacet,
  "weaponProperties"
>;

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
  attackAbility: ({ attackAbility }) =>
    attackAbility === undefined
      ? {}
      : {
          attackAbility:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.attackAbility[attackAbility],
        },
  turn: ({ turn }) =>
    turn === undefined
      ? {}
      : { turn: ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.turn[turn] },
  weaponMastery: ({ weaponMastery }) =>
    weaponMastery === undefined
      ? {}
      : {
          weaponMastery:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponMastery[weaponMastery],
        },
  weaponCategory: ({ weaponCategory }) =>
    weaponCategory === undefined
      ? {}
      : {
          weaponCategory:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponCategory[
              weaponCategory
            ],
        },
  weaponUsage: ({ weaponUsage }) =>
    weaponUsage === undefined
      ? {}
      : {
          weaponUsage:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponUsage[weaponUsage],
        },
  grantedBy: ({ grantedBy }) =>
    grantedBy === undefined
      ? {}
      : {
          grantedBy:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.grantedBy[grantedBy],
        },
  weaponProperties: ({ weaponProperties }) => {
    if (weaponProperties === undefined) return {};
    const [first, ...rest] = weaponProperties;
    return {
      weaponProperties: [
        ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY[first],
        ...rest.map(
          (property) => ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY[property],
        ),
      ],
    };
  },
};

/**
 * A filter whose one alternative names no facet: it matches every attack.
 */
const EVERY_ATTACK_FILTER: AttackOutcomeFilter = { anyOf: [{}] };

/**
 * Parses a record's attack outcome trigger into the runtime's vocabulary. A
 * record leaves out the filter of a trigger that fires for every attack.
 */
export function attackOutcomeTriggerForAuthoredTrigger(
  trigger: AuthoredAttackOutcomeTrigger,
): AttackOutcomeTrigger {
  return {
    on: ATTACK_OUTCOME_EVENT_BY_AUTHORED_EVENT[trigger.on],
    filter:
      trigger.filter === undefined
        ? EVERY_ATTACK_FILTER
        : attackOutcomeFilterForAuthoredFilter(trigger.filter),
  };
}

function attackOutcomeFilterForAuthoredFilter(
  filter: NonNullable<AuthoredAttackOutcomeTrigger["filter"]>,
): AttackOutcomeFilter {
  const [first, ...rest] = filter.anyOf;
  return {
    anyOf: [
      attackOutcomeFacetsForAuthoredFacets(first),
      ...rest.map(attackOutcomeFacetsForAuthoredFacets),
    ],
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
