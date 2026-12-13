import { Schema } from "effect";

import {
  AbilitySchema,
  WeaponCategorySchema,
  WeaponPropertySchema,
  WeaponUsageSchema,
} from "./schema-base.ts";
import { ForbiddenValueSchema, exactOptional } from "./schema-helpers.ts";
import {
  SURFACE_ATTACK_DAMAGE_DEALT,
  SURFACE_ATTACK_HIT,
  SURFACE_ATTACK_MADE,
  SURFACE_ATTACK_MISSED,
  SURFACE_ATTACK_RANGES,
  SURFACE_ATTACK_TARGET_KINDS,
  SURFACE_ATTACK_TURNS,
  SURFACE_ATTACK_GRANTS,
  SURFACE_ATTACK_WEAPON_MASTERIES,
  SURFACE_CRITICAL_HIT,
  SURFACE_NON_WEAPON_ATTACK_SOURCES,
} from "./surface-vocabulary.ts";

// Attack Outcome Triggers: when a feature or a spell fires during one of its
// owner's attacks. Class features, feats, masteries and spells all name them,
// so they live apart from both record schemas.

const commonAttackOutcomeFacets = {
  attackRange: exactOptional(Schema.Literals(SURFACE_ATTACK_RANGES)),
  target: exactOptional(Schema.Literals(SURFACE_ATTACK_TARGET_KINDS)),
  attackAbility: exactOptional(AbilitySchema),
  turn: exactOptional(Schema.Literals(SURFACE_ATTACK_TURNS)),
  grantedBy: exactOptional(Schema.Literals(SURFACE_ATTACK_GRANTS)),
};

/** Every named facet must hold. An omitted source can match any compatible attack. */
export const AttackOutcomeFacetsSchema = Schema.Union([
  Schema.Struct({
    ...commonAttackOutcomeFacets,
    attackSource: exactOptional(Schema.Literal("weapon")),
    weaponMastery: exactOptional(
      Schema.Literals(SURFACE_ATTACK_WEAPON_MASTERIES),
    ),
    weaponCategory: exactOptional(WeaponCategorySchema),
    weaponUsage: exactOptional(WeaponUsageSchema),
    weaponProperties: exactOptional(Schema.NonEmptyArray(WeaponPropertySchema)),
  }).check(Schema.isMinProperties(1)),
  Schema.Struct({
    ...commonAttackOutcomeFacets,
    attackSource: Schema.Literals(SURFACE_NON_WEAPON_ATTACK_SOURCES),
    weaponMastery: exactOptional(Schema.Literal("none")),
    weaponCategory: exactOptional(ForbiddenValueSchema),
    weaponUsage: exactOptional(ForbiddenValueSchema),
    weaponProperties: exactOptional(ForbiddenValueSchema),
  }),
]);

// The filter is opaque, so that the declarations of every schema and record
// type that names a trigger refer to it instead of copying its facets.

/** Matches an attack when any one of its alternatives does. */
export class AttackOutcomeFilter extends Schema.Opaque<AttackOutcomeFilter>()(
  Schema.Struct({ anyOf: Schema.NonEmptyArray(AttackOutcomeFacetsSchema) }),
) {}

function attackOutcomeTriggerFields<const On extends string>(on: On) {
  return {
    kind: Schema.Literal("attack_outcome"),
    on: Schema.Literal(on),
    filter: exactOptional(AttackOutcomeFilter),
  } as const;
}

const AttackMadeTriggerFields = attackOutcomeTriggerFields(SURFACE_ATTACK_MADE);
const AttackHitTriggerFields = attackOutcomeTriggerFields(SURFACE_ATTACK_HIT);
const CriticalHitTriggerFields =
  attackOutcomeTriggerFields(SURFACE_CRITICAL_HIT);
const AttackMissedTriggerFields = attackOutcomeTriggerFields(
  SURFACE_ATTACK_MISSED,
);
const AttackDamageDealtTriggerFields = attackOutcomeTriggerFields(
  SURFACE_ATTACK_DAMAGE_DEALT,
);

/**
 * When a feature fires during an attack: the event, and the attacks it fires
 * for. Each record pins the event its own text names. A trigger with no filter
 * fires for every attack at its event.
 */
export const AttackMadeTriggerSchema = Schema.Struct(AttackMadeTriggerFields);
export const AttackHitTriggerSchema = Schema.Struct(AttackHitTriggerFields);
export const CriticalHitTriggerSchema = Schema.Struct(CriticalHitTriggerFields);
export const AttackMissedTriggerSchema = Schema.Struct(
  AttackMissedTriggerFields,
);
export const AttackDamageDealtTriggerSchema = Schema.Struct(
  AttackDamageDealtTriggerFields,
);
/** An Attack Outcome Trigger at any event. */
export const AttackOutcomeTriggerSchema = Schema.Union([
  AttackMadeTriggerSchema,
  AttackHitTriggerSchema,
  CriticalHitTriggerSchema,
  AttackMissedTriggerSchema,
  AttackDamageDealtTriggerSchema,
]);
