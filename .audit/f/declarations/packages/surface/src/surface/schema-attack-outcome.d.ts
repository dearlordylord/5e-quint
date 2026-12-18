import { Schema } from "effect";
/** Every named facet must hold. An omitted source can match any compatible attack. */
export declare const AttackOutcomeFacetsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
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
        Schema.Literals<readonly ["your_turn", "another_turn"]>
      >;
      readonly grantedBy: Schema.optionalKey<
        Schema.Literals<
          readonly [
            "attack_action",
            "light_weapon_extra_attack",
            "martial_arts_bonus_unarmed_strike",
            "flurry_of_blows",
            "opportunity_attack",
            "readied_attack",
            "spell",
            "retaliation_attack",
            "additional_weapon_attack",
            "companion_attack",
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
              "two_handed",
              "versatile",
            ]
          >
        >
      >;
    }>,
    Schema.Struct<{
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
        Schema.Literals<readonly ["your_turn", "another_turn"]>
      >;
      readonly grantedBy: Schema.optionalKey<
        Schema.Literals<
          readonly [
            "attack_action",
            "light_weapon_extra_attack",
            "martial_arts_bonus_unarmed_strike",
            "flurry_of_blows",
            "opportunity_attack",
            "readied_attack",
            "spell",
            "retaliation_attack",
            "additional_weapon_attack",
            "companion_attack",
          ]
        >
      >;
      readonly attackSource: Schema.Literals<
        readonly ["unarmed_strike", "wild_shape_form_attack"]
      >;
      readonly weaponMastery: Schema.optionalKey<Schema.Literal<"none">>;
      readonly weaponCategory: Schema.optionalKey<Schema.Never>;
      readonly weaponUsage: Schema.optionalKey<Schema.Never>;
      readonly weaponProperties: Schema.optionalKey<Schema.Never>;
    }>,
  ]
>;
declare const AttackOutcomeFilter_base: Schema.Opaque<
  AttackOutcomeFilter,
  Schema.Struct<{
    readonly anyOf: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly attackRange: Schema.optionalKey<
              Schema.Literals<readonly ["melee", "ranged"]>
            >;
            readonly target: Schema.optionalKey<
              Schema.Literals<readonly ["creature", "object"]>
            >;
            readonly attackAbility: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
            readonly turn: Schema.optionalKey<
              Schema.Literals<readonly ["your_turn", "another_turn"]>
            >;
            readonly grantedBy: Schema.optionalKey<
              Schema.Literals<
                readonly [
                  "attack_action",
                  "light_weapon_extra_attack",
                  "martial_arts_bonus_unarmed_strike",
                  "flurry_of_blows",
                  "opportunity_attack",
                  "readied_attack",
                  "spell",
                  "retaliation_attack",
                  "additional_weapon_attack",
                  "companion_attack",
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
                    "two_handed",
                    "versatile",
                  ]
                >
              >
            >;
          }>,
          Schema.Struct<{
            readonly attackRange: Schema.optionalKey<
              Schema.Literals<readonly ["melee", "ranged"]>
            >;
            readonly target: Schema.optionalKey<
              Schema.Literals<readonly ["creature", "object"]>
            >;
            readonly attackAbility: Schema.optionalKey<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
            readonly turn: Schema.optionalKey<
              Schema.Literals<readonly ["your_turn", "another_turn"]>
            >;
            readonly grantedBy: Schema.optionalKey<
              Schema.Literals<
                readonly [
                  "attack_action",
                  "light_weapon_extra_attack",
                  "martial_arts_bonus_unarmed_strike",
                  "flurry_of_blows",
                  "opportunity_attack",
                  "readied_attack",
                  "spell",
                  "retaliation_attack",
                  "additional_weapon_attack",
                  "companion_attack",
                ]
              >
            >;
            readonly attackSource: Schema.Literals<
              readonly ["unarmed_strike", "wild_shape_form_attack"]
            >;
            readonly weaponMastery: Schema.optionalKey<Schema.Literal<"none">>;
            readonly weaponCategory: Schema.optionalKey<Schema.Never>;
            readonly weaponUsage: Schema.optionalKey<Schema.Never>;
            readonly weaponProperties: Schema.optionalKey<Schema.Never>;
          }>,
        ]
      >
    >;
  }>,
  {}
> &
  Omit<
    Schema.Struct<{
      readonly anyOf: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly attackRange: Schema.optionalKey<
                Schema.Literals<readonly ["melee", "ranged"]>
              >;
              readonly target: Schema.optionalKey<
                Schema.Literals<readonly ["creature", "object"]>
              >;
              readonly attackAbility: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
              readonly turn: Schema.optionalKey<
                Schema.Literals<readonly ["your_turn", "another_turn"]>
              >;
              readonly grantedBy: Schema.optionalKey<
                Schema.Literals<
                  readonly [
                    "attack_action",
                    "light_weapon_extra_attack",
                    "martial_arts_bonus_unarmed_strike",
                    "flurry_of_blows",
                    "opportunity_attack",
                    "readied_attack",
                    "spell",
                    "retaliation_attack",
                    "additional_weapon_attack",
                    "companion_attack",
                  ]
                >
              >;
              readonly attackSource: Schema.optionalKey<
                Schema.Literal<"weapon">
              >;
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
                      "two_handed",
                      "versatile",
                    ]
                  >
                >
              >;
            }>,
            Schema.Struct<{
              readonly attackRange: Schema.optionalKey<
                Schema.Literals<readonly ["melee", "ranged"]>
              >;
              readonly target: Schema.optionalKey<
                Schema.Literals<readonly ["creature", "object"]>
              >;
              readonly attackAbility: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
              readonly turn: Schema.optionalKey<
                Schema.Literals<readonly ["your_turn", "another_turn"]>
              >;
              readonly grantedBy: Schema.optionalKey<
                Schema.Literals<
                  readonly [
                    "attack_action",
                    "light_weapon_extra_attack",
                    "martial_arts_bonus_unarmed_strike",
                    "flurry_of_blows",
                    "opportunity_attack",
                    "readied_attack",
                    "spell",
                    "retaliation_attack",
                    "additional_weapon_attack",
                    "companion_attack",
                  ]
                >
              >;
              readonly attackSource: Schema.Literals<
                readonly ["unarmed_strike", "wild_shape_form_attack"]
              >;
              readonly weaponMastery: Schema.optionalKey<
                Schema.Literal<"none">
              >;
              readonly weaponCategory: Schema.optionalKey<Schema.Never>;
              readonly weaponUsage: Schema.optionalKey<Schema.Never>;
              readonly weaponProperties: Schema.optionalKey<Schema.Never>;
            }>,
          ]
        >
      >;
    }>,
    keyof Schema.Top
  >;
/** Matches an attack when any one of its alternatives does. */
export declare class AttackOutcomeFilter extends AttackOutcomeFilter_base {}
/**
 * When a feature fires during an attack: the event, and the attacks it fires
 * for. Each record pins the event its own text names. A trigger with no filter
 * fires for every attack at its event.
 */
export declare const AttackMadeTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"attack_made">;
  readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
}>;
export declare const AttackHitTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"attack_hit">;
  readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
}>;
export declare const CriticalHitTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"critical_hit">;
  readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
}>;
export declare const AttackMissedTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"attack_missed">;
  readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
}>;
export declare const AttackDamageDealtTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"attack_damage_dealt">;
  readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
}>;
/** An Attack Outcome Trigger at any event. */
export declare const AttackOutcomeTriggerSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_made">;
      readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"critical_hit">;
      readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_missed">;
      readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_damage_dealt">;
      readonly filter: Schema.optionalKey<typeof AttackOutcomeFilter>;
    }>,
  ]
>;
export {};
