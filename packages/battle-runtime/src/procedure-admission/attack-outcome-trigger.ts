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
    wild_shape_form_attack: "wildShapeFormAttack",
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

type SourceFacet =
  | "attackSource"
  | "weaponMastery"
  | "weaponCategory"
  | "weaponUsage"
  | "weaponProperties";
type CommonFacet = Exclude<AuthoredAttackOutcomeFacet, SourceFacet>;

const COMMON_ATTACK_OUTCOME_FACET_PARSERS: {
  readonly [Facet in CommonFacet]: (
    facets: AuthoredAttackOutcomeFacets,
  ) => Pick<AttackOutcomeFacets, Facet>;
} = {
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
  grantedBy: ({ grantedBy }) =>
    grantedBy === undefined
      ? {}
      : {
          grantedBy:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.grantedBy[grantedBy],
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
  const common = Object.values(COMMON_ATTACK_OUTCOME_FACET_PARSERS).reduce<
    Pick<AttackOutcomeFacets, CommonFacet>
  >((parsed, parseFacet) => ({ ...parsed, ...parseFacet(facets) }), {});
  if (isNonWeaponAuthoredFacets(facets)) {
    return nonWeaponAttackOutcomeFacets(common, facets);
  }
  const { attackSource, weaponMastery } = facets;
  const { weaponCategory, weaponUsage, weaponProperties } = facets;
  return {
    ...common,
    ...(attackSource === undefined
      ? {}
      : {
          attackSource:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.attackSource[attackSource],
        }),
    ...(weaponMastery === undefined
      ? {}
      : {
          weaponMastery:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponMastery[weaponMastery],
        }),
    ...(weaponCategory === undefined
      ? {}
      : {
          weaponCategory:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponCategory[
              weaponCategory
            ],
        }),
    ...(weaponUsage === undefined
      ? {}
      : {
          weaponUsage:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponUsage[weaponUsage],
        }),
    ...(weaponProperties === undefined
      ? {}
      : {
          weaponProperties: [
            ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY[weaponProperties[0]],
            ...weaponProperties
              .slice(1)
              .map(
                (property) =>
                  ATTACK_WEAPON_PROPERTY_BY_WEAPON_PROPERTY[property],
              ),
          ],
        }),
  };
}

type NonWeaponAuthoredFacets = Extract<
  AuthoredAttackOutcomeFacets,
  { readonly attackSource: "unarmed_strike" | "wild_shape_form_attack" }
>;

/** Whether an alternative names an attack made with no weapon. */
function isNonWeaponAuthoredFacets(
  facets: AuthoredAttackOutcomeFacets,
): facets is NonWeaponAuthoredFacets {
  return (
    facets.attackSource === "unarmed_strike" ||
    facets.attackSource === "wild_shape_form_attack"
  );
}

/**
 * An alternative naming an Unarmed Strike or a Wild Shape form's attack: it
 * has no weapon facets, and only a mastery facet of "none".
 */
function nonWeaponAttackOutcomeFacets(
  common: Pick<AttackOutcomeFacets, CommonFacet>,
  facets: NonWeaponAuthoredFacets,
): AttackOutcomeFacets {
  return {
    ...common,
    attackSource:
      ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.attackSource[facets.attackSource],
    ...(facets.weaponMastery === undefined
      ? {}
      : {
          weaponMastery:
            ATTACK_OUTCOME_FACET_BY_AUTHORED_FACET.weaponMastery[
              facets.weaponMastery
            ],
        }),
  };
}
