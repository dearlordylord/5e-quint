import { Schema } from "effect";
declare const WeaponAttackOutcomeFacetFields: {
  readonly attackRange: Schema.optionalKey<
    Schema.Literals<readonly ["melee", "ranged"]>
  >;
  readonly target: Schema.optionalKey<
    Schema.Literals<readonly ["creature", "object"]>
  >;
  readonly attackAbility: Schema.optionalKey<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly turn: Schema.optionalKey<
    Schema.Literals<readonly ["attackersTurn", "anotherTurn"]>
  >;
  readonly grantedBy: Schema.optionalKey<
    Schema.Literals<
      readonly [
        "attackAction",
        "lightWeaponExtraAttack",
        "martialArtsBonusUnarmedStrike",
        "flurryOfBlows",
        "opportunityAttack",
        "readiedAttack",
        "spell",
        "retaliationAttack",
        "additionalWeaponAttack",
        "companionAttack",
      ]
    >
  >;
  readonly attackSource: Schema.optionalKey<Schema.Literal<"weapon">>;
  readonly weaponMastery: Schema.optionalKey<
    Schema.Literals<readonly ["usable", "none"]>
  >;
  readonly weaponCategory: Schema.optionalKey<
    Schema.Literals<readonly ["simple", "martial"]>
  >;
  readonly weaponUsage: Schema.optionalKey<
    Schema.Literals<readonly ["melee", "ranged"]>
  >;
  readonly weaponProperties: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Literals<
        readonly [
          "ammunition",
          "finesse",
          "heavy",
          "light",
          "loading",
          "reach",
          "thrown",
          "twoHanded",
          "versatile",
        ]
      >
    >
  >;
};
/** The fields of a trigger alternative that names a weapon or no source. */
export interface WeaponAttackOutcomeFacetFieldSchemas extends Readonly<
  typeof WeaponAttackOutcomeFacetFields
> {}
declare const NonWeaponAttackOutcomeFacetFields: {
  readonly attackRange: Schema.optionalKey<
    Schema.Literals<readonly ["melee", "ranged"]>
  >;
  readonly target: Schema.optionalKey<
    Schema.Literals<readonly ["creature", "object"]>
  >;
  readonly attackAbility: Schema.optionalKey<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly turn: Schema.optionalKey<
    Schema.Literals<readonly ["attackersTurn", "anotherTurn"]>
  >;
  readonly grantedBy: Schema.optionalKey<
    Schema.Literals<
      readonly [
        "attackAction",
        "lightWeaponExtraAttack",
        "martialArtsBonusUnarmedStrike",
        "flurryOfBlows",
        "opportunityAttack",
        "readiedAttack",
        "spell",
        "retaliationAttack",
        "additionalWeaponAttack",
        "companionAttack",
      ]
    >
  >;
  readonly attackSource: Schema.Literals<
    readonly ["unarmedStrike", "wildShapeFormAttack"]
  >;
  readonly weaponMastery: Schema.optionalKey<Schema.Literal<"none">>;
  readonly weaponCategory: Schema.optionalKey<Schema.Never>;
  readonly weaponUsage: Schema.optionalKey<Schema.Never>;
  readonly weaponProperties: Schema.optionalKey<Schema.Never>;
};
/**
 * The fields of a trigger alternative that names an Unarmed Strike or a Wild
 * Shape form's attack.
 */
export interface NonWeaponAttackOutcomeFacetFieldSchemas extends Readonly<
  typeof NonWeaponAttackOutcomeFacetFields
> {}
declare const AttackOutcomeTriggerExecutionFields: {
  readonly on: Schema.Literals<
    readonly [
      "attackMade",
      "attackHit",
      "criticalHit",
      "attackMissed",
      "attackDamageDealt",
    ]
  >;
  readonly filter: Schema.Struct<{
    readonly anyOf: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<WeaponAttackOutcomeFacetFieldSchemas>,
          Schema.Struct<NonWeaponAttackOutcomeFacetFieldSchemas>,
        ]
      >
    >;
  }>;
};
/** The fields of an Attack Outcome Trigger's codec. */
export interface AttackOutcomeTriggerExecutionFieldSchemas extends Readonly<
  typeof AttackOutcomeTriggerExecutionFields
> {}
export declare const AttackOutcomeTriggerExecutionSchema: Schema.Struct<AttackOutcomeTriggerExecutionFieldSchemas>;
export {};
