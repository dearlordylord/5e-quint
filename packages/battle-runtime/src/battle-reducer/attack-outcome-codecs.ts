import { Schema } from "effect";
import { ABILITIES } from "@dnd/shared/game-facts";
import {
  ATTACK_GRANTS,
  ATTACK_OUTCOME_EVENTS,
  ATTACK_RANGES,
  ATTACK_ROLL_ABILITIES,
  ATTACK_TARGET_KINDS,
  ATTACK_TURNS,
  ATTACK_WEAPON_CATEGORIES,
  ATTACK_WEAPON_MASTERIES,
  ATTACK_WEAPON_PROPERTIES,
  ATTACK_WEAPON_USAGES,
  type AttackOutcomeFacts,
  type AttackOutcomeTrigger,
} from "@dnd/shared-algebras/attack-outcome-trigger-algebra";

// Codecs for Attack Outcome Triggers and the facts of one attack they read,
// shared by unit-feature and spell procedure executions and by the battle's
// attack-hit Reaction window.

const commonAttackOutcomeFacetFields = {
  attackRange: Schema.optionalKey(Schema.Literals(ATTACK_RANGES)),
  target: Schema.optionalKey(Schema.Literals(ATTACK_TARGET_KINDS)),
  attackAbility: Schema.optionalKey(Schema.Literals(ABILITIES)),
  turn: Schema.optionalKey(Schema.Literals(ATTACK_TURNS)),
  grantedBy: Schema.optionalKey(Schema.Literals(ATTACK_GRANTS)),
};

// Named exact interfaces keep the declarations of every codec that carries a
// trigger or an attack's facts as references, instead of copies of their
// fields. (Opaque codecs would do the same, but the continuation codec would
// then need each one exported from the package.)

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

const UnarmedStrikeAttackOutcomeFacetFields = {
  ...commonAttackOutcomeFacetFields,
  attackSource: Schema.Literal("unarmedStrike"),
  weaponMastery: Schema.optionalKey(Schema.Literal("none")),
  weaponCategory: Schema.optionalKey(Schema.Never),
  weaponUsage: Schema.optionalKey(Schema.Never),
  weaponProperties: Schema.optionalKey(Schema.Never),
} as const;

/** The fields of a trigger alternative that names an Unarmed Strike. */
export interface UnarmedStrikeAttackOutcomeFacetFieldSchemas extends Readonly<
  typeof UnarmedStrikeAttackOutcomeFacetFields
> {}

const WeaponAttackOutcomeFacetsSchema: Schema.Struct<WeaponAttackOutcomeFacetFieldSchemas> =
  Schema.Struct(WeaponAttackOutcomeFacetFields);
const UnarmedStrikeAttackOutcomeFacetsSchema: Schema.Struct<UnarmedStrikeAttackOutcomeFacetFieldSchemas> =
  Schema.Struct(UnarmedStrikeAttackOutcomeFacetFields);

const AttackOutcomeTriggerExecutionFields = {
  on: Schema.Literals(ATTACK_OUTCOME_EVENTS),
  filter: Schema.Struct({
    anyOf: Schema.NonEmptyArray(
      Schema.Union([
        WeaponAttackOutcomeFacetsSchema,
        UnarmedStrikeAttackOutcomeFacetsSchema,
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

const commonAttackOutcomeFactFields = {
  attackRange: Schema.Literals(ATTACK_RANGES),
  target: Schema.Literals(ATTACK_TARGET_KINDS),
  attackAbility: Schema.Literals(ATTACK_ROLL_ABILITIES),
  turn: Schema.Literals(ATTACK_TURNS),
  grantedBy: Schema.Literals(ATTACK_GRANTS),
};

const WeaponAttackOutcomeFactFields = {
  ...commonAttackOutcomeFactFields,
  attackSource: Schema.Literal("weapon"),
  weapon: Schema.Struct({
    category: Schema.Literals(ATTACK_WEAPON_CATEGORIES),
    usage: Schema.Literals(ATTACK_WEAPON_USAGES),
    properties: Schema.Array(Schema.Literals(ATTACK_WEAPON_PROPERTIES)),
  }),
  weaponMastery: Schema.Literals(ATTACK_WEAPON_MASTERIES),
} as const;

/** The fields of the facts of an attack made with a weapon. */
export interface WeaponAttackOutcomeFactFieldSchemas extends Readonly<
  typeof WeaponAttackOutcomeFactFields
> {}

const WeaponlessAttackOutcomeFactFields = {
  ...commonAttackOutcomeFactFields,
  attackSource: Schema.Literals([
    "unarmedStrike",
    "statBlockAttack",
    "spellAttack",
  ]),
} as const;

/** The fields of the facts of an attack made with no weapon. */
export interface WeaponlessAttackOutcomeFactFieldSchemas extends Readonly<
  typeof WeaponlessAttackOutcomeFactFields
> {}

const WeaponAttackOutcomeFactsSchema: Schema.Struct<WeaponAttackOutcomeFactFieldSchemas> =
  Schema.Struct(WeaponAttackOutcomeFactFields);
const WeaponlessAttackOutcomeFactsSchema: Schema.Struct<WeaponlessAttackOutcomeFactFieldSchemas> =
  Schema.Struct(WeaponlessAttackOutcomeFactFields);

/** The facts of one attack that a trigger's filter reads. */
export const AttackOutcomeFactsSchema = Schema.Union([
  WeaponAttackOutcomeFactsSchema,
  WeaponlessAttackOutcomeFactsSchema,
]) satisfies Schema.Schema<AttackOutcomeFacts>;
