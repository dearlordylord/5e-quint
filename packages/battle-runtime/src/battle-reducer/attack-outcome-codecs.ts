import { Schema } from "effect";
import { ABILITIES } from "@dnd/shared/game-facts";
import {
  ATTACK_GRANTS,
  ATTACK_OUTCOME_EVENTS,
  ATTACK_RANGES,
  ATTACK_TARGET_KINDS,
  ATTACK_TURNS,
  ATTACK_WEAPON_CATEGORIES,
  ATTACK_WEAPON_MASTERIES,
  ATTACK_WEAPON_PROPERTIES,
  ATTACK_WEAPON_USAGES,
  NON_WEAPON_FILTER_ATTACK_SOURCES,
  type AttackOutcomeTrigger,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";

// The codec of an Attack Outcome Trigger, shared by unit-feature and spell
// procedure executions.

const commonAttackOutcomeFacetFields = {
  attackRange: Schema.optionalKey(Schema.Literals(ATTACK_RANGES)),
  target: Schema.optionalKey(Schema.Literals(ATTACK_TARGET_KINDS)),
  attackAbility: Schema.optionalKey(Schema.Literals(ABILITIES)),
  turn: Schema.optionalKey(Schema.Literals(ATTACK_TURNS)),
  grantedBy: Schema.optionalKey(Schema.Literals(ATTACK_GRANTS)),
};

// Named exact interfaces keep the declarations of every codec that carries a
// trigger as references, instead of copies of their fields. (Opaque codecs
// would do the same, but the continuation codec would then need each one
// exported from the package.)

const WeaponAttackOutcomeFacetFields = {
  ...commonAttackOutcomeFacetFields,
  attackSource: Schema.optionalKey(Schema.Literal("weapon")),
  weaponMastery: Schema.optionalKey(Schema.Literals(ATTACK_WEAPON_MASTERIES)),
  weaponCategory: Schema.optionalKey(Schema.Literals(ATTACK_WEAPON_CATEGORIES)),
  weaponUsage: Schema.optionalKey(Schema.Literals(ATTACK_WEAPON_USAGES)),
  weaponProperties: Schema.optionalKey(
    Schema.NonEmptyArray(Schema.Literals(ATTACK_WEAPON_PROPERTIES)),
  ),
} as const;

/** The fields of a trigger alternative that names a weapon or no source. */
export interface WeaponAttackOutcomeFacetFieldSchemas extends Readonly<
  typeof WeaponAttackOutcomeFacetFields
> {}

const NonWeaponAttackOutcomeFacetFields = {
  ...commonAttackOutcomeFacetFields,
  attackSource: Schema.Literals(NON_WEAPON_FILTER_ATTACK_SOURCES),
  weaponMastery: Schema.optionalKey(Schema.Literal("none")),
  weaponCategory: Schema.optionalKey(Schema.Never),
  weaponUsage: Schema.optionalKey(Schema.Never),
  weaponProperties: Schema.optionalKey(Schema.Never),
} as const;

/**
 * The fields of a trigger alternative that names an Unarmed Strike or a Wild
 * Shape form's attack.
 */
export interface NonWeaponAttackOutcomeFacetFieldSchemas extends Readonly<
  typeof NonWeaponAttackOutcomeFacetFields
> {}

const WeaponAttackOutcomeFacetsSchema: Schema.Struct<WeaponAttackOutcomeFacetFieldSchemas> =
  Schema.Struct(WeaponAttackOutcomeFacetFields);
const NonWeaponAttackOutcomeFacetsSchema: Schema.Struct<NonWeaponAttackOutcomeFacetFieldSchemas> =
  Schema.Struct(NonWeaponAttackOutcomeFacetFields);

const AttackOutcomeTriggerExecutionFields = {
  on: Schema.Literals(ATTACK_OUTCOME_EVENTS),
  filter: Schema.Struct({
    anyOf: Schema.NonEmptyArray(
      Schema.Union([
        WeaponAttackOutcomeFacetsSchema,
        NonWeaponAttackOutcomeFacetsSchema,
      ]),
    ),
  }),
} as const;

/** The fields of an Attack Outcome Trigger's codec. */
export interface AttackOutcomeTriggerExecutionFieldSchemas extends Readonly<
  typeof AttackOutcomeTriggerExecutionFields
> {}

export const AttackOutcomeTriggerExecutionSchema: Schema.Struct<AttackOutcomeTriggerExecutionFieldSchemas> =
  Schema.Struct(
    AttackOutcomeTriggerExecutionFields,
  ) satisfies Schema.Schema<AttackOutcomeTrigger>;
