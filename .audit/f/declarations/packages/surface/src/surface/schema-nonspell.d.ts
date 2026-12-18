import { Schema } from "effect";
import { ProvenanceSchema } from "./schema-base.ts";
import { ForbiddenValueSchema } from "./schema-helpers.ts";
import {
  ActivationPhaseSchema,
  CreatureControlSchema,
  CreatureDismissalSchema,
  CreatureModeSchema,
  EffectAtomSchema,
  RangeSchema,
  ReactionTriggerSchema,
  SpawnedCreatureStatBlockSchema,
} from "./schema-spell.ts";
declare const classFeatureActivationCostMembers: readonly [
  Schema.Struct<{
    readonly kind: Schema.Literal<"free">;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literals<
      readonly [
        "attack",
        "dash",
        "disengage",
        "dodge",
        "help",
        "hide",
        "influence",
        "magic",
        "ready",
        "search",
        "study",
        "utilize",
      ]
    >;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"action_plus_bonus_action">;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
    readonly action: Schema.optionalKey<
      Schema.Literals<
        readonly [
          "attack",
          "dash",
          "disengage",
          "dodge",
          "help",
          "hide",
          "influence",
          "magic",
          "ready",
          "search",
          "study",
          "utilize",
        ]
      >
    >;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"reaction">;
    readonly trigger: Schema.optionalKey<
      Schema.Codec<
        | {
            readonly kind: typeof import("./surface-vocabulary.ts").SURFACE_REACTION_TRIGGER_ANY_OF;
            readonly triggers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              import("./surface-vocabulary.ts").SurfaceReactionTrigger<
                string & import("effect/Brand").Brand<"UnitId">,
                number
              >
            >;
          }
        | import("./surface-vocabulary.ts").SurfaceReactionTriggerMember<
            string & import("effect/Brand").Brand<"UnitId">,
            number
          >,
        unknown,
        never,
        never
      >
    >;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"study">;
    readonly hours: Schema.Number;
    readonly withinDays: Schema.Number;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"replace_attack">;
  }>,
];
type ClassFeatureActivationCostCodec = Schema.Union<
  typeof classFeatureActivationCostMembers
>;
export declare const ClassFeatureActivationCostSchema: ClassFeatureActivationCostCodec;
export declare const UseCountCapSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly uses: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"threshold_tiers">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly tiers: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Finite;
              readonly value: Schema.Finite;
            }>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"linear_per_level">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly perLevel: Schema.Finite;
          readonly startingAtLevel: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"proficiency_bonus">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"ability_modifier">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly minimum: Schema.optionalKey<Schema.Finite>;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"unlimited">;
    }>,
  ]
>;
export declare const UseCountResourceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"use_count">;
  readonly cap: Schema.Union<
    readonly [
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly uses: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Finite;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly value: Schema.Finite;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linear_per_level">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Finite;
            readonly perLevel: Schema.Finite;
            readonly startingAtLevel: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"proficiency_bonus">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"ability_modifier">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly minimum: Schema.optionalKey<Schema.Finite>;
          }>,
        ]
      >,
      Schema.Struct<{
        readonly kind: Schema.Literal<"unlimited">;
      }>,
    ]
  >;
}>;
export declare const ChargePoolResourceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"charge_pool">;
  readonly cap: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly uses: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"threshold_tiers">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Finite;
        readonly tiers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Finite;
            readonly value: Schema.Finite;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"linear_per_level">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Finite;
        readonly perLevel: Schema.Finite;
        readonly startingAtLevel: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"proficiency_bonus">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"ability_modifier">;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly minimum: Schema.optionalKey<Schema.Finite>;
      }>,
    ]
  >;
  readonly initialCount: Schema.optionalKey<
    Schema.suspend<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly override: Schema.Struct<{
                  readonly dice: Schema.optionalKey<Schema.Finite>;
                  readonly dieSize: Schema.optionalKey<Schema.Finite>;
                  readonly flat: Schema.optionalKey<Schema.Finite>;
                }>;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linear_per_level">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perLevel: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly startingAtLevel: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly baseDice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly dice: Schema.Finite;
              }>
            >;
            readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"proficiency_bonus">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent_linear">;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perResource: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly maximum: Schema.optionalKey<
              Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linked">;
            readonly link: Schema.Struct<{
              readonly kind: Schema.Literals<
                readonly ["damage_taken", "damage_dealt"]
              >;
              readonly scale: Schema.Literals<readonly ["full", "half"]>;
            }>;
          }>,
        ]
      >
    >
  >;
  readonly lifetimeAbsorptionCap: Schema.optionalKey<Schema.Finite>;
}>;
export declare const PointPoolResourceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"point_pool">;
  readonly poolId: Schema.Codec<string, string, never, never>;
  readonly cap: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly uses: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"threshold_tiers">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Finite;
        readonly tiers: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Finite;
            readonly value: Schema.Finite;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"linear_per_level">;
        readonly axis: Schema.Literals<
          readonly [
            "proficiency_bonus",
            "character",
            "class",
            "slot",
            "subclass",
          ]
        >;
        readonly base: Schema.Finite;
        readonly perLevel: Schema.Finite;
        readonly startingAtLevel: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"proficiency_bonus">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"ability_modifier">;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly minimum: Schema.optionalKey<Schema.Finite>;
      }>,
    ]
  >;
}>;
declare const activationResourceMembers: readonly [
  Schema.Struct<{
    readonly kind: Schema.Literal<"use_count">;
    readonly cap: Schema.Union<
      readonly [
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly uses: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"threshold_tiers">;
              readonly axis: Schema.Literals<
                readonly [
                  "proficiency_bonus",
                  "character",
                  "class",
                  "slot",
                  "subclass",
                ]
              >;
              readonly base: Schema.Finite;
              readonly tiers: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly atLevel: Schema.Finite;
                  readonly value: Schema.Finite;
                }>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"linear_per_level">;
              readonly axis: Schema.Literals<
                readonly [
                  "proficiency_bonus",
                  "character",
                  "class",
                  "slot",
                  "subclass",
                ]
              >;
              readonly base: Schema.Finite;
              readonly perLevel: Schema.Finite;
              readonly startingAtLevel: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"proficiency_bonus">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"ability_modifier">;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
              readonly minimum: Schema.optionalKey<Schema.Finite>;
            }>,
          ]
        >,
        Schema.Struct<{
          readonly kind: Schema.Literal<"unlimited">;
        }>,
      ]
    >;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"charge_pool">;
    readonly cap: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly uses: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"threshold_tiers">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly tiers: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Finite;
              readonly value: Schema.Finite;
            }>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"linear_per_level">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly perLevel: Schema.Finite;
          readonly startingAtLevel: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"proficiency_bonus">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"ability_modifier">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly minimum: Schema.optionalKey<Schema.Finite>;
        }>,
      ]
    >;
    readonly initialCount: Schema.optionalKey<
      Schema.suspend<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly expr: Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"threshold_tiers">;
              readonly axis: Schema.Literals<
                readonly [
                  "proficiency_bonus",
                  "character",
                  "class",
                  "slot",
                  "subclass",
                ]
              >;
              readonly base: Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>;
              readonly tiers: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly atLevel: Schema.Finite;
                  readonly override: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                }>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"linear_per_level">;
              readonly axis: Schema.Literals<
                readonly [
                  "proficiency_bonus",
                  "character",
                  "class",
                  "slot",
                  "subclass",
                ]
              >;
              readonly base: Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>;
              readonly perLevel: Schema.Struct<{
                readonly dice: Schema.optionalKey<Schema.Finite>;
                readonly dieSize: Schema.optionalKey<Schema.Finite>;
                readonly flat: Schema.optionalKey<Schema.Finite>;
              }>;
              readonly startingAtLevel: Schema.Finite;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
              readonly axis: Schema.Literals<
                readonly [
                  "proficiency_bonus",
                  "character",
                  "class",
                  "slot",
                  "subclass",
                ]
              >;
              readonly baseDice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly tiers: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly atLevel: Schema.Finite;
                  readonly dice: Schema.Finite;
                }>
              >;
              readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"resource_spent">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"proficiency_bonus">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"resource_spent_linear">;
              readonly base: Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>;
              readonly perResource: Schema.Struct<{
                readonly dice: Schema.optionalKey<Schema.Finite>;
                readonly dieSize: Schema.optionalKey<Schema.Finite>;
                readonly flat: Schema.optionalKey<Schema.Finite>;
              }>;
              readonly maximum: Schema.optionalKey<
                Schema.Struct<{
                  readonly dice: Schema.Finite;
                  readonly dieSize: Schema.Finite;
                  readonly flat: Schema.optionalKey<Schema.Finite>;
                  readonly spellcastingMod: Schema.optionalKey<
                    Schema.Literal<true>
                  >;
                  readonly abilityModifier: Schema.optionalKey<
                    Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >
                  >;
                }>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"linked">;
              readonly link: Schema.Struct<{
                readonly kind: Schema.Literals<
                  readonly ["damage_taken", "damage_dealt"]
                >;
                readonly scale: Schema.Literals<readonly ["full", "half"]>;
              }>;
            }>,
          ]
        >
      >
    >;
    readonly lifetimeAbsorptionCap: Schema.optionalKey<Schema.Finite>;
  }>,
];
type ActivationResourceCodec = Schema.Union<typeof activationResourceMembers>;
export declare const ActivationResourceSchema: ActivationResourceCodec;
declare const ActivationCostOngoingFeatureSupportSchema: Schema.Struct<{
  readonly lifecycle: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"turn_boundary">;
        readonly initialExpiration: Schema.Literal<"start_of_next_turn">;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"round_extended">;
        readonly initialExpiration: Schema.Literal<"end_of_next_turn">;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
        readonly extensionTriggers: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "attack_roll_against_enemy",
              "bonus_action",
              "enemy_saving_throw",
            ]
          >
        >;
        readonly maximumDuration: Schema.Struct<{
          readonly unit: Schema.Literals<
            readonly ["round", "minute", "hour", "day"]
          >;
          readonly amount: Schema.Number;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed_duration">;
        readonly duration: Schema.Struct<{
          readonly unit: Schema.Literals<
            readonly ["round", "minute", "hour", "day"]
          >;
          readonly amount: Schema.Number;
        }>;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
        readonly endsAtWill: Schema.optionalKey<Schema.Literal<"no_action">>;
      }>,
    ]
  >;
  readonly concentrationEffect: Schema.optionalKey<
    Schema.Literal<"break_and_prevent">
  >;
  readonly actionRestrictions: Schema.optionalKey<
    Schema.$Array<Schema.Literal<"spellcasting">>
  >;
  readonly levelOverrides: Schema.optionalKey<
    Schema.$Array<
      Schema.Struct<{
        readonly atClassLevel: Schema.Number;
        readonly lifecycle: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"turn_boundary">;
              readonly initialExpiration: Schema.Literal<"start_of_next_turn">;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"round_extended">;
              readonly initialExpiration: Schema.Literal<"end_of_next_turn">;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
              readonly extensionTriggers: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "attack_roll_against_enemy",
                    "bonus_action",
                    "enemy_saving_throw",
                  ]
                >
              >;
              readonly maximumDuration: Schema.Struct<{
                readonly unit: Schema.Literals<
                  readonly ["round", "minute", "hour", "day"]
                >;
                readonly amount: Schema.Number;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed_duration">;
              readonly duration: Schema.Struct<{
                readonly unit: Schema.Literals<
                  readonly ["round", "minute", "hour", "day"]
                >;
                readonly amount: Schema.Number;
              }>;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
              readonly endsAtWill: Schema.optionalKey<
                Schema.Literal<"no_action">
              >;
            }>,
          ]
        >;
      }>
    >
  >;
  readonly activationTiming: Schema.Literal<"activation_cost">;
}>;
declare const FirstAttackRollOngoingFeatureSupportSchema: Schema.Struct<{
  readonly lifecycle: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"turn_boundary">;
        readonly initialExpiration: Schema.Literal<"start_of_next_turn">;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"round_extended">;
        readonly initialExpiration: Schema.Literal<"end_of_next_turn">;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
        readonly extensionTriggers: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "attack_roll_against_enemy",
              "bonus_action",
              "enemy_saving_throw",
            ]
          >
        >;
        readonly maximumDuration: Schema.Struct<{
          readonly unit: Schema.Literals<
            readonly ["round", "minute", "hour", "day"]
          >;
          readonly amount: Schema.Number;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed_duration">;
        readonly duration: Schema.Struct<{
          readonly unit: Schema.Literals<
            readonly ["round", "minute", "hour", "day"]
          >;
          readonly amount: Schema.Number;
        }>;
        readonly earlyEndConditions: Schema.optionalKey<
          Schema.$Array<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >
        >;
        readonly earlyEndArmorCategories: Schema.optionalKey<
          Schema.$Array<Schema.Literals<readonly ["light", "medium", "heavy"]>>
        >;
        readonly endsAtWill: Schema.optionalKey<Schema.Literal<"no_action">>;
      }>,
    ]
  >;
  readonly concentrationEffect: Schema.optionalKey<
    Schema.Literal<"break_and_prevent">
  >;
  readonly actionRestrictions: Schema.optionalKey<
    Schema.$Array<Schema.Literal<"spellcasting">>
  >;
  readonly levelOverrides: Schema.optionalKey<
    Schema.$Array<
      Schema.Struct<{
        readonly atClassLevel: Schema.Number;
        readonly lifecycle: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"turn_boundary">;
              readonly initialExpiration: Schema.Literal<"start_of_next_turn">;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"round_extended">;
              readonly initialExpiration: Schema.Literal<"end_of_next_turn">;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
              readonly extensionTriggers: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "attack_roll_against_enemy",
                    "bonus_action",
                    "enemy_saving_throw",
                  ]
                >
              >;
              readonly maximumDuration: Schema.Struct<{
                readonly unit: Schema.Literals<
                  readonly ["round", "minute", "hour", "day"]
                >;
                readonly amount: Schema.Number;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"fixed_duration">;
              readonly duration: Schema.Struct<{
                readonly unit: Schema.Literals<
                  readonly ["round", "minute", "hour", "day"]
                >;
                readonly amount: Schema.Number;
              }>;
              readonly earlyEndConditions: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "exhaustion",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >
              >;
              readonly earlyEndArmorCategories: Schema.optionalKey<
                Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >
              >;
              readonly endsAtWill: Schema.optionalKey<
                Schema.Literal<"no_action">
              >;
            }>,
          ]
        >;
      }>
    >
  >;
  readonly activationTiming: Schema.Literal<"first_attack_roll">;
}>;
export declare const RelativeDayResetTriggerSchema: Schema.Literals<
  readonly ["resource_spent", "resource_empty"]
>;
export declare const RestResetCadenceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"short_or_long_rest">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"short_rest">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"partial_short_full_long">;
      readonly shortRestRefill: Schema.Finite;
    }>,
  ]
>;
export declare const TimeResetCadenceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"dawn">;
      readonly regain: Schema.optionalKey<
        Schema.NullOr<
          Schema.suspend<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"fixed">;
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly override: Schema.Struct<{
                        readonly dice: Schema.optionalKey<Schema.Finite>;
                        readonly dieSize: Schema.optionalKey<Schema.Finite>;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                      }>;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linear_per_level">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perLevel: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly startingAtLevel: Schema.Finite;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly baseDice: Schema.Finite;
                  readonly dieSize: Schema.Finite;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly dice: Schema.Finite;
                    }>
                  >;
                  readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"proficiency_bonus">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent_linear">;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perResource: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly maximum: Schema.optionalKey<
                    Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linked">;
                  readonly link: Schema.Struct<{
                    readonly kind: Schema.Literals<
                      readonly ["damage_taken", "damage_dealt"]
                    >;
                    readonly scale: Schema.Literals<readonly ["full", "half"]>;
                  }>;
                }>,
              ]
            >
          >
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"century">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"elapsed_days">;
      readonly days: Schema.Finite;
      readonly regain: Schema.optionalKey<
        Schema.NullOr<
          Schema.suspend<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"fixed">;
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly override: Schema.Struct<{
                        readonly dice: Schema.optionalKey<Schema.Finite>;
                        readonly dieSize: Schema.optionalKey<Schema.Finite>;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                      }>;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linear_per_level">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perLevel: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly startingAtLevel: Schema.Finite;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly baseDice: Schema.Finite;
                  readonly dieSize: Schema.Finite;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly dice: Schema.Finite;
                    }>
                  >;
                  readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"proficiency_bonus">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent_linear">;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perResource: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly maximum: Schema.optionalKey<
                    Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linked">;
                  readonly link: Schema.Struct<{
                    readonly kind: Schema.Literals<
                      readonly ["damage_taken", "damage_dealt"]
                    >;
                    readonly scale: Schema.Literals<readonly ["full", "half"]>;
                  }>;
                }>,
              ]
            >
          >
        >
      >;
      readonly startsWhen: Schema.Literals<
        readonly ["resource_spent", "resource_empty"]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"elapsed_hours">;
      readonly hours: Schema.Number;
      readonly regain: Schema.optionalKey<
        Schema.NullOr<
          Schema.suspend<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"fixed">;
                  readonly expr: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly override: Schema.Struct<{
                        readonly dice: Schema.optionalKey<Schema.Finite>;
                        readonly dieSize: Schema.optionalKey<Schema.Finite>;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                      }>;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linear_per_level">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perLevel: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly startingAtLevel: Schema.Finite;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                  readonly axis: Schema.Literals<
                    readonly [
                      "proficiency_bonus",
                      "character",
                      "class",
                      "slot",
                      "subclass",
                    ]
                  >;
                  readonly baseDice: Schema.Finite;
                  readonly dieSize: Schema.Finite;
                  readonly tiers: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly atLevel: Schema.Finite;
                      readonly dice: Schema.Finite;
                    }>
                  >;
                  readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"proficiency_bonus">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"resource_spent_linear">;
                  readonly base: Schema.Struct<{
                    readonly dice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                    readonly spellcastingMod: Schema.optionalKey<
                      Schema.Literal<true>
                    >;
                    readonly abilityModifier: Schema.optionalKey<
                      Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >
                    >;
                  }>;
                  readonly perResource: Schema.Struct<{
                    readonly dice: Schema.optionalKey<Schema.Finite>;
                    readonly dieSize: Schema.optionalKey<Schema.Finite>;
                    readonly flat: Schema.optionalKey<Schema.Finite>;
                  }>;
                  readonly maximum: Schema.optionalKey<
                    Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"linked">;
                  readonly link: Schema.Struct<{
                    readonly kind: Schema.Literals<
                      readonly ["damage_taken", "damage_dealt"]
                    >;
                    readonly scale: Schema.Literals<readonly ["full", "half"]>;
                  }>;
                }>,
              ]
            >
          >
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"never">;
    }>,
  ]
>;
declare const resetCadenceMembers: readonly [
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_or_long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"partial_short_full_long">;
        readonly shortRestRefill: Schema.Finite;
      }>,
    ]
  >,
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"dawn">;
        readonly regain: Schema.optionalKey<
          Schema.NullOr<
            Schema.suspend<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly override: Schema.Struct<{
                          readonly dice: Schema.optionalKey<Schema.Finite>;
                          readonly dieSize: Schema.optionalKey<Schema.Finite>;
                          readonly flat: Schema.optionalKey<Schema.Finite>;
                        }>;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linear_per_level">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perLevel: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly startingAtLevel: Schema.Finite;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly baseDice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly dice: Schema.Finite;
                      }>
                    >;
                    readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"proficiency_bonus">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent_linear">;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perResource: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly maximum: Schema.optionalKey<
                      Schema.Struct<{
                        readonly dice: Schema.Finite;
                        readonly dieSize: Schema.Finite;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                        readonly spellcastingMod: Schema.optionalKey<
                          Schema.Literal<true>
                        >;
                        readonly abilityModifier: Schema.optionalKey<
                          Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >
                        >;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linked">;
                    readonly link: Schema.Struct<{
                      readonly kind: Schema.Literals<
                        readonly ["damage_taken", "damage_dealt"]
                      >;
                      readonly scale: Schema.Literals<
                        readonly ["full", "half"]
                      >;
                    }>;
                  }>,
                ]
              >
            >
          >
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"century">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"elapsed_days">;
        readonly days: Schema.Finite;
        readonly regain: Schema.optionalKey<
          Schema.NullOr<
            Schema.suspend<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly override: Schema.Struct<{
                          readonly dice: Schema.optionalKey<Schema.Finite>;
                          readonly dieSize: Schema.optionalKey<Schema.Finite>;
                          readonly flat: Schema.optionalKey<Schema.Finite>;
                        }>;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linear_per_level">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perLevel: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly startingAtLevel: Schema.Finite;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly baseDice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly dice: Schema.Finite;
                      }>
                    >;
                    readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"proficiency_bonus">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent_linear">;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perResource: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly maximum: Schema.optionalKey<
                      Schema.Struct<{
                        readonly dice: Schema.Finite;
                        readonly dieSize: Schema.Finite;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                        readonly spellcastingMod: Schema.optionalKey<
                          Schema.Literal<true>
                        >;
                        readonly abilityModifier: Schema.optionalKey<
                          Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >
                        >;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linked">;
                    readonly link: Schema.Struct<{
                      readonly kind: Schema.Literals<
                        readonly ["damage_taken", "damage_dealt"]
                      >;
                      readonly scale: Schema.Literals<
                        readonly ["full", "half"]
                      >;
                    }>;
                  }>,
                ]
              >
            >
          >
        >;
        readonly startsWhen: Schema.Literals<
          readonly ["resource_spent", "resource_empty"]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"elapsed_hours">;
        readonly hours: Schema.Number;
        readonly regain: Schema.optionalKey<
          Schema.NullOr<
            Schema.suspend<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly expr: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly override: Schema.Struct<{
                          readonly dice: Schema.optionalKey<Schema.Finite>;
                          readonly dieSize: Schema.optionalKey<Schema.Finite>;
                          readonly flat: Schema.optionalKey<Schema.Finite>;
                        }>;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linear_per_level">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perLevel: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly startingAtLevel: Schema.Finite;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly baseDice: Schema.Finite;
                    readonly dieSize: Schema.Finite;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly dice: Schema.Finite;
                      }>
                    >;
                    readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"proficiency_bonus">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"resource_spent_linear">;
                    readonly base: Schema.Struct<{
                      readonly dice: Schema.Finite;
                      readonly dieSize: Schema.Finite;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                      readonly spellcastingMod: Schema.optionalKey<
                        Schema.Literal<true>
                      >;
                      readonly abilityModifier: Schema.optionalKey<
                        Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >
                      >;
                    }>;
                    readonly perResource: Schema.Struct<{
                      readonly dice: Schema.optionalKey<Schema.Finite>;
                      readonly dieSize: Schema.optionalKey<Schema.Finite>;
                      readonly flat: Schema.optionalKey<Schema.Finite>;
                    }>;
                    readonly maximum: Schema.optionalKey<
                      Schema.Struct<{
                        readonly dice: Schema.Finite;
                        readonly dieSize: Schema.Finite;
                        readonly flat: Schema.optionalKey<Schema.Finite>;
                        readonly spellcastingMod: Schema.optionalKey<
                          Schema.Literal<true>
                        >;
                        readonly abilityModifier: Schema.optionalKey<
                          Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >
                        >;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linked">;
                    readonly link: Schema.Struct<{
                      readonly kind: Schema.Literals<
                        readonly ["damage_taken", "damage_dealt"]
                      >;
                      readonly scale: Schema.Literals<
                        readonly ["full", "half"]
                      >;
                    }>;
                  }>,
                ]
              >
            >
          >
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"never">;
      }>,
    ]
  >,
];
type ResetCadenceCodec = Schema.Union<typeof resetCadenceMembers>;
export declare const ResetCadenceSchema: ResetCadenceCodec;
export declare const RiderExpirySchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"target_uses_or_turn_start">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"end_of_next_turn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"caster_turn_start">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
    }>,
  ]
>;
export declare const EquipmentPredicateSchema: Schema.suspend<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"always">;
      }>,
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"holding_item">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"peering_through_item">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"wearing_item">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"unarmored">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"wearing_armor">;
            readonly categories: Schema.$Array<
              Schema.Literals<readonly ["light", "medium", "heavy"]>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"not_wearing_armor">;
            readonly categories: Schema.$Array<
              Schema.Literals<readonly ["light", "medium", "heavy"]>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"wielding_weapon">;
            readonly weaponKind: Schema.Literals<
              readonly [
                "ranged",
                "melee_two_handed",
                "melee_one_handed",
                "two_weapons",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"not_wielding_shield">;
          }>,
        ]
      >,
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly predicates: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"holding_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"peering_through_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wearing_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unarmored">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wearing_armor">;
                readonly categories: Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"not_wearing_armor">;
                readonly categories: Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wielding_weapon">;
                readonly weaponKind: Schema.Literals<
                  readonly [
                    "ranged",
                    "melee_two_handed",
                    "melee_one_handed",
                    "two_weapons",
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"not_wielding_shield">;
              }>,
            ]
          >
        >;
      }>,
    ]
  >
>;
export declare const PassiveSuppressorSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"condition_active">;
  readonly conditions: Schema.NonEmptyArray<
    Schema.Literals<
      readonly [
        "blinded",
        "charmed",
        "deafened",
        "exhaustion",
        "frightened",
        "grappled",
        "incapacitated",
        "invisible",
        "paralyzed",
        "petrified",
        "poisoned",
        "prone",
        "restrained",
        "stunned",
        "unconscious",
      ]
    >
  >;
}>;
declare const passiveOperationFields: {
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"elapsed_time">;
    readonly unit: Schema.Literals<readonly ["hour", "day"]>;
    readonly amount: Schema.Finite;
  }>;
  readonly predicate: Schema.optionalKey<
    Schema.suspend<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"attached_bond_within_range">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"at_hp_threshold">;
            readonly threshold: Schema.Finite;
            readonly comparison: Schema.Literals<readonly ["lte", "eq", "gte"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"has_condition">;
            readonly condition: Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "exhaustion",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"spell_created_held_object_active">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"table_witnessed_attachment_within_spell_range">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"caster_within_feet_of_attachment">;
            readonly feet: Schema.Finite;
          }>,
        ]
      >
    >
  >;
  readonly effect: typeof EffectAtomSchema;
};
type PassiveOperationCodec = Schema.Struct<typeof passiveOperationFields>;
export type PassiveOperation = Schema.Schema.Type<PassiveOperationCodec>;
export declare const PassiveOperationSchema: PassiveOperationCodec;
declare const classFeatureDurationMembers: readonly [
  Schema.Codec<
    | {
        readonly kind: "slot_tiered";
        readonly base:
          | {
              readonly kind: "instantaneous";
            }
          | {
              readonly kind: "concentration";
              readonly upTo: {
                readonly unit: "day" | "hour" | "minute" | "round";
                readonly amount: number;
                readonly upcastTiers?: readonly [
                  {
                    readonly atSlot: number &
                      import("effect/Brand").Brand<"SpellSlotLevel">;
                    readonly amount: number;
                  },
                  ...{
                    readonly atSlot: number &
                      import("effect/Brand").Brand<"SpellSlotLevel">;
                    readonly amount: number;
                  }[],
                ];
              };
              readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                | {
                    readonly kind: "target_makes_attack_roll";
                  }
                | {
                    readonly kind: "target_deals_damage";
                  }
                | {
                    readonly kind: "target_casts_spell";
                  }
                | {
                    readonly kind: "target_dons_armor";
                  }
                | {
                    readonly kind: "target_damaged_by_caster_or_ally";
                  }
                | {
                    readonly kind: "target_takes_damage";
                  }
                | {
                    readonly kind: "caster_recasts_spell";
                  }
                | {
                    readonly kind: "caster_drops_to_0_hp";
                  }
                | {
                    readonly kind: "attached_bond_exceeds_range";
                  }
                | {
                    readonly kind: "spell_cast_again_on_connected_creature";
                  }
                | {
                    readonly kind: "area_dispersed_by_strong_wind";
                  }
                | {
                    readonly kind: "caster_lets_go_of_attached_weapon";
                  }
              >;
              readonly permanentIfMaintainedFull?: true;
            }
          | {
              readonly kind: "timed";
              readonly value: {
                readonly unit: "day" | "hour" | "minute" | "round";
                readonly amount: number;
                readonly upcastTiers?: readonly [
                  {
                    readonly atSlot: number &
                      import("effect/Brand").Brand<"SpellSlotLevel">;
                    readonly amount: number;
                  },
                  ...{
                    readonly atSlot: number &
                      import("effect/Brand").Brand<"SpellSlotLevel">;
                    readonly amount: number;
                  }[],
                ];
              };
              readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                | {
                    readonly kind: "target_makes_attack_roll";
                  }
                | {
                    readonly kind: "target_deals_damage";
                  }
                | {
                    readonly kind: "target_casts_spell";
                  }
                | {
                    readonly kind: "target_dons_armor";
                  }
                | {
                    readonly kind: "target_damaged_by_caster_or_ally";
                  }
                | {
                    readonly kind: "target_takes_damage";
                  }
                | {
                    readonly kind: "caster_recasts_spell";
                  }
                | {
                    readonly kind: "caster_drops_to_0_hp";
                  }
                | {
                    readonly kind: "attached_bond_exceeds_range";
                  }
                | {
                    readonly kind: "spell_cast_again_on_connected_creature";
                  }
                | {
                    readonly kind: "area_dispersed_by_strong_wind";
                  }
                | {
                    readonly kind: "caster_lets_go_of_attached_weapon";
                  }
              >;
              readonly permanentAfter?: {
                readonly kind: "repeated_casts";
                readonly cadence: "daily";
                readonly count: number;
                readonly target: "same_target";
                readonly endsOn: readonly ["dispel", ..."dispel"[]];
              };
            }
          | {
              readonly kind: "permanent";
              readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                "dispel" | "damage"
              >;
            };
        readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
          readonly atSlot: number &
            import("effect/Brand").Brand<"SpellSlotLevel">;
          readonly duration:
            | {
                readonly kind: "instantaneous";
              }
            | {
                readonly kind: "concentration";
                readonly upTo: {
                  readonly unit: "day" | "hour" | "minute" | "round";
                  readonly amount: number;
                  readonly upcastTiers?: readonly [
                    {
                      readonly atSlot: number &
                        import("effect/Brand").Brand<"SpellSlotLevel">;
                      readonly amount: number;
                    },
                    ...{
                      readonly atSlot: number &
                        import("effect/Brand").Brand<"SpellSlotLevel">;
                      readonly amount: number;
                    }[],
                  ];
                };
                readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  | {
                      readonly kind: "target_makes_attack_roll";
                    }
                  | {
                      readonly kind: "target_deals_damage";
                    }
                  | {
                      readonly kind: "target_casts_spell";
                    }
                  | {
                      readonly kind: "target_dons_armor";
                    }
                  | {
                      readonly kind: "target_damaged_by_caster_or_ally";
                    }
                  | {
                      readonly kind: "target_takes_damage";
                    }
                  | {
                      readonly kind: "caster_recasts_spell";
                    }
                  | {
                      readonly kind: "caster_drops_to_0_hp";
                    }
                  | {
                      readonly kind: "attached_bond_exceeds_range";
                    }
                  | {
                      readonly kind: "spell_cast_again_on_connected_creature";
                    }
                  | {
                      readonly kind: "area_dispersed_by_strong_wind";
                    }
                  | {
                      readonly kind: "caster_lets_go_of_attached_weapon";
                    }
                >;
                readonly permanentIfMaintainedFull?: true;
              }
            | {
                readonly kind: "timed";
                readonly value: {
                  readonly unit: "day" | "hour" | "minute" | "round";
                  readonly amount: number;
                  readonly upcastTiers?: readonly [
                    {
                      readonly atSlot: number &
                        import("effect/Brand").Brand<"SpellSlotLevel">;
                      readonly amount: number;
                    },
                    ...{
                      readonly atSlot: number &
                        import("effect/Brand").Brand<"SpellSlotLevel">;
                      readonly amount: number;
                    }[],
                  ];
                };
                readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  | {
                      readonly kind: "target_makes_attack_roll";
                    }
                  | {
                      readonly kind: "target_deals_damage";
                    }
                  | {
                      readonly kind: "target_casts_spell";
                    }
                  | {
                      readonly kind: "target_dons_armor";
                    }
                  | {
                      readonly kind: "target_damaged_by_caster_or_ally";
                    }
                  | {
                      readonly kind: "target_takes_damage";
                    }
                  | {
                      readonly kind: "caster_recasts_spell";
                    }
                  | {
                      readonly kind: "caster_drops_to_0_hp";
                    }
                  | {
                      readonly kind: "attached_bond_exceeds_range";
                    }
                  | {
                      readonly kind: "spell_cast_again_on_connected_creature";
                    }
                  | {
                      readonly kind: "area_dispersed_by_strong_wind";
                    }
                  | {
                      readonly kind: "caster_lets_go_of_attached_weapon";
                    }
                >;
                readonly permanentAfter?: {
                  readonly kind: "repeated_casts";
                  readonly cadence: "daily";
                  readonly count: number;
                  readonly target: "same_target";
                  readonly endsOn: readonly ["dispel", ..."dispel"[]];
                };
              }
            | {
                readonly kind: "permanent";
                readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                  "dispel" | "damage"
                >;
              };
        }>;
      }
    | (
        | {
            readonly kind: "instantaneous";
          }
        | {
            readonly kind: "concentration";
            readonly upTo: {
              readonly unit: "day" | "hour" | "minute" | "round";
              readonly amount: number;
              readonly upcastTiers?: readonly [
                {
                  readonly atSlot: number &
                    import("effect/Brand").Brand<"SpellSlotLevel">;
                  readonly amount: number;
                },
                ...{
                  readonly atSlot: number &
                    import("effect/Brand").Brand<"SpellSlotLevel">;
                  readonly amount: number;
                }[],
              ];
            };
            readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              | {
                  readonly kind: "target_makes_attack_roll";
                }
              | {
                  readonly kind: "target_deals_damage";
                }
              | {
                  readonly kind: "target_casts_spell";
                }
              | {
                  readonly kind: "target_dons_armor";
                }
              | {
                  readonly kind: "target_damaged_by_caster_or_ally";
                }
              | {
                  readonly kind: "target_takes_damage";
                }
              | {
                  readonly kind: "caster_recasts_spell";
                }
              | {
                  readonly kind: "caster_drops_to_0_hp";
                }
              | {
                  readonly kind: "attached_bond_exceeds_range";
                }
              | {
                  readonly kind: "spell_cast_again_on_connected_creature";
                }
              | {
                  readonly kind: "area_dispersed_by_strong_wind";
                }
              | {
                  readonly kind: "caster_lets_go_of_attached_weapon";
                }
            >;
            readonly permanentIfMaintainedFull?: true;
          }
        | {
            readonly kind: "timed";
            readonly value: {
              readonly unit: "day" | "hour" | "minute" | "round";
              readonly amount: number;
              readonly upcastTiers?: readonly [
                {
                  readonly atSlot: number &
                    import("effect/Brand").Brand<"SpellSlotLevel">;
                  readonly amount: number;
                },
                ...{
                  readonly atSlot: number &
                    import("effect/Brand").Brand<"SpellSlotLevel">;
                  readonly amount: number;
                }[],
              ];
            };
            readonly earlyEnd?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              | {
                  readonly kind: "target_makes_attack_roll";
                }
              | {
                  readonly kind: "target_deals_damage";
                }
              | {
                  readonly kind: "target_casts_spell";
                }
              | {
                  readonly kind: "target_dons_armor";
                }
              | {
                  readonly kind: "target_damaged_by_caster_or_ally";
                }
              | {
                  readonly kind: "target_takes_damage";
                }
              | {
                  readonly kind: "caster_recasts_spell";
                }
              | {
                  readonly kind: "caster_drops_to_0_hp";
                }
              | {
                  readonly kind: "attached_bond_exceeds_range";
                }
              | {
                  readonly kind: "spell_cast_again_on_connected_creature";
                }
              | {
                  readonly kind: "area_dispersed_by_strong_wind";
                }
              | {
                  readonly kind: "caster_lets_go_of_attached_weapon";
                }
            >;
            readonly permanentAfter?: {
              readonly kind: "repeated_casts";
              readonly cadence: "daily";
              readonly count: number;
              readonly target: "same_target";
              readonly endsOn: readonly ["dispel", ..."dispel"[]];
            };
          }
        | {
            readonly kind: "permanent";
            readonly endsOn?: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              "dispel" | "damage"
            >;
          }
      ),
    unknown,
    never,
    never
  >,
  Schema.Struct<{
    readonly kind: Schema.Literal<"timed">;
    readonly value: Schema.Struct<{
      readonly kind: Schema.Literal<"half_class_level_rounded_down_hours">;
    }>;
    readonly earlyEnd: Schema.optionalKey<
      Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_makes_attack_roll">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_deals_damage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_casts_spell">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_dons_armor">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_damaged_by_caster_or_ally">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"target_takes_damage">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"caster_recasts_spell">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"caster_drops_to_0_hp">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"attached_bond_exceeds_range">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"spell_cast_again_on_connected_creature">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"area_dispersed_by_strong_wind">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"caster_lets_go_of_attached_weapon">;
            }>,
          ]
        >
      >
    >;
  }>,
];
type ClassFeatureDurationCodec = Schema.Union<
  typeof classFeatureDurationMembers
>;
export declare const ClassFeatureDurationSchema: ClassFeatureDurationCodec;
declare const resourceActivatedAbilityFields: {
  readonly condition: Schema.optionalKey<typeof EquipmentPredicateSchema>;
  readonly range: Schema.optionalKey<typeof RangeSchema>;
  readonly usageLimit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>
  >;
  readonly resource: typeof ActivationResourceSchema;
  readonly resetCadence: typeof ResetCadenceSchema;
  readonly duration: Schema.optionalKey<typeof ClassFeatureDurationSchema>;
  readonly activationCost: typeof ClassFeatureActivationCostSchema;
  readonly ongoingFeature: Schema.optionalKey<typeof ForbiddenValueSchema>;
  readonly family: Schema.Literal<"activation">;
  readonly phases: Schema.NonEmptyArray<typeof ActivationPhaseSchema>;
};
declare const ResourceActivatedAbilitySchema: Schema.Struct<
  typeof resourceActivatedAbilityFields
>;
declare const resourceOngoingFeatureAbilityFields: {
  readonly condition: Schema.optionalKey<typeof EquipmentPredicateSchema>;
  readonly range: Schema.optionalKey<typeof RangeSchema>;
  readonly usageLimit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>
  >;
  readonly resource: typeof ActivationResourceSchema;
  readonly resetCadence: typeof ResetCadenceSchema;
  readonly duration: Schema.optionalKey<typeof ForbiddenValueSchema>;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
    readonly action: Schema.optionalKey<
      Schema.Literals<
        readonly [
          "attack",
          "dash",
          "disengage",
          "dodge",
          "help",
          "hide",
          "influence",
          "magic",
          "ready",
          "search",
          "study",
          "utilize",
        ]
      >
    >;
  }>;
  readonly ongoingFeature: typeof ActivationCostOngoingFeatureSupportSchema;
  readonly family: Schema.Literal<"activation">;
  readonly phases: Schema.NonEmptyArray<typeof ActivationPhaseSchema>;
};
declare const ResourceOngoingFeatureAbilitySchema: Schema.Struct<
  typeof resourceOngoingFeatureAbilityFields
>;
declare const resourcelessOngoingFeatureAbilityFields: {
  readonly condition: Schema.optionalKey<typeof EquipmentPredicateSchema>;
  readonly range: Schema.optionalKey<typeof RangeSchema>;
  readonly usageLimit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>
  >;
  readonly resource: Schema.optionalKey<typeof ForbiddenValueSchema>;
  readonly resetCadence: Schema.optionalKey<typeof ForbiddenValueSchema>;
  readonly duration: Schema.optionalKey<typeof ForbiddenValueSchema>;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"free">;
  }>;
  readonly ongoingFeature: typeof FirstAttackRollOngoingFeatureSupportSchema;
  readonly family: Schema.Literal<"activation">;
  readonly phases: Schema.NonEmptyArray<typeof ActivationPhaseSchema>;
};
declare const ResourcelessOngoingFeatureAbilitySchema: Schema.Struct<
  typeof resourcelessOngoingFeatureAbilityFields
>;
declare class ActivatedAbilityMechanicsMembers {
  readonly resource: typeof ResourceActivatedAbilitySchema;
  readonly resourceOngoing: typeof ResourceOngoingFeatureAbilitySchema;
  readonly resourcelessOngoing: typeof ResourcelessOngoingFeatureAbilitySchema;
}
declare const activatedAbilityMechanicsMembers: ReadonlyArray<
  ActivatedAbilityMechanicsMembers[keyof ActivatedAbilityMechanicsMembers]
>;
type ActivatedAbilityMechanicsCodec = Schema.Union<
  typeof activatedAbilityMechanicsMembers
>;
export type ActivatedAbilityMechanics =
  Schema.Schema.Type<ActivatedAbilityMechanicsCodec>;
export declare const ActivatedAbilityMechanicsSchema: ActivatedAbilityMechanicsCodec;
declare const triggeredReactionAbilityMechanicsFields: {
  readonly condition: Schema.optionalKey<typeof EquipmentPredicateSchema>;
  readonly resource: typeof ActivationResourceSchema;
  readonly resetCadence: typeof ResetCadenceSchema;
  readonly duration: Schema.optionalKey<typeof ClassFeatureDurationSchema>;
  readonly usageLimit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>
  >;
  readonly family: Schema.Literal<"triggered_reaction">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"reaction">;
    readonly trigger: Schema.optionalKey<typeof ReactionTriggerSchema>;
  }>;
  readonly range: typeof RangeSchema;
  readonly interruptsTrigger: typeof Schema.Boolean;
  readonly phases: Schema.NonEmptyArray<typeof ActivationPhaseSchema>;
};
type TriggeredReactionAbilityMechanicsCodec = Schema.Struct<
  typeof triggeredReactionAbilityMechanicsFields
>;
export type TriggeredReactionAbilityMechanics =
  Schema.Schema.Type<TriggeredReactionAbilityMechanicsCodec>;
export declare const TriggeredReactionAbilityMechanicsSchema: TriggeredReactionAbilityMechanicsCodec;
declare const magicItemSpawnedCreatureMechanicsFields: {
  readonly condition: Schema.optionalKey<typeof EquipmentPredicateSchema>;
  readonly usageLimit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>
  >;
  readonly resource: typeof ActivationResourceSchema;
  readonly resetCadence: typeof ResetCadenceSchema;
  readonly duration: Schema.optionalKey<typeof ClassFeatureDurationSchema>;
  readonly creature: typeof SpawnedCreatureStatBlockSchema;
  readonly mode: Schema.optionalKey<typeof CreatureModeSchema>;
  readonly control: typeof CreatureControlSchema;
  readonly dismissal: typeof CreatureDismissalSchema;
  readonly activationCost: ClassFeatureActivationCostCodec;
  readonly family: Schema.Literal<"spawned_creature">;
  readonly range: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"self">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"touch">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"unlimited">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"point">;
        readonly feet: Schema.Union<
          readonly [
            Schema.brand<Schema.Number, "DistanceFeet">,
            Schema.Codec<
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "character";
                  readonly base: number &
                    import("effect/Brand").Brand<"DistanceFeet">;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number &
                      import("effect/Brand").Brand<"CharacterLevel">;
                    readonly value: number &
                      import("effect/Brand").Brand<"DistanceFeet">;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "class";
                  readonly base: number &
                    import("effect/Brand").Brand<"DistanceFeet">;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number &
                      import("effect/Brand").Brand<"ClassLevel">;
                    readonly value: number &
                      import("effect/Brand").Brand<"DistanceFeet">;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "proficiency_bonus";
                  readonly base: number &
                    import("effect/Brand").Brand<"DistanceFeet">;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: (2 | 3 | 4 | 5 | 6) &
                      import("effect/Brand").Brand<"ProficiencyBonus">;
                    readonly value: number &
                      import("effect/Brand").Brand<"DistanceFeet">;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "slot";
                  readonly base: number &
                    import("effect/Brand").Brand<"DistanceFeet">;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number &
                      import("effect/Brand").Brand<"SpellSlotLevel">;
                    readonly value: number &
                      import("effect/Brand").Brand<"DistanceFeet">;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "subclass";
                  readonly base: number &
                    import("effect/Brand").Brand<"DistanceFeet">;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number &
                      import("effect/Brand").Brand<"ClassLevel">;
                    readonly value: number &
                      import("effect/Brand").Brand<"DistanceFeet">;
                  }>;
                },
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "character";
                  readonly base: number;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number;
                    readonly value: number;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "class";
                  readonly base: number;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number;
                    readonly value: number;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "proficiency_bonus";
                  readonly base: number;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: 2 | 3 | 4 | 5 | 6;
                    readonly value: number;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "slot";
                  readonly base: number;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number;
                    readonly value: number;
                  }>;
                }
              | {
                  readonly kind: "threshold_tiers";
                  readonly axis: "subclass";
                  readonly base: number;
                  readonly tiers: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<{
                    readonly atLevel: number;
                    readonly value: number;
                  }>;
                },
              never,
              never
            >,
          ]
        >;
      }>,
    ]
  >;
};
type MagicItemSpawnedCreatureMechanicsCodec = Schema.Struct<
  typeof magicItemSpawnedCreatureMechanicsFields
>;
export type MagicItemSpawnedCreatureMechanics =
  Schema.Schema.Type<MagicItemSpawnedCreatureMechanicsCodec>;
export declare const MagicItemSpawnedCreatureMechanicsSchema: MagicItemSpawnedCreatureMechanicsCodec;
export type ClassFeatureActivationMechanics = ActivatedAbilityMechanics;
export declare const ClassFeatureActivationMechanicsSchema: typeof ActivatedAbilityMechanicsSchema;
declare const alternateActionCostMechanicsFields: {
  readonly from: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly actions: Schema.NonEmptyArray<
      Schema.Literals<
        readonly [
          "attack",
          "dash",
          "disengage",
          "dodge",
          "help",
          "hide",
          "influence",
          "magic",
          "ready",
          "search",
          "study",
          "utilize",
        ]
      >
    >;
  }>;
  readonly to: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
  readonly family: Schema.Literal<"alternate_action_cost">;
};
type AlternateActionCostMechanicsCodec = Schema.Struct<
  typeof alternateActionCostMechanicsFields
>;
export declare const AlternateActionCostMechanicsSchema: AlternateActionCostMechanicsCodec;
declare const classFeatureAcquisitionChoiceMechanicsFields: {
  readonly family: Schema.Literal<"class_feature_acquisition_choice">;
  readonly choiceKey: Schema.Codec<string, string, never, never>;
  readonly timing: Schema.Literal<"class_feature_acquisition">;
  readonly options: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly id: Schema.Codec<string, string, never, never>;
      readonly displayName: Schema.Codec<string, string, never, never>;
      readonly mechanics: Schema.Union<
        readonly [
          Schema.suspend<PassiveMechanicsCodec>,
          Schema.suspend<OnHitTriggerMechanicsCodec>,
          Schema.suspend<ClassCantripDamageAbilityModifierMechanicsCodec>,
          Schema.suspend<CompositeClassFeatureMechanicsCodec>,
        ]
      >;
    }>
  >;
};
type ClassFeatureAcquisitionChoiceMechanicsCodec = Schema.Struct<
  typeof classFeatureAcquisitionChoiceMechanicsFields
>;
export type ClassFeatureAcquisitionChoiceMechanics =
  Schema.Schema.Type<ClassFeatureAcquisitionChoiceMechanicsCodec>;
export declare const ClassFeatureAcquisitionChoiceMechanicsSchema: ClassFeatureAcquisitionChoiceMechanicsCodec;
export declare const ClassFeatureEffectSaveDcSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_spellcasting_spell_save_dc">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_feature_ability_save_dc">;
      readonly base: Schema.Literal<8>;
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
    }>,
  ]
>;
declare const classFeatureResourceContainerMechanicsFields: {
  readonly family: Schema.Literal<"resource_container">;
  readonly resource: ActivationResourceCodec;
  readonly resetCadence: ResetCadenceCodec;
  readonly optionSet: Schema.Struct<{
    readonly choiceKey: Schema.Codec<string, string, never, never>;
    readonly timing: Schema.Literal<"resource_use">;
    readonly initialOptions: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly id: Schema.Codec<string, string, never, never>;
        readonly displayName: Schema.Codec<string, string, never, never>;
        readonly battleExecution: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"bonus_action_unarmed_strike_sequence">;
                readonly focusPointCost: Schema.Literal<1>;
                readonly strikeCount: Schema.Literal<2>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"bonus_action_defensive_modes">;
                readonly freeAction: Schema.Literal<"disengage">;
                readonly focusPointCost: Schema.Literal<1>;
                readonly focusActions: Schema.Tuple<
                  readonly [
                    Schema.Literal<"disengage">,
                    Schema.Literal<"dodge">,
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"bonus_action_mobility_modes">;
                readonly freeAction: Schema.Literal<"dash">;
                readonly focusPointCost: Schema.Literal<1>;
                readonly focusActions: Schema.Tuple<
                  readonly [Schema.Literal<"disengage">, Schema.Literal<"dash">]
                >;
                readonly jumpDistanceMultiplier: Schema.Struct<{
                  readonly multiplier: Schema.Literal<2>;
                  readonly expires: Schema.Literal<"end_of_turn">;
                }>;
              }>,
            ]
          >
        >;
      }>
    >;
  }>;
  readonly effectSaveDc: Schema.optionalKey<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_spellcasting_spell_save_dc">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_feature_ability_save_dc">;
          readonly base: Schema.Literal<8>;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
        }>,
      ]
    >
  >;
};
type ClassFeatureResourceContainerMechanicsCodec = Schema.Struct<
  typeof classFeatureResourceContainerMechanicsFields
>;
export declare const ClassFeatureResourceContainerMechanicsSchema: ClassFeatureResourceContainerMechanicsCodec;
declare const featureChoiceMechanicsMembers: readonly [
  Schema.Struct<{
    readonly family: Schema.Literal<"feature_choice">;
    readonly choiceKey: Schema.Codec<
      "eldritch_invocations",
      "eldritch_invocations",
      never,
      never
    >;
    readonly timing: Schema.Literal<"class_feature_acquisition">;
    readonly choiceCount: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_level_additional_choices">;
          readonly initial: Schema.Number;
          readonly increases: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Number;
              readonly choose: Schema.Number;
            }>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_level_total_choices">;
          readonly levels: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Number;
              readonly total: Schema.Number;
            }>
          >;
        }>,
      ]
    >;
    readonly optionSource: Schema.Struct<{
      readonly kind: Schema.Literal<"class_feature_options">;
      readonly className: Schema.Literal<"warlock">;
      readonly optionKind: Schema.Literal<"eldritch_invocation">;
    }>;
    readonly changeOn: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"never">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly count: Schema.Number;
        }>,
      ]
    >;
    readonly constraints: Schema.optionalKey<
      Schema.Struct<{
        readonly prerequisitesRequired: Schema.Boolean;
        readonly selectionRepeatability: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"unique">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"per_option">;
              readonly default: Schema.Literal<"once">;
              readonly repeatableWhen: Schema.Struct<{
                readonly kind: Schema.Literal<"option_description_repeatable_clause">;
              }>;
            }>,
          ]
        >;
        readonly prerequisiteForKnownOptionLocksReplacement: Schema.optionalKey<Schema.Boolean>;
      }>
    >;
  }>,
];
type FeatureChoiceMechanicsCodec = Schema.Union<
  typeof featureChoiceMechanicsMembers
>;
export declare const FeatureChoiceMechanicsSchema: FeatureChoiceMechanicsCodec;
export declare const SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY: "sorcerer_metamagic_options";
export declare const SORCERER_METAMAGIC_OPTION_IDS: readonly [
  "sorcerer_careful_spell",
  "sorcerer_distant_spell",
  "sorcerer_empowered_spell",
  "sorcerer_extended_spell",
  "sorcerer_heightened_spell",
  "sorcerer_quickened_spell",
  "sorcerer_seeking_spell",
  "sorcerer_subtle_spell",
  "sorcerer_transmuted_spell",
  "sorcerer_twinned_spell",
];
export declare const SORCERER_METAMAGIC_EFFECT_KINDS: readonly [
  "saving_throw_protection",
  "spell_range_increase",
  "damage_dice_reroll",
  "duration_extension_and_concentration_save_advantage",
  "saving_throw_disadvantage",
  "action_casting_time_to_bonus_action_with_spell_turn_limit",
  "missed_spell_attack_reroll",
  "component_suppression",
  "damage_type_substitution",
  "effective_spell_level_increase_for_extra_target",
];
declare const sorcererMetamagicMechanicsFields: {
  readonly family: Schema.Literal<"metamagic_options">;
  readonly choiceKey: Schema.Codec<
    "sorcerer_metamagic_options",
    "sorcerer_metamagic_options",
    never,
    never
  >;
  readonly timing: Schema.Literal<"class_feature_acquisition">;
  readonly choiceCount: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_level_additional_choices">;
        readonly initial: Schema.Number;
        readonly increases: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Number;
            readonly choose: Schema.Number;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_level_total_choices">;
        readonly levels: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Number;
            readonly total: Schema.Number;
          }>
        >;
      }>,
    ]
  >;
  readonly changeOn: Schema.Struct<{
    readonly kind: Schema.Literal<"class_level">;
    readonly count: Schema.Literal<1>;
    readonly replacement: Schema.Literal<"one_known_option_with_one_unknown_option">;
  }>;
  readonly selectionRepeatability: Schema.Struct<{
    readonly kind: Schema.Literal<"unique">;
  }>;
  readonly spends: Schema.Struct<{
    readonly kind: Schema.Literal<"class_feature_point_pool">;
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      "sorcerer_font_of_magic",
      never,
      never
    >;
  }>;
  readonly spellUseLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"one_per_spell_unless_option_allows_stacking">;
  }>;
  readonly options: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_careful_spell",
            "sorcerer_careful_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Careful Spell",
            "Careful Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"saving_throw_protection">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_distant_spell",
            "sorcerer_distant_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Distant Spell",
            "Distant Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"spell_range_increase">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_empowered_spell",
            "sorcerer_empowered_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Empowered Spell",
            "Empowered Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literals<
            readonly ["can_combine_with_different_metamagic"]
          >;
          readonly effectKind: Schema.Literal<"damage_dice_reroll">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_extended_spell",
            "sorcerer_extended_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Extended Spell",
            "Extended Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"duration_extension_and_concentration_save_advantage">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_heightened_spell",
            "sorcerer_heightened_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Heightened Spell",
            "Heightened Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<2>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"saving_throw_disadvantage">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_quickened_spell",
            "sorcerer_quickened_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Quickened Spell",
            "Quickened Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<2>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"action_casting_time_to_bonus_action_with_spell_turn_limit">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_seeking_spell",
            "sorcerer_seeking_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Seeking Spell",
            "Seeking Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literals<
            readonly ["can_combine_with_different_metamagic"]
          >;
          readonly effectKind: Schema.Literal<"missed_spell_attack_reroll">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_subtle_spell",
            "sorcerer_subtle_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Subtle Spell",
            "Subtle Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"component_suppression">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_transmuted_spell",
            "sorcerer_transmuted_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Transmuted Spell",
            "Transmuted Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"damage_type_substitution">;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<
            "sorcerer_twinned_spell",
            "sorcerer_twinned_spell",
            never,
            never
          >;
          readonly displayName: Schema.Codec<
            "Twinned Spell",
            "Twinned Spell",
            never,
            never
          >;
          readonly sorceryPointCost: Schema.Literal<1>;
          readonly stackingMode: Schema.Literal<"one_per_spell">;
          readonly effectKind: Schema.Literal<"effective_spell_level_increase_for_extra_target">;
        }>,
      ]
    >
  >;
};
type SorcererMetamagicMechanicsCodec = Schema.Struct<
  typeof sorcererMetamagicMechanicsFields
>;
export declare const SorcererMetamagicMechanicsSchema: SorcererMetamagicMechanicsCodec;
declare const classSpellcastingProjectionMechanicsFields: {
  readonly family: Schema.Literal<"class_spellcasting_projection">;
  readonly source: Schema.Literal<"class_record_spellcasting">;
  readonly spellcastingKind: Schema.Literal<"pact_magic_spellcasting_creation">;
};
type ClassSpellcastingProjectionMechanicsCodec = Schema.Struct<
  typeof classSpellcastingProjectionMechanicsFields
>;
export declare const ClassSpellcastingProjectionMechanicsSchema: ClassSpellcastingProjectionMechanicsCodec;
declare const druidWildCompanionSpellCastMechanicsFields: {
  readonly family: Schema.Literal<"druid_wild_companion_spell_cast">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literal<"magic">;
  }>;
  readonly spellId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    "find_familiar",
    never,
    never
  >;
  readonly spendOptions: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"spell_slot">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"one_class_feature_use">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            "druid_wild_shape",
            never,
            never
          >;
        }>,
      ]
    >
  >;
  readonly componentOverride: Schema.Struct<{
    readonly material: Schema.Literal<"not_required">;
  }>;
  readonly spellModeOverride: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed_creature_type_mode_option">;
    readonly optionId: Schema.Codec<"fey", "fey", never, never>;
  }>;
  readonly familiarDismissal: Schema.Struct<{
    readonly kind: Schema.Literal<"caster_finishes_long_rest">;
  }>;
};
type DruidWildCompanionSpellCastMechanicsCodec = Schema.Struct<
  typeof druidWildCompanionSpellCastMechanicsFields
>;
export declare const DruidWildCompanionSpellCastMechanicsSchema: DruidWildCompanionSpellCastMechanicsCodec;
/**
 * Adds an ability modifier to the damage a class's cantrips deal (SRD 5.2.1
 * classes.md: Potent Spellcasting, a Blessed Strikes and Elemental Fury
 * option).
 */
declare const classCantripDamageAbilityModifierMechanicsFields: {
  readonly family: Schema.Literal<"class_cantrip_damage_ability_modifier">;
  readonly cantripSourceClassName: Schema.Literals<
    readonly [
      "barbarian",
      "bard",
      "cleric",
      "druid",
      "fighter",
      "monk",
      "paladin",
      "ranger",
      "rogue",
      "sorcerer",
      "warlock",
      "wizard",
    ]
  >;
  readonly ability: Schema.Literals<
    readonly ["str", "dex", "con", "int", "wis", "cha"]
  >;
  readonly improvement: Schema.optionalKey<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"cantrip_range_increase">;
          readonly atClassLevel: Schema.brand<
            Schema.Finite,
            "CharacterClassLevel"
          >;
          readonly minimumRangeFeet: Schema.Literal<10>;
          readonly rangeIncreaseFeet: Schema.Literal<300>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"cantrip_damage_temporary_hit_points">;
          readonly atClassLevel: Schema.brand<
            Schema.Finite,
            "CharacterClassLevel"
          >;
          readonly recipientRangeFeet: Schema.Literal<60>;
          readonly abilityModifierMultiplier: Schema.Literal<2>;
        }>,
      ]
    >
  >;
};
type ClassCantripDamageAbilityModifierMechanicsCodec = Schema.Struct<
  typeof classCantripDamageAbilityModifierMechanicsFields
>;
export declare const ClassCantripDamageAbilityModifierMechanicsSchema: ClassCantripDamageAbilityModifierMechanicsCodec;
/**
 * The spells whose damage rolls a spell damage roll ability modifier applies
 * to: a class's spells of one school (SRD 5.2.1 classes.md: Empowered
 * Evocation), or any spell that deals one damage type (Elemental Affinity).
 */
export declare const SpellDamageRollAbilityModifierSpellFilterSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_spell_school">;
      readonly spellSourceClassName: Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >;
      readonly school: Schema.Literals<
        readonly [
          "abjuration",
          "conjuration",
          "divination",
          "enchantment",
          "evocation",
          "illusion",
          "necromancy",
          "transmutation",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"deals_damage_type">;
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
  ]
>;
/**
 * When the caster casts a spell the filter admits, they can add an ability
 * modifier to one damage roll of that spell (SRD 5.2.1 classes.md: Empowered
 * Evocation, Elemental Affinity).
 */
declare const spellDamageRollAbilityModifierMechanicsFields: {
  readonly family: Schema.Literal<"spell_damage_roll_ability_modifier">;
  readonly spellFilter: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_spell_school">;
        readonly spellSourceClassName: Schema.Literals<
          readonly [
            "barbarian",
            "bard",
            "cleric",
            "druid",
            "fighter",
            "monk",
            "paladin",
            "ranger",
            "rogue",
            "sorcerer",
            "warlock",
            "wizard",
          ]
        >;
        readonly school: Schema.Literals<
          readonly [
            "abjuration",
            "conjuration",
            "divination",
            "enchantment",
            "evocation",
            "illusion",
            "necromancy",
            "transmutation",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"deals_damage_type">;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>,
    ]
  >;
  readonly ability: Schema.Literals<
    readonly ["str", "dex", "con", "int", "wis", "cha"]
  >;
  readonly damageRollCount: Schema.Literal<1>;
};
type SpellDamageRollAbilityModifierMechanicsCodec = Schema.Struct<
  typeof spellDamageRollAbilityModifierMechanicsFields
>;
export declare const SpellDamageRollAbilityModifierMechanicsSchema: SpellDamageRollAbilityModifierMechanicsCodec;
declare const classFeatureComponentMechanicsMembers: readonly [
  Schema.Struct<{
    readonly family: Schema.Literal<"rest_triggered_exhaustion_reduction">;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"finish_rest">;
      readonly rest: Schema.Literals<readonly ["short", "long"]>;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"decrease_exhaustion">;
      readonly levels: Schema.Literal<1>;
    }>;
  }>,
  Schema.suspend<PassiveMechanicsCodec>,
  ActivatedAbilityMechanicsCodec,
  AlternateActionCostMechanicsCodec,
  Schema.suspend<OnHitTriggerMechanicsCodec>,
  Schema.suspend<SaveDamageReplacementMechanicsCodec>,
  Schema.suspend<ReactionRollOrDamageReductionMechanicsCodec>,
  SpellDamageRollAbilityModifierMechanicsCodec,
];
type ClassFeatureComponentMechanicsCodec = Schema.Union<
  typeof classFeatureComponentMechanicsMembers
>;
export type ClassFeatureComponentMechanics =
  Schema.Schema.Type<ClassFeatureComponentMechanicsCodec>;
export declare const ClassFeatureComponentMechanicsSchema: ClassFeatureComponentMechanicsCodec;
declare const compositeClassFeatureMechanicsFields: {
  readonly family: Schema.Literal<"composite">;
  readonly parts: Schema.NonEmptyArray<ClassFeatureComponentMechanicsCodec>;
};
type CompositeClassFeatureMechanicsCodec = Schema.Struct<
  typeof compositeClassFeatureMechanicsFields
>;
export type CompositeClassFeatureMechanics =
  Schema.Schema.Type<CompositeClassFeatureMechanicsCodec>;
export declare const CompositeClassFeatureMechanicsSchema: CompositeClassFeatureMechanicsCodec;
declare const spellbookRitualAccessMechanicsFields: {
  readonly family: Schema.Literal<"spellbook_ritual_access">;
  readonly source: Schema.Literal<"spellbook">;
  readonly preparationRequirement: Schema.Literal<"not_prepared">;
};
type SpellbookRitualAccessMechanicsCodec = Schema.Struct<
  typeof spellbookRitualAccessMechanicsFields
>;
export declare const SpellbookRitualAccessMechanicsSchema: SpellbookRitualAccessMechanicsCodec;
/** A use limit that lasts until the named rest is finished. */
export declare const RestUseLimitSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"once_until_rest_finished">;
  readonly rest: Schema.Literal<"long">;
}>;
/** A cap of half the owning class's level, rounded as the record says. */
declare const HalfClassLevelCapSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"half_class_level_rounded_down">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"half_class_level_rounded_up">;
    }>,
  ]
>;
export type HalfClassLevelCap = Schema.Schema.Type<
  typeof HalfClassLevelCapSchema
>;
/** What a recovery gives back. */
export declare const ResourceRecoveryAmountSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"all_expended_uses">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"expended_points_up_to">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly cap: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"half_class_level_rounded_down">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"half_class_level_rounded_up">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"expended_spell_slots_by_combined_level">;
      readonly combinedLevelCap: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"half_class_level_rounded_down">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"half_class_level_rounded_up">;
          }>,
        ]
      >;
      readonly maximumSlotLevelExclusive: Schema.Literal<6>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"expended_pact_slots_up_to">;
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"half_maximum_rounded_up">;
      }>;
      readonly recoverAllAtClassLevel: Schema.optionalKey<
        Schema.brand<Schema.Finite, "CharacterClassLevel">
      >;
    }>,
  ]
>;
export type ResourceRecoveryAmount = Schema.Schema.Type<
  typeof ResourceRecoveryAmountSchema
>;
/**
 * One feature-owned recovery of an expended resource, read from the record:
 * when it is offered, whether the character may decline it, what it gives
 * back, and how often it can be used.
 */
export declare const ResourceRecoverySchema: Schema.Struct<{
  readonly when: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"finish_rest">;
        readonly rest: Schema.Literals<readonly ["short", "long"]>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"roll_initiative">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"activation">;
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"one_minute_rite">;
        }>;
      }>,
    ]
  >;
  readonly optional: Schema.Boolean;
  readonly recovers: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_expended_uses">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"expended_points_up_to">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly cap: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"half_class_level_rounded_down">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"half_class_level_rounded_up">;
            }>,
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"expended_spell_slots_by_combined_level">;
        readonly combinedLevelCap: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"half_class_level_rounded_down">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"half_class_level_rounded_up">;
            }>,
          ]
        >;
        readonly maximumSlotLevelExclusive: Schema.Literal<6>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"expended_pact_slots_up_to">;
        readonly cap: Schema.Struct<{
          readonly kind: Schema.Literal<"half_maximum_rounded_up">;
        }>;
        readonly recoverAllAtClassLevel: Schema.optionalKey<
          Schema.brand<Schema.Finite, "CharacterClassLevel">
        >;
      }>,
    ]
  >;
  readonly limit: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"once_until_rest_finished">;
      readonly rest: Schema.Literal<"long">;
    }>
  >;
}>;
export type ResourceRecovery = Schema.Schema.Type<
  typeof ResourceRecoverySchema
>;
declare const circleSpellRecoveryMechanicsFields: {
  readonly family: Schema.Literal<"circle_spell_recovery">;
  readonly recovery: Schema.Struct<{
    readonly when: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"finish_rest">;
          readonly rest: Schema.Literals<readonly ["short", "long"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"roll_initiative">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"activation">;
          readonly activationCost: Schema.Struct<{
            readonly kind: Schema.Literal<"one_minute_rite">;
          }>;
        }>,
      ]
    >;
    readonly optional: Schema.Boolean;
    readonly recovers: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_expended_uses">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_points_up_to">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly cap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_spell_slots_by_combined_level">;
          readonly combinedLevelCap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
          readonly maximumSlotLevelExclusive: Schema.Literal<6>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_pact_slots_up_to">;
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"half_maximum_rounded_up">;
          }>;
          readonly recoverAllAtClassLevel: Schema.optionalKey<
            Schema.brand<Schema.Finite, "CharacterClassLevel">
          >;
        }>,
      ]
    >;
    readonly limit: Schema.optionalKey<
      Schema.Struct<{
        readonly kind: Schema.Literal<"once_until_rest_finished">;
        readonly rest: Schema.Literal<"long">;
      }>
    >;
  }>;
  readonly preparedSpellFreeCast: Schema.Struct<{
    readonly sourceUnitId: Schema.Codec<
      "druid_circle_of_the_land_spells" &
        import("effect/Brand").Brand<"UnitId">,
      "druid_circle_of_the_land_spells",
      never,
      never
    >;
    readonly minimumSpellLevel: Schema.Literal<1>;
    readonly resource: Schema.Struct<{
      readonly kind: Schema.Literal<"use_count">;
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly uses: Schema.Literal<1>;
      }>;
    }>;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>;
  }>;
};
type CircleSpellRecoveryMechanicsCodec = Schema.Struct<
  typeof circleSpellRecoveryMechanicsFields
>;
declare const wizardSpellbookLearningMechanicsFields: {
  readonly family: Schema.Literal<"wizard_spellbook_learning">;
  readonly spellbookSource: Schema.Struct<{
    readonly kind: Schema.Literal<"class_spellcasting_spellbook">;
    readonly className: Schema.Literal<"wizard">;
  }>;
  readonly grants: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly timing: Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_acquisition">;
          }>;
          readonly choiceCount: Schema.Literal<2>;
          readonly eligibility: Schema.Struct<{
            readonly className: Schema.Literal<"wizard">;
            readonly school: Schema.Literals<
              readonly [
                "abjuration",
                "conjuration",
                "divination",
                "enchantment",
                "evocation",
                "illusion",
                "necromancy",
                "transmutation",
              ]
            >;
            readonly maximumSpellLevel: Schema.Literal<2>;
          }>;
        }>,
        Schema.Struct<{
          readonly timing: Schema.Struct<{
            readonly kind: Schema.Literal<"new_spell_slot_level_access">;
            readonly className: Schema.Literal<"wizard">;
          }>;
          readonly choiceCount: Schema.Literal<1>;
          readonly eligibility: Schema.Struct<{
            readonly className: Schema.Literal<"wizard">;
            readonly school: Schema.Literals<
              readonly [
                "abjuration",
                "conjuration",
                "divination",
                "enchantment",
                "evocation",
                "illusion",
                "necromancy",
                "transmutation",
              ]
            >;
            readonly maximumSpellLevel: Schema.Struct<{
              readonly kind: Schema.Literal<"available_spell_slot_level">;
            }>;
          }>;
        }>,
      ]
    >
  >;
};
type WizardSpellbookLearningMechanicsCodec = Schema.Struct<
  typeof wizardSpellbookLearningMechanicsFields
>;
export declare const WizardSpellbookLearningMechanicsSchema: WizardSpellbookLearningMechanicsCodec;
declare const failedAbilityCheckResourceBoostMechanicsFields: {
  readonly family: Schema.Literal<"failed_ability_check_resource_boost">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"failed_ability_check">;
  }>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>;
  readonly bonus: Schema.Struct<{
    readonly kind: Schema.Literal<"dice">;
    readonly expr: Schema.Struct<{
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<10>;
    }>;
  }>;
  readonly refundSpendOnStillFailed: Schema.Literal<true>;
};
type FailedAbilityCheckResourceBoostMechanicsCodec = Schema.Struct<
  typeof failedAbilityCheckResourceBoostMechanicsFields
>;
export declare const FailedAbilityCheckResourceBoostMechanicsSchema: FailedAbilityCheckResourceBoostMechanicsCodec;
/** The D20 Tests a D20 Test feature die may add to. */
export declare const D20_TEST_FEATURE_DIE_TESTS: readonly [
  "ability_check",
  "saving_throw",
];
/**
 * Which rolls a D20 Test feature die is offered on: only a roll that fails
 * (`failed_d20_test`), or any roll once it is seen (`d20_test`).
 */
export declare const D20_TEST_FEATURE_DIE_TRIGGER_KINDS: readonly [
  "failed_d20_test",
  "d20_test",
];
declare const d20TestFeatureDieMechanicsFields: {
  readonly family: Schema.Literal<"d20_test_feature_die">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literals<readonly ["failed_d20_test", "d20_test"]>;
    readonly tests: Schema.NonEmptyArray<
      Schema.Literals<readonly ["ability_check", "saving_throw"]>
    >;
  }>;
  readonly spends: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"linked_resource_use">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"own_use">;
        readonly resource: Schema.Struct<{
          readonly kind: Schema.Literal<"use_count">;
          readonly cap: Schema.Union<
            readonly [
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"fixed">;
                    readonly uses: Schema.Finite;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"threshold_tiers">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Finite;
                    readonly tiers: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly atLevel: Schema.Finite;
                        readonly value: Schema.Finite;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"linear_per_level">;
                    readonly axis: Schema.Literals<
                      readonly [
                        "proficiency_bonus",
                        "character",
                        "class",
                        "slot",
                        "subclass",
                      ]
                    >;
                    readonly base: Schema.Finite;
                    readonly perLevel: Schema.Finite;
                    readonly startingAtLevel: Schema.Finite;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"proficiency_bonus">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"ability_modifier">;
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly minimum: Schema.optionalKey<Schema.Finite>;
                  }>,
                ]
              >,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unlimited">;
              }>,
            ]
          >;
        }>;
        readonly resetCadence: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"short_or_long_rest">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"short_rest">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"partial_short_full_long">;
              readonly shortRestRefill: Schema.Finite;
            }>,
          ]
        >;
      }>,
    ]
  >;
  readonly bonus: Schema.Struct<{
    readonly kind: Schema.Literal<"dice">;
    readonly expr: Schema.Struct<{
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<10>;
    }>;
  }>;
  readonly refundSpendOnStillFailed: Schema.Boolean;
};
type D20TestFeatureDieMechanicsCodec = Schema.Struct<
  typeof d20TestFeatureDieMechanicsFields
>;
export declare const D20TestFeatureDieMechanicsSchema: D20TestFeatureDieMechanicsCodec;
export declare const OngoingFeatureActivationMovementRiderMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"ongoing_feature_activation_movement_rider">;
  readonly activatesWith: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>;
  readonly movement: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly maximum: Schema.Literal<"half_current_speed">;
    readonly opportunityAttacks: Schema.Literal<"ordinary">;
  }>;
}>;
export declare const BonusActionHealingMovementRiderMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"bonus_action_healing_movement_rider">;
  readonly activatesWith: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>;
  readonly movement: Schema.Struct<{
    readonly optional: Schema.Literal<true>;
    readonly maximum: Schema.Literal<"half_current_speed">;
    readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
  }>;
}>;
declare const monkInitiativeFocusRecoveryMechanicsFields: {
  readonly family: Schema.Literal<"initiative_focus_recovery">;
  readonly recovery: Schema.Struct<{
    readonly when: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"finish_rest">;
          readonly rest: Schema.Literals<readonly ["short", "long"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"roll_initiative">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"activation">;
          readonly activationCost: Schema.Struct<{
            readonly kind: Schema.Literal<"one_minute_rite">;
          }>;
        }>,
      ]
    >;
    readonly optional: Schema.Boolean;
    readonly recovers: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_expended_uses">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_points_up_to">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly cap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_spell_slots_by_combined_level">;
          readonly combinedLevelCap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
          readonly maximumSlotLevelExclusive: Schema.Literal<6>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_pact_slots_up_to">;
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"half_maximum_rounded_up">;
          }>;
          readonly recoverAllAtClassLevel: Schema.optionalKey<
            Schema.brand<Schema.Finite, "CharacterClassLevel">
          >;
        }>,
      ]
    >;
    readonly limit: Schema.optionalKey<
      Schema.Struct<{
        readonly kind: Schema.Literal<"once_until_rest_finished">;
        readonly rest: Schema.Literal<"long">;
      }>
    >;
  }>;
  /** Healing gained when the recovery is used. */
  readonly healing: Schema.Struct<{
    readonly kind: Schema.Literal<"heal_hp">;
    readonly target: Schema.Literal<"self">;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"monk_martial_arts_die_plus_monk_level">;
      readonly martialArtsUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        "monk_martial_arts",
        never,
        never
      >;
    }>;
  }>;
};
type MonkInitiativeFocusRecoveryMechanicsCodec = Schema.Struct<
  typeof monkInitiativeFocusRecoveryMechanicsFields
>;
export declare const MonkInitiativeFocusRecoveryMechanicsSchema: MonkInitiativeFocusRecoveryMechanicsCodec;
declare const martialArtsSelfHealingMechanicsFields: {
  readonly family: Schema.Literal<"martial_arts_self_healing">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
  readonly resource: Schema.Struct<{
    readonly kind: Schema.Literal<"use_count">;
    readonly cap: Schema.Struct<{
      readonly kind: Schema.Literal<"ability_modifier">;
      readonly ability: Schema.Literal<"wis">;
      readonly minimum: Schema.Literal<1>;
    }>;
  }>;
  readonly resetCadence: Schema.Struct<{
    readonly kind: Schema.Literal<"long_rest">;
  }>;
  readonly healing: Schema.Struct<{
    readonly kind: Schema.Literal<"heal_hp">;
    readonly target: Schema.Literal<"self">;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"martial_arts_die_plus_ability_modifier">;
      readonly ability: Schema.Literal<"wis">;
      readonly minimum: Schema.Literal<1>;
    }>;
  }>;
};
type MartialArtsSelfHealingMechanicsCodec = Schema.Struct<
  typeof martialArtsSelfHealingMechanicsFields
>;
declare const spellSlotHealingModifierMechanicsFields: {
  readonly family: Schema.Literal<"spell_slot_healing_modifier">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"caster_spell_slot_restores_hit_points">;
    readonly timing: Schema.Literal<"turn_spell_is_cast">;
  }>;
  readonly appliesTo: Schema.Literal<"each_creature_healed_by_spell">;
  readonly bonus: Schema.Struct<{
    readonly kind: Schema.Literal<"flat_plus_spell_slot_level">;
    readonly flat: Schema.Literal<2>;
  }>;
};
type SpellSlotHealingModifierMechanicsCodec = Schema.Struct<
  typeof spellSlotHealingModifierMechanicsFields
>;
export declare const SpellSlotHealingModifierMechanicsSchema: SpellSlotHealingModifierMechanicsCodec;
declare const spellSlotHealingCasterRecoveryMechanicsFields: {
  readonly family: Schema.Literal<"spell_slot_healing_caster_recovery">;
  readonly amount: Schema.Struct<{
    readonly kind: Schema.Literal<"flat_plus_spell_slot_level">;
    readonly flat: Schema.Literal<2>;
  }>;
};
type SpellSlotHealingCasterRecoveryMechanicsCodec = Schema.Struct<
  typeof spellSlotHealingCasterRecoveryMechanicsFields
>;
declare const magicActionHealingPoolMechanicsFields: {
  readonly family: Schema.Literal<"magic_action_healing_pool">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literal<"magic">;
  }>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly amount: Schema.Number;
  }>;
  readonly range: Schema.Struct<{
    readonly kind: Schema.Literal<"point">;
    readonly feet: Schema.Literal<30>;
  }>;
  readonly targetSelection: Schema.Struct<{
    readonly mode: Schema.Literal<"any_number">;
    readonly targetKinds: Schema.Tuple<readonly [Schema.Literal<"creature">]>;
    readonly stateFilter: Schema.Tuple<readonly [Schema.Literal<"bloodied">]>;
    readonly includesSelf: Schema.Literal<true>;
  }>;
  readonly pool: Schema.Struct<{
    readonly kind: Schema.Literal<"class_level_multiplier">;
    readonly multiplier: Schema.Literal<5>;
  }>;
  readonly perTargetCap: Schema.Literal<"half_hit_point_maximum">;
};
type MagicActionHealingPoolMechanicsCodec = Schema.Struct<
  typeof magicActionHealingPoolMechanicsFields
>;
export declare const MagicActionHealingPoolMechanicsSchema: MagicActionHealingPoolMechanicsCodec;
declare const magicActionAreaSaveDamageHealingMechanicsFields: {
  readonly family: Schema.Literal<"magic_action_area_save_damage_healing">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literal<"magic">;
  }>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly amount: Schema.Number;
  }>;
  readonly area: Schema.Struct<{
    readonly origin: Schema.Struct<{
      readonly kind: Schema.Literal<"point_within_range">;
      readonly rangeFeet: Schema.Literal<60>;
    }>;
    readonly shape: Schema.Struct<{
      readonly kind: Schema.Literal<"sphere">;
      readonly radiusFeet: Schema.Literal<10>;
    }>;
  }>;
  readonly save: Schema.Struct<{
    readonly ability: Schema.Literal<"con">;
    readonly dc: Schema.Struct<{
      readonly kind: Schema.Literal<"class_spellcasting_spell_save_dc">;
    }>;
  }>;
  readonly damage: Schema.Struct<{
    readonly targetSelection: Schema.Struct<{
      readonly mode: Schema.Literal<"creatures_of_your_choice_in_area">;
    }>;
    readonly damageType: Schema.Literal<"necrotic">;
    readonly amount: Schema.suspend<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly override: Schema.Struct<{
                  readonly dice: Schema.optionalKey<Schema.Finite>;
                  readonly dieSize: Schema.optionalKey<Schema.Finite>;
                  readonly flat: Schema.optionalKey<Schema.Finite>;
                }>;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linear_per_level">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perLevel: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly startingAtLevel: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly baseDice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly dice: Schema.Finite;
              }>
            >;
            readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"proficiency_bonus">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent_linear">;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perResource: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly maximum: Schema.optionalKey<
              Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linked">;
            readonly link: Schema.Struct<{
              readonly kind: Schema.Literals<
                readonly ["damage_taken", "damage_dealt"]
              >;
              readonly scale: Schema.Literals<readonly ["full", "half"]>;
            }>;
          }>,
        ]
      >
    >;
    readonly onSuccess: Schema.Literal<"half_damage">;
  }>;
  readonly healing: Schema.Struct<{
    readonly targetSelection: Schema.Struct<{
      readonly mode: Schema.Literal<"one_creature_of_your_choice_in_area">;
    }>;
    readonly amount: Schema.suspend<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly override: Schema.Struct<{
                  readonly dice: Schema.optionalKey<Schema.Finite>;
                  readonly dieSize: Schema.optionalKey<Schema.Finite>;
                  readonly flat: Schema.optionalKey<Schema.Finite>;
                }>;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linear_per_level">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perLevel: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly startingAtLevel: Schema.Finite;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"threshold_tiers_exploding_max_die">;
            readonly axis: Schema.Literals<
              readonly [
                "proficiency_bonus",
                "character",
                "class",
                "slot",
                "subclass",
              ]
            >;
            readonly baseDice: Schema.Finite;
            readonly dieSize: Schema.Finite;
            readonly tiers: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Finite;
                readonly dice: Schema.Finite;
              }>
            >;
            readonly maxAdditionalDice: Schema.Literal<"spellcasting_ability_modifier">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"proficiency_bonus">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"resource_spent_linear">;
            readonly base: Schema.Struct<{
              readonly dice: Schema.Finite;
              readonly dieSize: Schema.Finite;
              readonly flat: Schema.optionalKey<Schema.Finite>;
              readonly spellcastingMod: Schema.optionalKey<
                Schema.Literal<true>
              >;
              readonly abilityModifier: Schema.optionalKey<
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >
              >;
            }>;
            readonly perResource: Schema.Struct<{
              readonly dice: Schema.optionalKey<Schema.Finite>;
              readonly dieSize: Schema.optionalKey<Schema.Finite>;
              readonly flat: Schema.optionalKey<Schema.Finite>;
            }>;
            readonly maximum: Schema.optionalKey<
              Schema.Struct<{
                readonly dice: Schema.Finite;
                readonly dieSize: Schema.Finite;
                readonly flat: Schema.optionalKey<Schema.Finite>;
                readonly spellcastingMod: Schema.optionalKey<
                  Schema.Literal<true>
                >;
                readonly abilityModifier: Schema.optionalKey<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"linked">;
            readonly link: Schema.Struct<{
              readonly kind: Schema.Literals<
                readonly ["damage_taken", "damage_dealt"]
              >;
              readonly scale: Schema.Literals<readonly ["full", "half"]>;
            }>;
          }>,
        ]
      >
    >;
  }>;
};
type MagicActionAreaSaveDamageHealingMechanicsCodec = Schema.Struct<
  typeof magicActionAreaSaveDamageHealingMechanicsFields
>;
export declare const MagicActionAreaSaveDamageHealingMechanicsSchema: MagicActionAreaSaveDamageHealingMechanicsCodec;
declare const enemyZeroHitPointTemporaryHitPointsMechanicsFields: {
  readonly family: Schema.Literal<"enemy_zero_hit_point_temporary_hit_points">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"enemy_reduced_to_zero_hit_points">;
    readonly bySelf: Schema.Literal<true>;
    readonly byOtherWithinFeet: Schema.Literal<10>;
  }>;
  readonly amount: Schema.Struct<{
    readonly kind: Schema.Literal<"ability_modifier_plus_class_level">;
    readonly ability: Schema.Literal<"cha">;
    readonly minimum: Schema.Literal<1>;
  }>;
};
type EnemyZeroHitPointTemporaryHitPointsMechanicsCodec = Schema.Struct<
  typeof enemyZeroHitPointTemporaryHitPointsMechanicsFields
>;
export declare const EnemyZeroHitPointTemporaryHitPointsMechanicsSchema: EnemyZeroHitPointTemporaryHitPointsMechanicsCodec;
declare const bonusActionDelegatedStandardActionsMechanicsFields: {
  readonly family: Schema.Literal<"bonus_action_delegated_standard_actions">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
  readonly sleightOfHand: Schema.Struct<{
    readonly abilityCheck: Schema.Struct<{
      readonly ability: Schema.Literal<"dex">;
      readonly skill: Schema.Literal<"sleight_of_hand">;
    }>;
    readonly operations: Schema.Tuple<
      readonly [
        Schema.Literal<"pick_lock_with_thieves_tools">,
        Schema.Literal<"disarm_trap_with_thieves_tools">,
        Schema.Literal<"pick_pocket">,
      ]
    >;
  }>;
  readonly objectUse: Schema.Struct<{
    readonly actions: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly action: Schema.Literal<"utilize">;
        }>,
        Schema.Struct<{
          readonly action: Schema.Literal<"magic">;
          readonly restrictedTo: Schema.Literal<"magic_item_requires_magic_action">;
        }>,
      ]
    >;
  }>;
};
type BonusActionDelegatedStandardActionsMechanicsCodec = Schema.Struct<
  typeof bonusActionDelegatedStandardActionsMechanicsFields
>;
export declare const BonusActionDelegatedStandardActionsMechanicsSchema: BonusActionDelegatedStandardActionsMechanicsCodec;
declare const remarkableAthleteMechanicsFields: {
  readonly family: Schema.Literal<"remarkable_athlete">;
  readonly initiative: Schema.Struct<{
    readonly kind: Schema.Literal<"roll_advantage">;
    readonly roll: Schema.Literal<"initiative">;
  }>;
  readonly abilityCheck: Schema.Struct<{
    readonly kind: Schema.Literal<"roll_advantage">;
    readonly ability: Schema.Literal<"str">;
    readonly skill: Schema.Literal<"athletics">;
  }>;
  readonly criticalHitMovement: Schema.Struct<{
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"critical_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly timing: Schema.Literal<"immediately_after_trigger">;
    readonly distance: Schema.Struct<{
      readonly kind: Schema.Literal<"half_speed">;
    }>;
    readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
  }>;
};
type RemarkableAthleteMechanicsCodec = Schema.Struct<
  typeof remarkableAthleteMechanicsFields
>;
export declare const RemarkableAthleteMechanicsSchema: RemarkableAthleteMechanicsCodec;
declare const openHandTechniqueMechanicsFields: {
  readonly family: Schema.Literal<"open_hand_technique">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly optional: Schema.Literal<true>;
  readonly effectSaveDc: Schema.Struct<{
    readonly kind: Schema.Literal<"class_feature_ability_save_dc">;
    readonly base: Schema.Literal<8>;
    readonly ability: Schema.Literal<"wis">;
  }>;
  readonly choices: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<"addle", "addle", never, never>;
        readonly effect: Schema.Struct<{
          readonly kind: Schema.Literal<"deny_opportunity_attacks">;
          readonly expires: Schema.Literal<"start_of_target_next_turn">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"push", "push", never, never>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"str">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"push_away">;
          readonly distanceFeet: Schema.Literal<15>;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"topple", "topple", never, never>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"apply_condition">;
          readonly condition: Schema.Literal<"prone">;
        }>;
      }>,
    ]
  >;
};
type OpenHandTechniqueMechanicsCodec = Schema.Struct<
  typeof openHandTechniqueMechanicsFields
>;
export declare const OpenHandTechniqueMechanicsSchema: OpenHandTechniqueMechanicsCodec;
declare const stunningStrikeMechanicsFields: {
  readonly family: Schema.Literal<"stunning_strike">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
  readonly optional: Schema.Literal<true>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      "monk_monks_focus" & import("effect/Brand").Brand<"UnitId">,
      "monk_monks_focus",
      never,
      never
    >;
    readonly amount: Schema.Literal<1>;
  }>;
  readonly savingThrow: Schema.Struct<{
    readonly ability: Schema.Literal<"con">;
  }>;
  readonly onFail: Schema.Struct<{
    readonly kind: Schema.Literal<"apply_condition">;
    readonly condition: Schema.Literal<"stunned">;
    readonly expires: Schema.Literal<"start_of_source_next_turn">;
  }>;
  readonly onSuccess: Schema.Struct<{
    readonly speed: Schema.Struct<{
      readonly kind: Schema.Literal<"halve">;
      readonly expires: Schema.Literal<"start_of_source_next_turn">;
    }>;
    readonly attackRoll: Schema.Struct<{
      readonly mode: Schema.Literal<"advantage">;
      readonly appliesTo: Schema.Literals<
        readonly ["next_attack_roll_against_target_before_expiration"]
      >;
    }>;
  }>;
};
type StunningStrikeMechanicsCodec = Schema.Struct<
  typeof stunningStrikeMechanicsFields
>;
export declare const StunningStrikeMechanicsSchema: StunningStrikeMechanicsCodec;
export declare const CUNNING_STRIKE_OPTION_SELECTION_IDS: readonly [
  "poison",
  "trip",
  "withdraw",
];
declare const cunningStrikeMechanicsFields: {
  readonly family: Schema.Literal<"cunning_strike">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"deal_sneak_attack_damage">;
    readonly sourceUnitId: Schema.Codec<
      "rogue_sneak_attack" & import("effect/Brand").Brand<"UnitId">,
      "rogue_sneak_attack",
      never,
      never
    >;
  }>;
  readonly choice: Schema.Struct<{
    readonly kind: Schema.Literal<"choose_one">;
    readonly maxOptions: Schema.Literal<1>;
  }>;
  readonly effectSaveDc: Schema.Struct<{
    readonly kind: Schema.Literal<"class_feature_ability_save_dc">;
    readonly base: Schema.Literal<8>;
    readonly ability: Schema.Literal<"dex">;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<"poison", "poison", never, never>;
        readonly cost: Schema.Struct<{
          readonly kind: Schema.Literal<"sneak_attack_damage_dice">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<6>;
        }>;
        readonly requires: Schema.Struct<{
          readonly kind: Schema.Literal<"equipment_on_person">;
          readonly equipment: Schema.Struct<{
            readonly kind: Schema.Literal<"tool">;
            readonly toolId: Schema.Codec<
              "poisoners_kit",
              "poisoners_kit",
              never,
              never
            >;
          }>;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"con">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"apply_condition">;
          readonly condition: Schema.Literal<"poisoned">;
          readonly duration: Schema.Struct<{
            readonly amount: Schema.Literal<1>;
            readonly unit: Schema.Literal<"minute">;
          }>;
          readonly repeatSave: Schema.Struct<{
            readonly cadence: Schema.Literal<"end_of_target_turn">;
            readonly onSuccess: Schema.Literal<"end_condition">;
          }>;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"trip", "trip", never, never>;
        readonly cost: Schema.Struct<{
          readonly kind: Schema.Literal<"sneak_attack_damage_dice">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<6>;
        }>;
        readonly target: Schema.Struct<{
          readonly maxSize: Schema.Literal<"large">;
        }>;
        readonly save: Schema.Struct<{
          readonly ability: Schema.Literal<"dex">;
        }>;
        readonly onFail: Schema.Struct<{
          readonly kind: Schema.Literal<"apply_condition">;
          readonly condition: Schema.Literal<"prone">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"withdraw", "withdraw", never, never>;
        readonly cost: Schema.Struct<{
          readonly kind: Schema.Literal<"sneak_attack_damage_dice">;
          readonly dice: Schema.Literal<1>;
          readonly dieSize: Schema.Literal<6>;
        }>;
        readonly movement: Schema.Struct<{
          readonly timing: Schema.Literal<"immediately_after_attack">;
          readonly distance: Schema.Struct<{
            readonly kind: Schema.Literal<"half_speed">;
          }>;
          readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
        }>;
      }>,
    ]
  >;
};
type CunningStrikeMechanicsCodec = Schema.Struct<
  typeof cunningStrikeMechanicsFields
>;
export declare const CunningStrikeMechanicsSchema: CunningStrikeMechanicsCodec;
declare const brutalStrikeMechanicsFields: {
  readonly family: Schema.Literal<"brutal_strike">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly chosenAttackRoll: Schema.Struct<{
    readonly prerequisiteUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      "barbarian_reckless_attack",
      never,
      never
    >;
    readonly advantageForgone: Schema.Literal<true>;
    readonly attackMustNotHaveDisadvantage: Schema.Literal<true>;
  }>;
  readonly damage: Schema.Struct<{
    readonly kind: Schema.Literal<"add_attack_damage_dice">;
    readonly dice: Schema.Struct<{
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<10>;
    }>;
    readonly damageType: Schema.Literal<"same_as_attack">;
  }>;
  readonly optionChoice: Schema.Struct<{
    readonly kind: Schema.Literal<"choose_one">;
    readonly maxOptions: Schema.Literal<1>;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<
          "forceful_blow",
          "forceful_blow",
          never,
          never
        >;
        readonly target: Schema.Struct<{
          readonly kind: Schema.Literal<"hit_target">;
        }>;
        readonly forcedMovement: Schema.Struct<{
          readonly kind: Schema.Literal<"push">;
          readonly feet: Schema.Literal<15>;
          readonly direction: Schema.Literal<"straight_away_from_you">;
        }>;
        readonly selfMovement: Schema.Struct<{
          readonly kind: Schema.Literal<"move_toward_target">;
          readonly distance: Schema.Struct<{
            readonly kind: Schema.Literal<"half_speed">;
          }>;
          readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<
          "hamstring_blow",
          "hamstring_blow",
          never,
          never
        >;
        readonly target: Schema.Struct<{
          readonly kind: Schema.Literal<"hit_target">;
        }>;
        readonly speedPenalty: Schema.Struct<{
          readonly feet: Schema.Literal<15>;
          readonly until: Schema.Literal<"start_of_your_next_turn">;
          readonly stacking: Schema.Literal<"most_recent_only">;
        }>;
      }>,
    ]
  >;
};
type BrutalStrikeMechanicsCodec = Schema.Struct<
  typeof brutalStrikeMechanicsFields
>;
export declare const BrutalStrikeMechanicsSchema: BrutalStrikeMechanicsCodec;
declare const indomitableMechanicsFields: {
  readonly family: Schema.Literal<"failed_saving_throw_reroll">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"failed_saving_throw">;
  }>;
  readonly reroll: Schema.Struct<{
    readonly mustUseNewRoll: Schema.Literal<true>;
    readonly bonus: Schema.Struct<{
      readonly kind: Schema.Literal<"class_level">;
      readonly className: Schema.Literal<"fighter">;
    }>;
  }>;
  readonly resource: Schema.Struct<{
    readonly kind: Schema.Literal<"use_count">;
    readonly cap: Schema.Struct<{
      readonly kind: Schema.Literal<"threshold_tiers">;
      readonly axis: Schema.Literal<"class">;
      readonly base: Schema.Literal<1>;
      readonly tiers: Schema.Tuple<
        readonly [
          Schema.Struct<{
            readonly atLevel: Schema.Literal<13>;
            readonly value: Schema.Literal<2>;
          }>,
          Schema.Struct<{
            readonly atLevel: Schema.Literal<17>;
            readonly value: Schema.Literal<3>;
          }>,
        ]
      >;
    }>;
  }>;
  readonly resetCadence: Schema.Struct<{
    readonly kind: Schema.Literal<"long_rest">;
  }>;
};
type IndomitableMechanicsCodec = Schema.Struct<
  typeof indomitableMechanicsFields
>;
export declare const IndomitableMechanicsSchema: IndomitableMechanicsCodec;
declare const tacticalMasterMechanicsFields: {
  readonly family: Schema.Literal<"weapon_mastery_property_replacement">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_made">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly replacement: Schema.Struct<{
    readonly timing: Schema.Literal<"for_that_attack">;
    readonly chooseOne: Schema.Tuple<
      readonly [
        Schema.Literal<"push">,
        Schema.Literal<"sap">,
        Schema.Literal<"slow">,
      ]
    >;
  }>;
};
type TacticalMasterMechanicsCodec = Schema.Struct<
  typeof tacticalMasterMechanicsFields
>;
export declare const TacticalMasterMechanicsSchema: TacticalMasterMechanicsCodec;
/** What ends a save-gated condition activation's conditions early. */
export declare const MAGIC_ACTION_SAVE_GATED_CONDITION_EARLY_ENDS: readonly [
  "target_takes_any_damage",
  "source_has_incapacitated_condition",
  "source_dies",
];
declare const magicActionSaveGatedConditionMechanicsFields: {
  readonly family: Schema.Literal<"magic_action_save_gated_condition">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literal<"magic">;
  }>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly amount: Schema.Number;
  }>;
  readonly targetSelection: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"visible_creatures_within_range">;
        readonly rangeFeet: Schema.Number;
        readonly count: Schema.Struct<{
          readonly kind: Schema.Literal<"ability_modifier">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly minimum: Schema.Number;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"chosen_creatures_of_type_within_range">;
        readonly rangeFeet: Schema.Number;
        readonly creatureTypes: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "aberration",
              "beast",
              "celestial",
              "construct",
              "dragon",
              "elemental",
              "fey",
              "fiend",
              "giant",
              "humanoid",
              "monstrosity",
              "ooze",
              "plant",
              "undead",
            ]
          >
        >;
      }>,
    ]
  >;
  readonly save: Schema.Struct<{
    readonly ability: Schema.Literals<
      readonly ["str", "dex", "con", "int", "wis", "cha"]
    >;
    readonly dc: Schema.Struct<{
      readonly kind: Schema.Literal<"class_spellcasting_spell_save_dc">;
    }>;
  }>;
  readonly onFail: Schema.Struct<{
    readonly kind: Schema.Literal<"apply_conditions">;
    readonly conditions: Schema.NonEmptyArray<
      Schema.Literals<
        readonly [
          "blinded",
          "charmed",
          "deafened",
          "exhaustion",
          "frightened",
          "grappled",
          "incapacitated",
          "invisible",
          "paralyzed",
          "petrified",
          "poisoned",
          "prone",
          "restrained",
          "stunned",
          "unconscious",
        ]
      >
    >;
    readonly duration: Schema.Struct<{
      readonly amount: Schema.Number;
      readonly unit: Schema.Literal<"minute">;
      readonly endsOn: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "target_takes_any_damage",
            "source_has_incapacitated_condition",
            "source_dies",
          ]
        >
      >;
    }>;
    readonly turnBehavior: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"choose_only_one">;
          readonly options: Schema.Tuple<
            readonly [
              Schema.Literal<"move">,
              Schema.Literal<"action">,
              Schema.Literal<"bonus_action">,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"move_away_from_source">;
        }>,
      ]
    >;
  }>;
};
type MagicActionSaveGatedConditionMechanicsCodec = Schema.Struct<
  typeof magicActionSaveGatedConditionMechanicsFields
>;
/**
 * A class feature that spends a Magic action and a resource use to make
 * chosen creatures save or take conditions for a duration.
 */
export declare const MagicActionSaveGatedConditionMechanicsSchema: MagicActionSaveGatedConditionMechanicsCodec;
declare const acrobaticMovementMechanicsFields: {
  readonly family: Schema.Literal<"acrobatic_movement">;
  readonly condition: Schema.suspend<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"always">;
        }>,
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"holding_item">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"peering_through_item">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"wearing_item">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unarmored">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"wearing_armor">;
              readonly categories: Schema.$Array<
                Schema.Literals<readonly ["light", "medium", "heavy"]>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"not_wearing_armor">;
              readonly categories: Schema.$Array<
                Schema.Literals<readonly ["light", "medium", "heavy"]>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"wielding_weapon">;
              readonly weaponKind: Schema.Literals<
                readonly [
                  "ranged",
                  "melee_two_handed",
                  "melee_one_handed",
                  "two_weapons",
                ]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"not_wielding_shield">;
            }>,
          ]
        >,
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly predicates: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"holding_item">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"peering_through_item">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"wearing_item">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unarmored">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"wearing_armor">;
                  readonly categories: Schema.$Array<
                    Schema.Literals<readonly ["light", "medium", "heavy"]>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"not_wearing_armor">;
                  readonly categories: Schema.$Array<
                    Schema.Literals<readonly ["light", "medium", "heavy"]>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"wielding_weapon">;
                  readonly weaponKind: Schema.Literals<
                    readonly [
                      "ranged",
                      "melee_two_handed",
                      "melee_one_handed",
                      "two_weapons",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"not_wielding_shield">;
                }>,
              ]
            >
          >;
        }>,
      ]
    >
  >;
  readonly movement: Schema.Struct<{
    readonly timing: Schema.Literal<"on_your_turn">;
    readonly verticalSurfaces: Schema.Struct<{
      readonly path: Schema.Literal<"along_vertical_surfaces">;
      readonly withoutFallingDuringMovement: Schema.Literal<true>;
    }>;
    readonly liquids: Schema.Struct<{
      readonly path: Schema.Literal<"across_liquids">;
      readonly withoutFallingDuringMovement: Schema.Literal<true>;
    }>;
  }>;
};
type AcrobaticMovementMechanicsCodec = Schema.Struct<
  typeof acrobaticMovementMechanicsFields
>;
export declare const AcrobaticMovementMechanicsSchema: AcrobaticMovementMechanicsCodec;
declare const supremeSneakMechanicsFields: {
  readonly family: Schema.Literal<"cunning_strike_option_grant">;
  readonly sourceUnitId: Schema.Codec<
    "rogue_cunning_strike" & import("effect/Brand").Brand<"UnitId">,
    "rogue_cunning_strike",
    never,
    never
  >;
  readonly option: Schema.Struct<{
    readonly id: Schema.Codec<"stealth_attack", "stealth_attack", never, never>;
    readonly displayName: Schema.Codec<
      "Stealth Attack",
      "Stealth Attack",
      never,
      never
    >;
    readonly cost: Schema.Struct<{
      readonly kind: Schema.Literal<"sneak_attack_damage_dice">;
      readonly dice: Schema.Literal<1>;
      readonly dieSize: Schema.Literal<6>;
    }>;
    readonly prerequisite: Schema.Struct<{
      readonly kind: Schema.Literal<"hide_action_invisible_condition">;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"suppress_attack_end_of_invisible_condition">;
      readonly conditionSource: Schema.Literal<"hide_action">;
      readonly ifTurnEndsBehindCover: Schema.Tuple<
        readonly [Schema.Literal<"three_quarters">, Schema.Literal<"total">]
      >;
    }>;
  }>;
};
type SupremeSneakMechanicsCodec = Schema.Struct<
  typeof supremeSneakMechanicsFields
>;
export declare const SupremeSneakMechanicsSchema: SupremeSneakMechanicsCodec;
declare const sacredWeaponMechanicsFields: {
  readonly family: Schema.Literal<"sacred_weapon">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"standard_action">;
    readonly action: Schema.Literal<"attack">;
  }>;
  readonly spends: Schema.Struct<{
    readonly resourceUnitId: Schema.Codec<
      "paladin_channel_divinity" & import("effect/Brand").Brand<"UnitId">,
      "paladin_channel_divinity",
      never,
      never
    >;
    readonly amount: Schema.Literal<1>;
  }>;
  readonly target: Schema.Struct<{
    readonly kind: Schema.Literal<"held_melee_weapon">;
  }>;
  readonly duration: Schema.Struct<{
    readonly unit: Schema.Literal<"minute">;
    readonly amount: Schema.Literal<10>;
    readonly endsOn: Schema.Tuple<
      readonly [
        Schema.Literal<"use_feature_again">,
        Schema.Literal<"dismiss_no_action">,
        Schema.Literal<"not_carrying_weapon">,
      ]
    >;
  }>;
  readonly attackRollBonus: Schema.Struct<{
    readonly kind: Schema.Literal<"ability_modifier">;
    readonly ability: Schema.Literal<"cha">;
    readonly minimum: Schema.Literal<1>;
    readonly appliesTo: Schema.Literal<"imbued_weapon_attack_rolls">;
  }>;
  readonly hitDamageType: Schema.Struct<{
    readonly choice: Schema.Tuple<
      readonly [Schema.Literal<"normal">, Schema.Literal<"radiant">]
    >;
  }>;
  readonly light: Schema.Struct<{
    readonly brightRadiusFeet: Schema.Literal<20>;
    readonly dimAdditionalFeet: Schema.Literal<20>;
  }>;
};
type SacredWeaponMechanicsCodec = Schema.Struct<
  typeof sacredWeaponMechanicsFields
>;
export declare const SacredWeaponMechanicsSchema: SacredWeaponMechanicsCodec;
/**
 * Another attack with the same weapon against a different creature near the
 * first target: Cleave ("a melee attack roll with the weapon against a second
 * creature within 5 feet of the first that is also within your reach") and
 * Horde Breaker ("another attack with the same weapon against a different
 * creature that is within 5 feet of the original target, that is within the
 * weapon's range, and that you haven't attacked this turn").
 */
export declare const FollowUpAttackSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"follow_up_attack">;
  readonly weapon: Schema.Literal<"same_weapon">;
  readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
  readonly target: Schema.Struct<{
    readonly kind: Schema.Literal<"different_creature_near_first_target">;
    readonly withinFeetOfFirstTarget: Schema.Literal<5>;
    readonly alsoWithin: Schema.Literals<
      readonly ["your_reach", "weapon_range"]
    >;
    readonly notAttackedThisTurn: Schema.Boolean;
  }>;
  readonly damageAbilityModifier: Schema.Literals<
    readonly ["added", "negative_only"]
  >;
}>;
declare const huntersPreyMechanicsFields: {
  readonly family: Schema.Literal<"hunters_prey">;
  readonly choice: Schema.Struct<{
    readonly kind: Schema.Literal<"choose_one">;
    readonly replaceOn: Schema.Literal<"short_or_long_rest">;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<
          "colossus_slayer",
          "colossus_slayer",
          never,
          never
        >;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"attack_outcome">;
          readonly on: Schema.Literal<"attack_hit">;
          readonly filter: Schema.optionalKey<
            typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
          >;
        }>;
        readonly targetPredicate: Schema.Literal<"missing_any_hit_points">;
        readonly usageLimit: Schema.Struct<{
          readonly kind: Schema.Literal<"once_per_turn">;
        }>;
        readonly damage: Schema.Struct<{
          readonly kind: Schema.Literal<"add_attack_damage_dice">;
          readonly dice: Schema.Struct<{
            readonly dice: Schema.Literal<1>;
            readonly dieSize: Schema.Literal<8>;
          }>;
          readonly damageType: Schema.Literal<"same_as_attack">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<
          "horde_breaker",
          "horde_breaker",
          never,
          never
        >;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"attack_outcome">;
          readonly on: Schema.Literal<"attack_made">;
          readonly filter: Schema.optionalKey<
            typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
          >;
        }>;
        readonly usageLimit: Schema.Struct<{
          readonly kind: Schema.Literal<"once_per_turn">;
        }>;
        readonly followUpAttack: Schema.Struct<{
          readonly kind: Schema.Literal<"follow_up_attack">;
          readonly weapon: Schema.Literal<"same_weapon">;
          readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
          readonly target: Schema.Struct<{
            readonly kind: Schema.Literal<"different_creature_near_first_target">;
            readonly withinFeetOfFirstTarget: Schema.Literal<5>;
            readonly alsoWithin: Schema.Literals<
              readonly ["your_reach", "weapon_range"]
            >;
            readonly notAttackedThisTurn: Schema.Boolean;
          }>;
          readonly damageAbilityModifier: Schema.Literals<
            readonly ["added", "negative_only"]
          >;
        }>;
      }>,
    ]
  >;
};
type HuntersPreyMechanicsCodec = Schema.Struct<
  typeof huntersPreyMechanicsFields
>;
export declare const HuntersPreyMechanicsSchema: HuntersPreyMechanicsCodec;
export declare const MarkedDamageSecondaryTargetMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"marked_damage_secondary_target">;
  readonly spellId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"deal_damage_to_creature_marked_by_your_spell">;
  }>;
  readonly optional: Schema.Literal<true>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
  readonly target: Schema.Struct<{
    readonly kind: Schema.Literal<"different_creature_you_can_see">;
    readonly withinFeetOfOriginalTarget: Schema.Literal<30>;
  }>;
  readonly damage: Schema.Struct<{
    readonly kind: Schema.Literal<"marked_spell_extra_damage">;
  }>;
}>;
export declare const SpellConcentrationDamageProtectionMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"spell_concentration_damage_protection">;
  readonly spellId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
}>;
export declare const MarkedCreatureDefensesDisclosureMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"marked_creature_defenses_disclosure">;
  readonly spellId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
}>;
export declare const AttackRollDefenseChoiceMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"attack_roll_defense_choice">;
  readonly choice: Schema.Struct<{
    readonly kind: Schema.Literal<"choose_one">;
    readonly replaceOn: Schema.Literal<"short_or_long_rest">;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<string, string, never, never>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"opportunity_attack">;
        }>;
        readonly attackRoll: Schema.Struct<{
          readonly mode: Schema.Literal<"disadvantage">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<string, string, never, never>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"hit_by_attack_roll">;
        }>;
        readonly attackRoll: Schema.Struct<{
          readonly mode: Schema.Literal<"disadvantage">;
          readonly appliesTo: Schema.Literal<"same_attacker_against_self">;
          readonly until: Schema.Literal<"end_of_current_turn">;
        }>;
      }>,
    ]
  >;
}>;
declare const steadyAimMechanicsFields: {
  readonly family: Schema.Literal<"steady_aim">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
  readonly precondition: Schema.Struct<{
    readonly kind: Schema.Literal<"no_movement_this_turn">;
  }>;
  readonly attackRoll: Schema.Struct<{
    readonly mode: Schema.Literal<"advantage">;
    readonly appliesTo: Schema.Literal<"next_attack_roll_current_turn">;
  }>;
  readonly speed: Schema.Struct<{
    readonly kind: Schema.Literal<"set_to_zero">;
    readonly until: Schema.Literal<"end_of_current_turn">;
  }>;
};
type SteadyAimMechanicsCodec = Schema.Struct<typeof steadyAimMechanicsFields>;
export declare const SteadyAimMechanicsSchema: SteadyAimMechanicsCodec;
/** The d20 face every authored D20 Test die minimum sets. */
export declare const D20_TEST_DIE_MINIMUM_FACE = 10;
declare const d20TestDieMinimumMechanicsFields: {
  readonly family: Schema.Literal<"d20_test_die_minimum">;
  readonly appliesTo: Schema.Struct<{
    readonly kind: Schema.Literal<"ability_check_using_own_proficiency">;
  }>;
  readonly minimumDieFace: Schema.Literal<10>;
  readonly optional: Schema.Literal<true>;
};
type D20TestDieMinimumMechanicsCodec = Schema.Struct<
  typeof d20TestDieMinimumMechanicsFields
>;
export declare const D20TestDieMinimumMechanicsSchema: D20TestDieMinimumMechanicsCodec;
declare const potentCantripMechanicsFields: {
  readonly family: Schema.Literal<"potent_cantrip">;
  readonly triggers: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly kind: Schema.Literal<"spell_outcome">;
      readonly on: Schema.Literals<
        readonly ["attack_missed", "saving_throw_succeeded"]
      >;
      readonly filter: Schema.optionalKey<
        Schema.Struct<{
          readonly spellLevel: Schema.optionalKey<
            Schema.Literals<readonly [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]>
          >;
          readonly target: Schema.optionalKey<
            Schema.Literals<readonly ["creature", "object"]>
          >;
        }>
      >;
    }>
  >;
  readonly damage: Schema.Struct<{
    readonly kind: Schema.Literal<"half_spell_damage_if_any">;
  }>;
  readonly additionalEffect: Schema.Literal<"none">;
};
type PotentCantripMechanicsCodec = Schema.Struct<
  typeof potentCantripMechanicsFields
>;
export declare const PotentCantripMechanicsSchema: PotentCantripMechanicsCodec;
declare const weaponMasteryChoiceMechanicsFields: {
  readonly family: Schema.Literal<"weapon_mastery_choice">;
  readonly choose: Schema.Union<
    readonly [
      Schema.Number,
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_level_additional_choices">;
            readonly initial: Schema.Number;
            readonly increases: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Number;
                readonly choose: Schema.Number;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_level_total_choices">;
            readonly levels: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Number;
                readonly total: Schema.Number;
              }>
            >;
          }>,
        ]
      >,
    ]
  >;
  readonly eligibleWeapons: Schema.Struct<{
    readonly kind: Schema.Literal<"class_proficient_weapons">;
    readonly usage: Schema.optionalKey<
      Schema.Literals<readonly ["melee", "ranged"]>
    >;
  }>;
  readonly changeOn: Schema.Struct<{
    readonly kind: Schema.Literal<"long_rest">;
    readonly count: Schema.Number;
  }>;
};
type WeaponMasteryChoiceMechanicsCodec = Schema.Struct<
  typeof weaponMasteryChoiceMechanicsFields
>;
export declare const WeaponMasteryChoiceMechanicsSchema: WeaponMasteryChoiceMechanicsCodec;
declare const passiveMechanicsFields: {
  readonly family: Schema.Literal<"passive">;
  readonly condition: Schema.optionalKey<
    Schema.suspend<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"always">;
          }>,
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"holding_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"peering_through_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wearing_item">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unarmored">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wearing_armor">;
                readonly categories: Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"not_wearing_armor">;
                readonly categories: Schema.$Array<
                  Schema.Literals<readonly ["light", "medium", "heavy"]>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"wielding_weapon">;
                readonly weaponKind: Schema.Literals<
                  readonly [
                    "ranged",
                    "melee_two_handed",
                    "melee_one_handed",
                    "two_weapons",
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"not_wielding_shield">;
              }>,
            ]
          >,
          Schema.Struct<{
            readonly kind: Schema.Literal<"all_of">;
            readonly predicates: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"holding_item">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"peering_through_item">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"wearing_item">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unarmored">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unarmed_or_monk_weapons_only">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"wearing_armor">;
                    readonly categories: Schema.$Array<
                      Schema.Literals<readonly ["light", "medium", "heavy"]>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"not_wearing_armor">;
                    readonly categories: Schema.$Array<
                      Schema.Literals<readonly ["light", "medium", "heavy"]>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"wielding_weapon">;
                    readonly weaponKind: Schema.Literals<
                      readonly [
                        "ranged",
                        "melee_two_handed",
                        "melee_one_handed",
                        "two_weapons",
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"not_wielding_shield">;
                  }>,
                ]
              >
            >;
          }>,
        ]
      >
    >
  >;
  readonly suppressedBy: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly kind: Schema.Literal<"condition_active">;
        readonly conditions: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "blinded",
              "charmed",
              "deafened",
              "exhaustion",
              "frightened",
              "grappled",
              "incapacitated",
              "invisible",
              "paralyzed",
              "petrified",
              "poisoned",
              "prone",
              "restrained",
              "stunned",
              "unconscious",
            ]
          >
        >;
      }>
    >
  >;
  readonly grants: Schema.withDecodingDefaultTypeKey<
    Schema.$Array<typeof EffectAtomSchema>,
    never
  >;
  readonly operations: Schema.optionalKey<
    Schema.NonEmptyArray<PassiveOperationCodec>
  >;
};
type PassiveMechanicsCodec = Schema.Struct<typeof passiveMechanicsFields>;
export type PassiveMechanics = Schema.Schema.Type<PassiveMechanicsCodec>;
export declare const PassiveMechanicsSchema: PassiveMechanicsCodec;
export declare const ResourceExchangeSpendSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"spell_slot">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"one_class_feature_use">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_feature_points">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>,
  ]
>;
export type ResourceExchangeSpend = Schema.Schema.Type<
  typeof ResourceExchangeSpendSchema
>;
declare const ResourceExchangeGainSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"one_expended_class_feature_use">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly condition: Schema.optionalKey<
        Schema.Literal<"no_unexpended_uses">
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"created_spell_slot">;
      readonly spellLevel: Schema.Literals<
        readonly [1, 2, 3, 4, 5, 6, 7, 8, 9]
      >;
      readonly createdSlotExpiry: Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"class_feature_points">;
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly points: Schema.Struct<{
        readonly kind: Schema.Literal<"equal_to_spent_spell_slot_level">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"created_spell_slot_by_point_cost">;
      readonly createdSlotExpiry: Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>;
      readonly costs: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellSlotLevel: Schema.Literals<readonly [1, 2, 3, 4, 5]>;
          readonly pointCost: Schema.Number;
          readonly minimumClassLevel: Schema.Number;
        }>
      >;
    }>,
  ]
>;
export type ResourceExchangeGain = Schema.Schema.Type<
  typeof ResourceExchangeGainSchema
>;
/** One trade of one resource for another, read from the record. */
export declare const ResourceExchangeSchema: Schema.Struct<{
  readonly actionCost: Schema.Literals<readonly ["none", "bonus_action"]>;
  readonly spend: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"spell_slot">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"one_class_feature_use">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_feature_points">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
      }>,
    ]
  >;
  readonly gain: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"one_expended_class_feature_use">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly condition: Schema.optionalKey<
          Schema.Literal<"no_unexpended_uses">
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"created_spell_slot">;
        readonly spellLevel: Schema.Literals<
          readonly [1, 2, 3, 4, 5, 6, 7, 8, 9]
        >;
        readonly createdSlotExpiry: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_feature_points">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly points: Schema.Struct<{
          readonly kind: Schema.Literal<"equal_to_spent_spell_slot_level">;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"created_spell_slot_by_point_cost">;
        readonly createdSlotExpiry: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
        readonly costs: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellSlotLevel: Schema.Literals<readonly [1, 2, 3, 4, 5]>;
            readonly pointCost: Schema.Number;
            readonly minimumClassLevel: Schema.Number;
          }>
        >;
      }>,
    ]
  >;
  readonly limit: Schema.optionalKey<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"once_per_own_turn">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"once_until_rest_finished">;
          readonly rest: Schema.Literal<"long">;
        }>,
      ]
    >
  >;
}>;
export type ResourceExchange = Schema.Schema.Type<
  typeof ResourceExchangeSchema
>;
/** The spend an exchange is selected by; one feature never repeats one. */
export declare const resourceExchangeSpendKey: (
  spend: ResourceExchangeSpend,
) => string;
declare const classFeatureResourcePoolMechanicsFields: {
  readonly family: Schema.Literal<"resource_pool">;
  readonly resource: Schema.Struct<{
    readonly kind: Schema.Literal<"point_pool">;
    readonly poolId: Schema.Codec<string, string, never, never>;
    readonly cap: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly uses: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"threshold_tiers">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly tiers: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Finite;
              readonly value: Schema.Finite;
            }>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"linear_per_level">;
          readonly axis: Schema.Literals<
            readonly [
              "proficiency_bonus",
              "character",
              "class",
              "slot",
              "subclass",
            ]
          >;
          readonly base: Schema.Finite;
          readonly perLevel: Schema.Finite;
          readonly startingAtLevel: Schema.Finite;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"proficiency_bonus">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"ability_modifier">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly minimum: Schema.optionalKey<Schema.Finite>;
        }>,
      ]
    >;
  }>;
  readonly resetCadence: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_or_long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"partial_short_full_long">;
        readonly shortRestRefill: Schema.Finite;
      }>,
    ]
  >;
  readonly exchanges: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly actionCost: Schema.Literals<readonly ["none", "bonus_action"]>;
      readonly spend: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"spell_slot">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"one_class_feature_use">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_points">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
          }>,
        ]
      >;
      readonly gain: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"one_expended_class_feature_use">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly condition: Schema.optionalKey<
              Schema.Literal<"no_unexpended_uses">
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"created_spell_slot">;
            readonly spellLevel: Schema.Literals<
              readonly [1, 2, 3, 4, 5, 6, 7, 8, 9]
            >;
            readonly createdSlotExpiry: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_points">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly points: Schema.Struct<{
              readonly kind: Schema.Literal<"equal_to_spent_spell_slot_level">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"created_spell_slot_by_point_cost">;
            readonly createdSlotExpiry: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
            readonly costs: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellSlotLevel: Schema.Literals<
                  readonly [1, 2, 3, 4, 5]
                >;
                readonly pointCost: Schema.Number;
                readonly minimumClassLevel: Schema.Number;
              }>
            >;
          }>,
        ]
      >;
      readonly limit: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"once_per_own_turn">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"once_until_rest_finished">;
              readonly rest: Schema.Literal<"long">;
            }>,
          ]
        >
      >;
    }>
  >;
};
type ClassFeatureResourcePoolMechanicsCodec = Schema.Struct<
  typeof classFeatureResourcePoolMechanicsFields
>;
export declare const ClassFeatureResourcePoolMechanicsSchema: ClassFeatureResourcePoolMechanicsCodec;
declare const resourceExchangesMechanicsFields: {
  readonly family: Schema.Literal<"resource_exchanges">;
  readonly exchanges: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly actionCost: Schema.Literals<readonly ["none", "bonus_action"]>;
      readonly spend: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"spell_slot">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"one_class_feature_use">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_points">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
          }>,
        ]
      >;
      readonly gain: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"one_expended_class_feature_use">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly condition: Schema.optionalKey<
              Schema.Literal<"no_unexpended_uses">
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"created_spell_slot">;
            readonly spellLevel: Schema.Literals<
              readonly [1, 2, 3, 4, 5, 6, 7, 8, 9]
            >;
            readonly createdSlotExpiry: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_points">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly points: Schema.Struct<{
              readonly kind: Schema.Literal<"equal_to_spent_spell_slot_level">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"created_spell_slot_by_point_cost">;
            readonly createdSlotExpiry: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
            readonly costs: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellSlotLevel: Schema.Literals<
                  readonly [1, 2, 3, 4, 5]
                >;
                readonly pointCost: Schema.Number;
                readonly minimumClassLevel: Schema.Number;
              }>
            >;
          }>,
        ]
      >;
      readonly limit: Schema.optionalKey<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"once_per_own_turn">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"once_until_rest_finished">;
              readonly rest: Schema.Literal<"long">;
            }>,
          ]
        >
      >;
    }>
  >;
};
type ResourceExchangesMechanicsCodec = Schema.Struct<
  typeof resourceExchangesMechanicsFields
>;
export type ResourceExchangesMechanics =
  Schema.Schema.Type<ResourceExchangesMechanicsCodec>;
export declare const ResourceExchangesMechanicsSchema: ResourceExchangesMechanicsCodec;
/**
 * What each member of an Emanation aura gains while it is in the aura: a
 * saving throw bonus equal to an ability modifier of the aura's origin, with
 * a minimum (Aura of Protection), or Immunity to conditions, which also keeps
 * a condition the member already has from having any effect while it is in
 * the aura (Aura of Courage, Aura of Devotion).
 */
export declare const EmanationAuraMemberGrantSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"saving_throw_bonus">;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"origin_ability_modifier">;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly minimum: Schema.Number;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"condition_immunity">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
  ]
>;
export type EmanationAuraMemberGrant = Schema.Schema.Type<
  typeof EmanationAuraMemberGrantSchema
>;
/**
 * An Emanation that originates from the feature's owner and grants its
 * members something while they are in it. The table reports who is in it;
 * the aura names who can be a member, when it is inactive, and what a
 * creature in more than one aura of this feature benefits from.
 */
declare const emanationAuraMechanicsFields: {
  readonly family: Schema.Literal<"emanation_aura">;
  readonly radiusFeet: Schema.Number;
  readonly members: Schema.Literal<"self_and_allies">;
  readonly inactiveWhileOriginHas: Schema.Literal<"incapacitated">;
  readonly overlap: Schema.Literal<"one_aura_of_this_feature">;
  readonly memberGrants: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"saving_throw_bonus">;
          readonly amount: Schema.Struct<{
            readonly kind: Schema.Literal<"origin_ability_modifier">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly minimum: Schema.Number;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"condition_immunity">;
          readonly conditions: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >;
        }>,
      ]
    >
  >;
};
type EmanationAuraMechanicsCodec = Schema.Struct<
  typeof emanationAuraMechanicsFields
>;
export type EmanationAuraMechanics =
  Schema.Schema.Type<EmanationAuraMechanicsCodec>;
export declare const EmanationAuraMechanicsSchema: EmanationAuraMechanicsCodec;
/**
 * What an augment adds to the feature it names. Each kind says where it
 * applies: when that feature is activated or used, or while it is active.
 */
export declare const FeatureAugmentAdditionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"activation_alternate_cost">;
      readonly condition: Schema.Literal<"no_unexpended_uses">;
      readonly spend: Schema.Struct<{
        readonly kind: Schema.Literal<"class_feature_point_pool">;
        readonly resourceUnitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly points: Schema.Number;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"condition_immunity_while_active">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"conditions_end_on_activation">;
      readonly conditions: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"metamagic_options_per_spell_while_active">;
      readonly count: Schema.Number;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"emanation_aura_radius">;
      readonly radiusFeet: Schema.Number;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"emanation_aura_member_grant">;
      readonly grant: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"saving_throw_bonus">;
            readonly amount: Schema.Struct<{
              readonly kind: Schema.Literal<"origin_ability_modifier">;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
              readonly minimum: Schema.Number;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"condition_immunity">;
            readonly conditions: Schema.NonEmptyArray<
              Schema.Literals<
                readonly [
                  "blinded",
                  "charmed",
                  "deafened",
                  "frightened",
                  "grappled",
                  "incapacitated",
                  "invisible",
                  "paralyzed",
                  "petrified",
                  "poisoned",
                  "prone",
                  "restrained",
                  "stunned",
                  "unconscious",
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"optional_damage_roll_on_failed_save">;
      readonly dice: Schema.Struct<{
        readonly count: Schema.Struct<{
          readonly kind: Schema.Literal<"ability_modifier">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly minimum: Schema.Number;
        }>;
        readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
      }>;
      readonly damageType: Schema.Literals<
        readonly [
          "bludgeoning",
          "piercing",
          "slashing",
          "acid",
          "cold",
          "fire",
          "force",
          "lightning",
          "necrotic",
          "poison",
          "psychic",
          "radiant",
          "thunder",
        ]
      >;
    }>,
  ]
>;
export type FeatureAugmentAddition = Schema.Schema.Type<
  typeof FeatureAugmentAdditionSchema
>;
/**
 * A feature that changes another feature, named by reference: it adds a cost
 * to its activation or grants that hold while it is active.
 */
declare const featureAugmentMechanicsFields: {
  readonly family: Schema.Literal<"feature_augment">;
  readonly featureUnitId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly additions: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"activation_alternate_cost">;
          readonly condition: Schema.Literal<"no_unexpended_uses">;
          readonly spend: Schema.Struct<{
            readonly kind: Schema.Literal<"class_feature_point_pool">;
            readonly resourceUnitId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly points: Schema.Number;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"condition_immunity_while_active">;
          readonly conditions: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"conditions_end_on_activation">;
          readonly conditions: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "blinded",
                "charmed",
                "deafened",
                "frightened",
                "grappled",
                "incapacitated",
                "invisible",
                "paralyzed",
                "petrified",
                "poisoned",
                "prone",
                "restrained",
                "stunned",
                "unconscious",
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"metamagic_options_per_spell_while_active">;
          readonly count: Schema.Number;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"emanation_aura_radius">;
          readonly radiusFeet: Schema.Number;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"emanation_aura_member_grant">;
          readonly grant: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"saving_throw_bonus">;
                readonly amount: Schema.Struct<{
                  readonly kind: Schema.Literal<"origin_ability_modifier">;
                  readonly ability: Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >;
                  readonly minimum: Schema.Number;
                }>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"condition_immunity">;
                readonly conditions: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "blinded",
                      "charmed",
                      "deafened",
                      "frightened",
                      "grappled",
                      "incapacitated",
                      "invisible",
                      "paralyzed",
                      "petrified",
                      "poisoned",
                      "prone",
                      "restrained",
                      "stunned",
                      "unconscious",
                    ]
                  >
                >;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"optional_damage_roll_on_failed_save">;
          readonly dice: Schema.Struct<{
            readonly count: Schema.Struct<{
              readonly kind: Schema.Literal<"ability_modifier">;
              readonly ability: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
              readonly minimum: Schema.Number;
            }>;
            readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
          }>;
          readonly damageType: Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >;
        }>,
      ]
    >
  >;
};
type FeatureAugmentMechanicsCodec = Schema.Struct<
  typeof featureAugmentMechanicsFields
>;
export type FeatureAugmentMechanics =
  Schema.Schema.Type<FeatureAugmentMechanicsCodec>;
export declare const FeatureAugmentMechanicsSchema: FeatureAugmentMechanicsCodec;
declare const resourceRecoveryMechanicsFields: {
  readonly family: Schema.Literal<"resource_recovery">;
  readonly recovery: Schema.Struct<{
    readonly when: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"finish_rest">;
          readonly rest: Schema.Literals<readonly ["short", "long"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"roll_initiative">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"activation">;
          readonly activationCost: Schema.Struct<{
            readonly kind: Schema.Literal<"one_minute_rite">;
          }>;
        }>,
      ]
    >;
    readonly optional: Schema.Boolean;
    readonly recovers: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_expended_uses">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_points_up_to">;
          readonly resourceUnitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly cap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_spell_slots_by_combined_level">;
          readonly combinedLevelCap: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_down">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"half_class_level_rounded_up">;
              }>,
            ]
          >;
          readonly maximumSlotLevelExclusive: Schema.Literal<6>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"expended_pact_slots_up_to">;
          readonly cap: Schema.Struct<{
            readonly kind: Schema.Literal<"half_maximum_rounded_up">;
          }>;
          readonly recoverAllAtClassLevel: Schema.optionalKey<
            Schema.brand<Schema.Finite, "CharacterClassLevel">
          >;
        }>,
      ]
    >;
    readonly limit: Schema.optionalKey<
      Schema.Struct<{
        readonly kind: Schema.Literal<"once_until_rest_finished">;
        readonly rest: Schema.Literal<"long">;
      }>
    >;
  }>;
  readonly exchanges: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly actionCost: Schema.Literals<readonly ["none", "bonus_action"]>;
        readonly spend: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"spell_slot">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"one_class_feature_use">;
              readonly resourceUnitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"class_feature_points">;
              readonly resourceUnitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
            }>,
          ]
        >;
        readonly gain: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"one_expended_class_feature_use">;
              readonly resourceUnitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly condition: Schema.optionalKey<
                Schema.Literal<"no_unexpended_uses">
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"created_spell_slot">;
              readonly spellLevel: Schema.Literals<
                readonly [1, 2, 3, 4, 5, 6, 7, 8, 9]
              >;
              readonly createdSlotExpiry: Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"class_feature_points">;
              readonly resourceUnitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly points: Schema.Struct<{
                readonly kind: Schema.Literal<"equal_to_spent_spell_slot_level">;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"created_spell_slot_by_point_cost">;
              readonly createdSlotExpiry: Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
              }>;
              readonly costs: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellSlotLevel: Schema.Literals<
                    readonly [1, 2, 3, 4, 5]
                  >;
                  readonly pointCost: Schema.Number;
                  readonly minimumClassLevel: Schema.Number;
                }>
              >;
            }>,
          ]
        >;
        readonly limit: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"once_per_own_turn">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"once_until_rest_finished">;
                readonly rest: Schema.Literal<"long">;
              }>,
            ]
          >
        >;
      }>
    >
  >;
};
type ResourceRecoveryMechanicsCodec = Schema.Struct<
  typeof resourceRecoveryMechanicsFields
>;
export type ResourceRecoveryMechanics =
  Schema.Schema.Type<ResourceRecoveryMechanicsCodec>;
export declare const ResourceRecoveryMechanicsSchema: ResourceRecoveryMechanicsCodec;
declare const preparedSpellRestReplacementMechanicsFields: {
  readonly family: Schema.Literal<"prepared_spell_rest_replacement">;
  readonly trigger: Schema.Literal<"short_rest_completion">;
  readonly replacementCount: Schema.Literal<1>;
  readonly preparedSpellSource: Schema.Literal<"class_spellcasting">;
  readonly replacementSource: Schema.Literal<"own_spellbook">;
  readonly minimumSpellLevel: Schema.Literal<1>;
};
type PreparedSpellRestReplacementMechanicsCodec = Schema.Struct<
  typeof preparedSpellRestReplacementMechanicsFields
>;
export type PreparedSpellRestReplacementMechanics =
  Schema.Schema.Type<PreparedSpellRestReplacementMechanicsCodec>;
export declare const PreparedSpellRestReplacementMechanicsSchema: PreparedSpellRestReplacementMechanicsCodec;
declare const chosenPreparedSpellAccessMechanicsFields: {
  readonly family: Schema.Literal<"chosen_prepared_spell_access">;
  readonly eligibleSpellLists: Schema.Tuple<
    readonly [
      Schema.Literal<"cleric">,
      Schema.Literal<"druid">,
      Schema.Literal<"wizard">,
    ]
  >;
  readonly choiceCount: Schema.Literal<2>;
  readonly eligibleSpellLevel: Schema.Literal<"cantrip_or_class_spell_slot">;
  readonly preparation: Schema.Literal<"always_prepared">;
  readonly replacement: Schema.Struct<{
    readonly trigger: Schema.Literal<"class_level_gain">;
    readonly maximumCount: Schema.Literal<1>;
  }>;
};
type ChosenPreparedSpellAccessMechanicsCodec = Schema.Struct<
  typeof chosenPreparedSpellAccessMechanicsFields
>;
export type ChosenPreparedSpellAccessMechanics =
  Schema.Schema.Type<ChosenPreparedSpellAccessMechanicsCodec>;
export declare const ChosenPreparedSpellAccessMechanicsSchema: ChosenPreparedSpellAccessMechanicsCodec;
declare const preparedSpellListExpansionMechanicsFields: {
  readonly family: Schema.Literal<"prepared_spell_list_expansion">;
  readonly baseSpellList: Schema.Literal<"bard">;
  readonly additionalEligibleSpellLists: Schema.Tuple<
    readonly [
      Schema.Literal<"cleric">,
      Schema.Literal<"druid">,
      Schema.Literal<"wizard">,
    ]
  >;
};
type PreparedSpellListExpansionMechanicsCodec = Schema.Struct<
  typeof preparedSpellListExpansionMechanicsFields
>;
export declare const PreparedSpellListExpansionMechanicsSchema: PreparedSpellListExpansionMechanicsCodec;
declare const combatTurnStartHeroicInspirationMechanicsFields: {
  readonly family: Schema.Literal<"combat_turn_start_heroic_inspiration">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"start_turn">;
    readonly encounter: Schema.Literal<"combat">;
    readonly requiresMissingHeroicInspiration: Schema.Literal<true>;
  }>;
  readonly grant: Schema.Struct<{
    readonly kind: Schema.Literal<"heroic_inspiration">;
  }>;
};
type CombatTurnStartHeroicInspirationMechanicsCodec = Schema.Struct<
  typeof combatTurnStartHeroicInspirationMechanicsFields
>;
export declare const CombatTurnStartHeroicInspirationMechanicsSchema: CombatTurnStartHeroicInspirationMechanicsCodec;
declare const classFeatureMechanicsMembers: readonly [
  ClassFeatureComponentMechanicsCodec,
  CompositeClassFeatureMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"ongoing_feature_activation_movement_rider">;
    readonly activatesWith: Schema.Struct<{
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>;
    readonly movement: Schema.Struct<{
      readonly optional: Schema.Literal<true>;
      readonly maximum: Schema.Literal<"half_current_speed">;
      readonly opportunityAttacks: Schema.Literal<"ordinary">;
    }>;
  }>,
  FeatureChoiceMechanicsCodec,
  ClassFeatureAcquisitionChoiceMechanicsCodec,
  ClassFeatureResourceContainerMechanicsCodec,
  ClassFeatureResourcePoolMechanicsCodec,
  SorcererMetamagicMechanicsCodec,
  ClassSpellcastingProjectionMechanicsCodec,
  WeaponMasteryChoiceMechanicsCodec,
  SpellbookRitualAccessMechanicsCodec,
  CircleSpellRecoveryMechanicsCodec,
  WizardSpellbookLearningMechanicsCodec,
  DruidWildCompanionSpellCastMechanicsCodec,
  ResourceRecoveryMechanicsCodec,
  FailedAbilityCheckResourceBoostMechanicsCodec,
  D20TestFeatureDieMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"bonus_action_healing_movement_rider">;
    readonly activatesWith: Schema.Struct<{
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>;
    readonly movement: Schema.Struct<{
      readonly optional: Schema.Literal<true>;
      readonly maximum: Schema.Literal<"half_current_speed">;
      readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
    }>;
  }>,
  MonkInitiativeFocusRecoveryMechanicsCodec,
  MartialArtsSelfHealingMechanicsCodec,
  SpellSlotHealingModifierMechanicsCodec,
  SpellSlotHealingCasterRecoveryMechanicsCodec,
  MagicActionHealingPoolMechanicsCodec,
  MagicActionAreaSaveDamageHealingMechanicsCodec,
  EnemyZeroHitPointTemporaryHitPointsMechanicsCodec,
  BonusActionDelegatedStandardActionsMechanicsCodec,
  RemarkableAthleteMechanicsCodec,
  OpenHandTechniqueMechanicsCodec,
  StunningStrikeMechanicsCodec,
  CunningStrikeMechanicsCodec,
  BrutalStrikeMechanicsCodec,
  IndomitableMechanicsCodec,
  TacticalMasterMechanicsCodec,
  MagicActionSaveGatedConditionMechanicsCodec,
  AcrobaticMovementMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"self_restoration">;
    readonly timing: Schema.Literal<"end_of_your_turn">;
    readonly removableConditions: Schema.Tuple<
      readonly [
        Schema.Literal<"charmed">,
        Schema.Literal<"frightened">,
        Schema.Literal<"poisoned">,
      ]
    >;
    readonly foodAndDrinkExhaustionPrevented: Schema.Literal<true>;
  }>,
  SupremeSneakMechanicsCodec,
  SacredWeaponMechanicsCodec,
  HuntersPreyMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"marked_creature_defenses_disclosure">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"marked_damage_secondary_target">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"deal_damage_to_creature_marked_by_your_spell">;
    }>;
    readonly optional: Schema.Literal<true>;
    readonly usageLimit: Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>;
    readonly target: Schema.Struct<{
      readonly kind: Schema.Literal<"different_creature_you_can_see">;
      readonly withinFeetOfOriginalTarget: Schema.Literal<30>;
    }>;
    readonly damage: Schema.Struct<{
      readonly kind: Schema.Literal<"marked_spell_extra_damage">;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"spell_concentration_damage_protection">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"attack_roll_defense_choice">;
    readonly choice: Schema.Struct<{
      readonly kind: Schema.Literal<"choose_one">;
      readonly replaceOn: Schema.Literal<"short_or_long_rest">;
    }>;
    readonly options: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly trigger: Schema.Struct<{
            readonly kind: Schema.Literal<"opportunity_attack">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"disadvantage">;
          }>;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly trigger: Schema.Struct<{
            readonly kind: Schema.Literal<"hit_by_attack_roll">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"disadvantage">;
            readonly appliesTo: Schema.Literal<"same_attacker_against_self">;
            readonly until: Schema.Literal<"end_of_current_turn">;
          }>;
        }>,
      ]
    >;
  }>,
  SteadyAimMechanicsCodec,
  D20TestDieMinimumMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"saving_throw_proficiency_grant">;
    readonly abilities: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
  }>,
  PotentCantripMechanicsCodec,
  ClassCantripDamageAbilityModifierMechanicsCodec,
  PreparedSpellListExpansionMechanicsCodec,
  ResourceExchangesMechanicsCodec,
  FeatureAugmentMechanicsCodec,
  EmanationAuraMechanicsCodec,
  ChosenPreparedSpellAccessMechanicsCodec,
  PreparedSpellRestReplacementMechanicsCodec,
  CombatTurnStartHeroicInspirationMechanicsCodec,
];
type ClassFeatureMechanicsCodec = Schema.Union<
  typeof classFeatureMechanicsMembers
>;
export type ClassFeatureMechanics =
  Schema.Schema.Type<ClassFeatureMechanicsCodec>;
export declare const ClassFeatureMechanicsSchema: ClassFeatureMechanicsCodec;
declare const classGeneralFeatureMechanicsMembers: readonly [
  ClassFeatureComponentMechanicsCodec,
  CompositeClassFeatureMechanicsCodec,
  ClassCantripDamageAbilityModifierMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"ongoing_feature_activation_movement_rider">;
    readonly activatesWith: Schema.Struct<{
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>;
    readonly movement: Schema.Struct<{
      readonly optional: Schema.Literal<true>;
      readonly maximum: Schema.Literal<"half_current_speed">;
      readonly opportunityAttacks: Schema.Literal<"ordinary">;
    }>;
  }>,
  ClassFeatureAcquisitionChoiceMechanicsCodec,
  ClassFeatureResourceContainerMechanicsCodec,
  ClassFeatureResourcePoolMechanicsCodec,
  WeaponMasteryChoiceMechanicsCodec,
  BonusActionDelegatedStandardActionsMechanicsCodec,
];
type ClassGeneralFeatureMechanicsCodec = Schema.Union<
  typeof classGeneralFeatureMechanicsMembers
>;
export type ClassGeneralFeatureMechanics =
  Schema.Schema.Type<ClassGeneralFeatureMechanicsCodec>;
export declare const ClassGeneralFeatureMechanicsSchema: ClassGeneralFeatureMechanicsCodec;
declare const bardClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  PreparedSpellListExpansionMechanicsCodec,
  ResourceRecoveryMechanicsCodec,
  ChosenPreparedSpellAccessMechanicsCodec,
];
type BardClassFeatureMechanicsCodec = Schema.Union<
  typeof bardClassFeatureMechanicsMembers
>;
export type BardClassFeatureMechanics =
  Schema.Schema.Type<BardClassFeatureMechanicsCodec>;
export declare const BardClassFeatureMechanicsSchema: BardClassFeatureMechanicsCodec;
declare const clericClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  SpellSlotHealingModifierMechanicsCodec,
  SpellSlotHealingCasterRecoveryMechanicsCodec,
  MagicActionHealingPoolMechanicsCodec,
  MagicActionSaveGatedConditionMechanicsCodec,
  FeatureAugmentMechanicsCodec,
];
type ClericClassFeatureMechanicsCodec = Schema.Union<
  typeof clericClassFeatureMechanicsMembers
>;
export type ClericClassFeatureMechanics =
  Schema.Schema.Type<ClericClassFeatureMechanicsCodec>;
export declare const ClericClassFeatureMechanicsSchema: ClericClassFeatureMechanicsCodec;
declare const druidClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  DruidWildCompanionSpellCastMechanicsCodec,
  MagicActionAreaSaveDamageHealingMechanicsCodec,
  CircleSpellRecoveryMechanicsCodec,
  ResourceExchangesMechanicsCodec,
];
type DruidClassFeatureMechanicsCodec = Schema.Union<
  typeof druidClassFeatureMechanicsMembers
>;
export type DruidClassFeatureMechanics =
  Schema.Schema.Type<DruidClassFeatureMechanicsCodec>;
export declare const DruidClassFeatureMechanicsSchema: DruidClassFeatureMechanicsCodec;
declare const wizardClassFeatureMechanicsMembers: readonly [
  PreparedSpellRestReplacementMechanicsCodec,
  ClassGeneralFeatureMechanicsCodec,
  SpellbookRitualAccessMechanicsCodec,
  ResourceRecoveryMechanicsCodec,
  WizardSpellbookLearningMechanicsCodec,
  PotentCantripMechanicsCodec,
];
type WizardClassFeatureMechanicsCodec = Schema.Union<
  typeof wizardClassFeatureMechanicsMembers
>;
export type WizardClassFeatureMechanics =
  Schema.Schema.Type<WizardClassFeatureMechanicsCodec>;
export declare const WizardClassFeatureMechanicsSchema: WizardClassFeatureMechanicsCodec;
declare const barbarianClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  FeatureAugmentMechanicsCodec,
  BrutalStrikeMechanicsCodec,
];
type BarbarianClassFeatureMechanicsCodec = Schema.Union<
  typeof barbarianClassFeatureMechanicsMembers
>;
export type BarbarianClassFeatureMechanics =
  Schema.Schema.Type<BarbarianClassFeatureMechanicsCodec>;
export declare const BarbarianClassFeatureMechanicsSchema: BarbarianClassFeatureMechanicsCodec;
declare const fighterClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  FailedAbilityCheckResourceBoostMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"bonus_action_healing_movement_rider">;
    readonly activatesWith: Schema.Struct<{
      readonly resourceUnitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
    }>;
    readonly movement: Schema.Struct<{
      readonly optional: Schema.Literal<true>;
      readonly maximum: Schema.Literal<"half_current_speed">;
      readonly opportunityAttacks: Schema.Literal<"does_not_provoke">;
    }>;
  }>,
  IndomitableMechanicsCodec,
  TacticalMasterMechanicsCodec,
  RemarkableAthleteMechanicsCodec,
  CombatTurnStartHeroicInspirationMechanicsCodec,
];
type FighterClassFeatureMechanicsCodec = Schema.Union<
  typeof fighterClassFeatureMechanicsMembers
>;
export type FighterClassFeatureMechanics =
  Schema.Schema.Type<FighterClassFeatureMechanicsCodec>;
export declare const FighterClassFeatureMechanicsSchema: FighterClassFeatureMechanicsCodec;
declare const monkClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  MonkInitiativeFocusRecoveryMechanicsCodec,
  MartialArtsSelfHealingMechanicsCodec,
  AcrobaticMovementMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"self_restoration">;
    readonly timing: Schema.Literal<"end_of_your_turn">;
    readonly removableConditions: Schema.Tuple<
      readonly [
        Schema.Literal<"charmed">,
        Schema.Literal<"frightened">,
        Schema.Literal<"poisoned">,
      ]
    >;
    readonly foodAndDrinkExhaustionPrevented: Schema.Literal<true>;
  }>,
  OpenHandTechniqueMechanicsCodec,
  StunningStrikeMechanicsCodec,
];
type MonkClassFeatureMechanicsCodec = Schema.Union<
  typeof monkClassFeatureMechanicsMembers
>;
export type MonkClassFeatureMechanics =
  Schema.Schema.Type<MonkClassFeatureMechanicsCodec>;
export declare const MonkClassFeatureMechanicsSchema: MonkClassFeatureMechanicsCodec;
declare const paladinClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  MagicActionSaveGatedConditionMechanicsCodec,
  SacredWeaponMechanicsCodec,
  EmanationAuraMechanicsCodec,
  FeatureAugmentMechanicsCodec,
];
type PaladinClassFeatureMechanicsCodec = Schema.Union<
  typeof paladinClassFeatureMechanicsMembers
>;
export type PaladinClassFeatureMechanics =
  Schema.Schema.Type<PaladinClassFeatureMechanicsCodec>;
export declare const PaladinClassFeatureMechanicsSchema: PaladinClassFeatureMechanicsCodec;
declare const rangerClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  HuntersPreyMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"marked_creature_defenses_disclosure">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"marked_damage_secondary_target">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"deal_damage_to_creature_marked_by_your_spell">;
    }>;
    readonly optional: Schema.Literal<true>;
    readonly usageLimit: Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>;
    readonly target: Schema.Struct<{
      readonly kind: Schema.Literal<"different_creature_you_can_see">;
      readonly withinFeetOfOriginalTarget: Schema.Literal<30>;
    }>;
    readonly damage: Schema.Struct<{
      readonly kind: Schema.Literal<"marked_spell_extra_damage">;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"spell_concentration_damage_protection">;
    readonly spellId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"attack_roll_defense_choice">;
    readonly choice: Schema.Struct<{
      readonly kind: Schema.Literal<"choose_one">;
      readonly replaceOn: Schema.Literal<"short_or_long_rest">;
    }>;
    readonly options: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly trigger: Schema.Struct<{
            readonly kind: Schema.Literal<"opportunity_attack">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"disadvantage">;
          }>;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly trigger: Schema.Struct<{
            readonly kind: Schema.Literal<"hit_by_attack_roll">;
          }>;
          readonly attackRoll: Schema.Struct<{
            readonly mode: Schema.Literal<"disadvantage">;
            readonly appliesTo: Schema.Literal<"same_attacker_against_self">;
            readonly until: Schema.Literal<"end_of_current_turn">;
          }>;
        }>,
      ]
    >;
  }>,
];
type RangerClassFeatureMechanicsCodec = Schema.Union<
  typeof rangerClassFeatureMechanicsMembers
>;
export type RangerClassFeatureMechanics =
  Schema.Schema.Type<RangerClassFeatureMechanicsCodec>;
export declare const RangerClassFeatureMechanicsSchema: RangerClassFeatureMechanicsCodec;
declare const rogueClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  CunningStrikeMechanicsCodec,
  SupremeSneakMechanicsCodec,
  SteadyAimMechanicsCodec,
  D20TestDieMinimumMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"saving_throw_proficiency_grant">;
    readonly abilities: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
  }>,
];
type RogueClassFeatureMechanicsCodec = Schema.Union<
  typeof rogueClassFeatureMechanicsMembers
>;
export type RogueClassFeatureMechanics =
  Schema.Schema.Type<RogueClassFeatureMechanicsCodec>;
export declare const RogueClassFeatureMechanicsSchema: RogueClassFeatureMechanicsCodec;
declare const sorcererClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  SorcererMetamagicMechanicsCodec,
  ResourceRecoveryMechanicsCodec,
  FeatureAugmentMechanicsCodec,
];
type SorcererClassFeatureMechanicsCodec = Schema.Union<
  typeof sorcererClassFeatureMechanicsMembers
>;
export type SorcererClassFeatureMechanics =
  Schema.Schema.Type<SorcererClassFeatureMechanicsCodec>;
export declare const SorcererClassFeatureMechanicsSchema: SorcererClassFeatureMechanicsCodec;
declare const warlockClassFeatureMechanicsMembers: readonly [
  ClassGeneralFeatureMechanicsCodec,
  FeatureChoiceMechanicsCodec,
  ClassSpellcastingProjectionMechanicsCodec,
  ResourceRecoveryMechanicsCodec,
  EnemyZeroHitPointTemporaryHitPointsMechanicsCodec,
  D20TestFeatureDieMechanicsCodec,
];
type WarlockClassFeatureMechanicsCodec = Schema.Union<
  typeof warlockClassFeatureMechanicsMembers
>;
export type WarlockClassFeatureMechanics =
  Schema.Schema.Type<WarlockClassFeatureMechanicsCodec>;
export declare const WarlockClassFeatureMechanicsSchema: WarlockClassFeatureMechanicsCodec;
/** Sneak Attack's roll requirement, checked beside its Attack Outcome Trigger. */
export declare const AttackDamageRiderRollEligibilitySchema: Schema.Literal<"advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage">;
/** Frenzy's prerequisite, checked beside its Attack Outcome Trigger. */
export declare const AttackDamageRiderPrerequisiteSchema: Schema.Literal<"rage_active_and_reckless_attack_used_this_turn">;
/** Frenzy's limit: only the first target hit on the turn takes the damage. */
export declare const AttackDamageRiderHitLimitSchema: Schema.Literal<"first_target_hit_this_turn">;
export declare const ClassLevelDamageDiceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"class_level_table">;
  readonly dieSize: Schema.Number;
  readonly dice: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly atLevel: Schema.Number;
      readonly count: Schema.Number;
    }>
  >;
}>;
export declare const RageDamageBonusDiceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"rage_damage_bonus">;
  readonly dieSize: Schema.Literal<6>;
}>;
/**
 * Extra attack damage of one type its owner chooses from the options when the
 * hit lands (Divine Strike's "Necrotic or Radiant damage (your choice)").
 */
export declare const ChooseOneAttackDamageTypeSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"choose_one_from">;
  readonly options: Schema.NonEmptyArray<
    Schema.Literals<
      readonly [
        "bludgeoning",
        "piercing",
        "slashing",
        "acid",
        "cold",
        "fire",
        "force",
        "lightning",
        "necrotic",
        "poison",
        "psychic",
        "radiant",
        "thunder",
      ]
    >
  >;
}>;
/** The type of extra attack damage: the attack's own, or one chosen at the hit. */
export declare const AttackDamageRiderDamageTypeSchema: Schema.Union<
  readonly [
    Schema.Literal<"same_as_attack">,
    Schema.Struct<{
      readonly kind: Schema.Literal<"choose_one_from">;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >
      >;
    }>,
  ]
>;
export declare const AddAttackDamageDiceRiderSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"add_attack_damage_dice">;
  readonly dice: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"class_level_table">;
        readonly dieSize: Schema.Number;
        readonly dice: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"rage_damage_bonus">;
        readonly dieSize: Schema.Literal<6>;
      }>,
    ]
  >;
  readonly damageType: Schema.Union<
    readonly [
      Schema.Literal<"same_as_attack">,
      Schema.Struct<{
        readonly kind: Schema.Literal<"choose_one_from">;
        readonly options: Schema.NonEmptyArray<
          Schema.Literals<
            readonly [
              "bludgeoning",
              "piercing",
              "slashing",
              "acid",
              "cold",
              "fire",
              "force",
              "lightning",
              "necrotic",
              "poison",
              "psychic",
              "radiant",
              "thunder",
            ]
          >
        >;
      }>,
    ]
  >;
}>;
export declare const ModifyRollAdvantageRiderSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"modify_roll_advantage">;
  readonly mode: Schema.Literals<readonly ["advantage", "disadvantage"]>;
  readonly on: Schema.$Array<
    Schema.Literals<
      readonly [
        "attack_roll",
        "spell_attack_roll",
        "saving_throw",
        "ability_check",
        "initiative",
        "death_saving_throw",
      ]
    >
  >;
  readonly count: Schema.Finite;
  readonly expiresOn: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"target_uses_or_turn_start">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"end_of_next_turn">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"caster_turn_start">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
      }>,
    ]
  >;
}>;
export declare const SaveGateRiderResultSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"apply_condition">;
      readonly condition: Schema.Literals<
        readonly [
          "blinded",
          "charmed",
          "deafened",
          "exhaustion",
          "frightened",
          "grappled",
          "incapacitated",
          "invisible",
          "paralyzed",
          "petrified",
          "poisoned",
          "prone",
          "restrained",
          "stunned",
          "unconscious",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>,
  ]
>;
export declare const SaveGateRiderSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"save_gate">;
  readonly ability: Schema.Literals<
    readonly ["str", "dex", "con", "int", "wis", "cha"]
  >;
  readonly dc: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"caster_spell_save_dc">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly dc: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"weapon_attack_dc">;
        readonly base: Schema.Finite;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"innate_dc">;
        readonly base: Schema.Finite;
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
      }>,
    ]
  >;
  readonly onFail: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"apply_condition">;
        readonly condition: Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "exhaustion",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly onSuccess: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"apply_condition">;
        readonly condition: Schema.Literals<
          readonly [
            "blinded",
            "charmed",
            "deafened",
            "exhaustion",
            "frightened",
            "grappled",
            "incapacitated",
            "invisible",
            "paralyzed",
            "petrified",
            "poisoned",
            "prone",
            "restrained",
            "stunned",
            "unconscious",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
}>;
export declare const SapMasteryEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"modify_roll_advantage">;
  readonly mode: Schema.Literal<"disadvantage">;
  readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
  readonly count: Schema.Literal<1>;
  readonly expiresOn: Schema.Struct<{
    readonly kind: Schema.Literal<"target_uses_or_turn_start">;
  }>;
}>;
export declare const ToppleMasteryEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"save_gate">;
  readonly ability: Schema.Literal<"con">;
  readonly dc: Schema.Struct<{
    readonly kind: Schema.Literal<"weapon_attack_dc">;
    readonly base: Schema.Literal<8>;
  }>;
  readonly onFail: Schema.Struct<{
    readonly kind: Schema.Literal<"apply_condition">;
    readonly condition: Schema.Literal<"prone">;
  }>;
  readonly onSuccess: Schema.Struct<{
    readonly kind: Schema.Literal<"none">;
  }>;
}>;
export declare const PushMasteryEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"push_creature">;
  readonly maxDistanceFeet: Schema.Literal<10>;
  readonly direction: Schema.Literal<"straight_away_from_self">;
  readonly maximumTargetSize: Schema.Literal<"large">;
}>;
export declare const SlowMasteryEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"speed_delta">;
  readonly deltaFeet: Schema.Literal<-10>;
  readonly maximumReductionFeet: Schema.Literal<10>;
  readonly expiresOn: Schema.Struct<{
    readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
  }>;
}>;
export declare const VexMasteryEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"modify_roll_advantage">;
  readonly mode: Schema.Literal<"advantage">;
  readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
  readonly count: Schema.Literal<1>;
  readonly expiresOn: Schema.Struct<{
    readonly kind: Schema.Literal<"end_of_next_turn">;
  }>;
}>;
declare const saveDamageReplacementMechanicsFields: {
  readonly family: Schema.Literal<"save_damage_replacement">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"saving_throw_damage">;
    readonly ability: Schema.Literals<
      readonly ["str", "dex", "con", "int", "wis", "cha"]
    >;
    readonly successDamage: Schema.Literal<"half_damage">;
  }>;
  readonly replacement: Schema.Struct<{
    readonly onSuccess: Schema.Literal<"no_damage">;
    readonly onFail: Schema.Literal<"half_damage">;
  }>;
  readonly suppressedBy: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly kind: Schema.Literal<"condition">;
      readonly condition: Schema.Literal<"incapacitated">;
    }>
  >;
};
type SaveDamageReplacementMechanicsCodec = Schema.Struct<
  typeof saveDamageReplacementMechanicsFields
>;
export declare const SaveDamageReplacementMechanicsSchema: SaveDamageReplacementMechanicsCodec;
declare const reactionRollOrDamageReductionMechanicsMembers: readonly [
  Schema.Struct<{
    readonly family: Schema.Literal<"reaction_roll_or_damage_reduction">;
    readonly resourceUnitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly modifiers: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_attack_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"ability_check_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_ability_check">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"damage_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_makes_damage_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"hit_by_attack_roll">;
              readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
              readonly damageIncludes: Schema.optionalKey<Schema.Never>;
              readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
            }>;
            readonly reduction: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"half_damage">;
                  readonly rounding: Schema.Literal<"down">;
                }>,
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.NonEmptyArray<
                    Schema.Literals<
                      readonly [
                        "bludgeoning",
                        "piercing",
                        "slashing",
                        "acid",
                        "cold",
                        "fire",
                        "force",
                        "lightning",
                        "necrotic",
                        "poison",
                        "psychic",
                        "radiant",
                        "thunder",
                      ]
                    >
                  >;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.optionalKey<Schema.Never>;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
                }>,
              ]
            >;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"dice_plus_ability_modifier_plus_class_level">;
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literal<10>;
              }>;
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly zeroDamageRedirect: Schema.Struct<{
              readonly spends: Schema.Struct<{
                readonly resourceUnitId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly amount: Schema.Literal<1>;
              }>;
              readonly save: Schema.Struct<{
                readonly ability: Schema.Literal<"dex">;
                readonly dc: Schema.Struct<{
                  readonly kind: Schema.Literal<"ability_plus_proficiency">;
                  readonly base: Schema.Literal<8>;
                  readonly ability: Schema.Literal<"wis">;
                }>;
              }>;
              readonly damage: Schema.Struct<{
                readonly dice: Schema.Struct<{
                  readonly dice: Schema.Literal<2>;
                  readonly dieSize: Schema.Struct<{
                    readonly kind: Schema.Literal<"martial_arts_die">;
                  }>;
                }>;
                readonly ability: Schema.Literal<"dex">;
                readonly damageType: Schema.Struct<{
                  readonly kind: Schema.Literal<"same_type_dealt_by_attack">;
                }>;
              }>;
              readonly targetGate: Schema.Struct<{
                readonly melee: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_5_feet">;
                }>;
                readonly ranged: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_60_feet_without_total_cover">;
                }>;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fall_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_falls">;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"class_level_multiplier">;
              readonly multiplier: Schema.Number;
            }>;
          }>,
        ]
      >
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"reaction_roll_or_damage_reduction">;
    readonly modifiers: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_attack_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"ability_check_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_ability_check">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"damage_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_makes_damage_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"hit_by_attack_roll">;
              readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
              readonly damageIncludes: Schema.optionalKey<Schema.Never>;
              readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
            }>;
            readonly reduction: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"half_damage">;
                  readonly rounding: Schema.Literal<"down">;
                }>,
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.NonEmptyArray<
                    Schema.Literals<
                      readonly [
                        "bludgeoning",
                        "piercing",
                        "slashing",
                        "acid",
                        "cold",
                        "fire",
                        "force",
                        "lightning",
                        "necrotic",
                        "poison",
                        "psychic",
                        "radiant",
                        "thunder",
                      ]
                    >
                  >;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.optionalKey<Schema.Never>;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
                }>,
              ]
            >;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"dice_plus_ability_modifier_plus_class_level">;
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literal<10>;
              }>;
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly zeroDamageRedirect: Schema.Struct<{
              readonly spends: Schema.Struct<{
                readonly resourceUnitId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly amount: Schema.Literal<1>;
              }>;
              readonly save: Schema.Struct<{
                readonly ability: Schema.Literal<"dex">;
                readonly dc: Schema.Struct<{
                  readonly kind: Schema.Literal<"ability_plus_proficiency">;
                  readonly base: Schema.Literal<8>;
                  readonly ability: Schema.Literal<"wis">;
                }>;
              }>;
              readonly damage: Schema.Struct<{
                readonly dice: Schema.Struct<{
                  readonly dice: Schema.Literal<2>;
                  readonly dieSize: Schema.Struct<{
                    readonly kind: Schema.Literal<"martial_arts_die">;
                  }>;
                }>;
                readonly ability: Schema.Literal<"dex">;
                readonly damageType: Schema.Struct<{
                  readonly kind: Schema.Literal<"same_type_dealt_by_attack">;
                }>;
              }>;
              readonly targetGate: Schema.Struct<{
                readonly melee: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_5_feet">;
                }>;
                readonly ranged: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_60_feet_without_total_cover">;
                }>;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fall_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_falls">;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"class_level_multiplier">;
              readonly multiplier: Schema.Number;
            }>;
          }>,
        ]
      >
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"reaction_roll_or_damage_reduction">;
    readonly resource: ActivationResourceCodec;
    readonly resetCadence: ResetCadenceCodec;
    readonly modifiers: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_attack_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"ability_check_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_succeeds_ability_check">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"damage_roll_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_makes_damage_roll">;
              readonly rangeFeet: Schema.Number;
              readonly requiresVisibleCreature: Schema.Boolean;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"bardic_inspiration_die">;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"hit_by_attack_roll">;
              readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
              readonly damageIncludes: Schema.optionalKey<Schema.Never>;
              readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
            }>;
            readonly reduction: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"half_damage">;
                  readonly rounding: Schema.Literal<"down">;
                }>,
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"attack_damage_reduction">;
            readonly trigger: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.NonEmptyArray<
                    Schema.Literals<
                      readonly [
                        "bludgeoning",
                        "piercing",
                        "slashing",
                        "acid",
                        "cold",
                        "fire",
                        "force",
                        "lightning",
                        "necrotic",
                        "poison",
                        "psychic",
                        "radiant",
                        "thunder",
                      ]
                    >
                  >;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"hit_by_attack_roll">;
                  readonly requiresVisibleAttacker: Schema.optionalKey<Schema.Boolean>;
                  readonly damageIncludes: Schema.optionalKey<Schema.Never>;
                  readonly anyDamageTypeAtClassLevel: Schema.optionalKey<Schema.Never>;
                }>,
              ]
            >;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"dice_plus_ability_modifier_plus_class_level">;
              readonly dice: Schema.Struct<{
                readonly dice: Schema.Literal<1>;
                readonly dieSize: Schema.Literal<10>;
              }>;
              readonly ability: Schema.Literal<"dex">;
            }>;
            readonly zeroDamageRedirect: Schema.Struct<{
              readonly spends: Schema.Struct<{
                readonly resourceUnitId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly amount: Schema.Literal<1>;
              }>;
              readonly save: Schema.Struct<{
                readonly ability: Schema.Literal<"dex">;
                readonly dc: Schema.Struct<{
                  readonly kind: Schema.Literal<"ability_plus_proficiency">;
                  readonly base: Schema.Literal<8>;
                  readonly ability: Schema.Literal<"wis">;
                }>;
              }>;
              readonly damage: Schema.Struct<{
                readonly dice: Schema.Struct<{
                  readonly dice: Schema.Literal<2>;
                  readonly dieSize: Schema.Struct<{
                    readonly kind: Schema.Literal<"martial_arts_die">;
                  }>;
                }>;
                readonly ability: Schema.Literal<"dex">;
                readonly damageType: Schema.Struct<{
                  readonly kind: Schema.Literal<"same_type_dealt_by_attack">;
                }>;
              }>;
              readonly targetGate: Schema.Struct<{
                readonly melee: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_5_feet">;
                }>;
                readonly ranged: Schema.Struct<{
                  readonly kind: Schema.Literal<"visible_within_60_feet_without_total_cover">;
                }>;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fall_damage_reduction">;
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"creature_falls">;
            }>;
            readonly reduction: Schema.Struct<{
              readonly kind: Schema.Literal<"class_level_multiplier">;
              readonly multiplier: Schema.Number;
            }>;
          }>,
        ]
      >
    >;
  }>,
];
type ReactionRollOrDamageReductionMechanicsCodec = Schema.Union<
  typeof reactionRollOrDamageReductionMechanicsMembers
>;
export declare const ReactionRollOrDamageReductionMechanicsSchema: ReactionRollOrDamageReductionMechanicsCodec;
export declare const RerollWeaponDamageDiceRiderSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"reroll_weapon_damage_dice">;
  readonly diceScope: Schema.Literal<"weapon_damage_dice">;
  readonly choose: Schema.Literal<"either_roll">;
}>;
export declare const WeaponHitMasteryEffectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"push_creature">;
      readonly maxDistanceFeet: Schema.Literal<10>;
      readonly direction: Schema.Literal<"straight_away_from_self">;
      readonly maximumTargetSize: Schema.Literal<"large">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"modify_roll_advantage">;
      readonly mode: Schema.Literal<"disadvantage">;
      readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
      readonly count: Schema.Literal<1>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"target_uses_or_turn_start">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"save_gate">;
      readonly ability: Schema.Literal<"con">;
      readonly dc: Schema.Struct<{
        readonly kind: Schema.Literal<"weapon_attack_dc">;
        readonly base: Schema.Literal<8>;
      }>;
      readonly onFail: Schema.Struct<{
        readonly kind: Schema.Literal<"apply_condition">;
        readonly condition: Schema.Literal<"prone">;
      }>;
      readonly onSuccess: Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>;
    }>,
  ]
>;
export declare const MasteryEffectSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"push_creature">;
          readonly maxDistanceFeet: Schema.Literal<10>;
          readonly direction: Schema.Literal<"straight_away_from_self">;
          readonly maximumTargetSize: Schema.Literal<"large">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"modify_roll_advantage">;
          readonly mode: Schema.Literal<"disadvantage">;
          readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
          readonly count: Schema.Literal<1>;
          readonly expiresOn: Schema.Struct<{
            readonly kind: Schema.Literal<"target_uses_or_turn_start">;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"save_gate">;
          readonly ability: Schema.Literal<"con">;
          readonly dc: Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_attack_dc">;
            readonly base: Schema.Literal<8>;
          }>;
          readonly onFail: Schema.Struct<{
            readonly kind: Schema.Literal<"apply_condition">;
            readonly condition: Schema.Literal<"prone">;
          }>;
          readonly onSuccess: Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"speed_delta">;
      readonly deltaFeet: Schema.Literal<-10>;
      readonly maximumReductionFeet: Schema.Literal<10>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"modify_roll_advantage">;
      readonly mode: Schema.Literal<"advantage">;
      readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
      readonly count: Schema.Literal<1>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"end_of_next_turn">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"follow_up_attack">;
      readonly weapon: Schema.Literal<"same_weapon">;
      readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
      readonly target: Schema.Struct<{
        readonly kind: Schema.Literal<"different_creature_near_first_target">;
        readonly withinFeetOfFirstTarget: Schema.Literal<5>;
        readonly alsoWithin: Schema.Literals<
          readonly ["your_reach", "weapon_range"]
        >;
        readonly notAttackedThisTurn: Schema.Boolean;
      }>;
      readonly damageAbilityModifier: Schema.Literals<
        readonly ["added", "negative_only"]
      >;
    }>,
  ]
>;
export declare const OnHitRiderEffectSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"push_creature">;
              readonly maxDistanceFeet: Schema.Literal<10>;
              readonly direction: Schema.Literal<"straight_away_from_self">;
              readonly maximumTargetSize: Schema.Literal<"large">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"modify_roll_advantage">;
              readonly mode: Schema.Literal<"disadvantage">;
              readonly on: Schema.Tuple<
                readonly [Schema.Literal<"attack_roll">]
              >;
              readonly count: Schema.Literal<1>;
              readonly expiresOn: Schema.Struct<{
                readonly kind: Schema.Literal<"target_uses_or_turn_start">;
              }>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"save_gate">;
              readonly ability: Schema.Literal<"con">;
              readonly dc: Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_attack_dc">;
                readonly base: Schema.Literal<8>;
              }>;
              readonly onFail: Schema.Struct<{
                readonly kind: Schema.Literal<"apply_condition">;
                readonly condition: Schema.Literal<"prone">;
              }>;
              readonly onSuccess: Schema.Struct<{
                readonly kind: Schema.Literal<"none">;
              }>;
            }>,
          ]
        >,
        Schema.Struct<{
          readonly kind: Schema.Literal<"speed_delta">;
          readonly deltaFeet: Schema.Literal<-10>;
          readonly maximumReductionFeet: Schema.Literal<10>;
          readonly expiresOn: Schema.Struct<{
            readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"modify_roll_advantage">;
          readonly mode: Schema.Literal<"advantage">;
          readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
          readonly count: Schema.Literal<1>;
          readonly expiresOn: Schema.Struct<{
            readonly kind: Schema.Literal<"end_of_next_turn">;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"follow_up_attack">;
          readonly weapon: Schema.Literal<"same_weapon">;
          readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
          readonly target: Schema.Struct<{
            readonly kind: Schema.Literal<"different_creature_near_first_target">;
            readonly withinFeetOfFirstTarget: Schema.Literal<5>;
            readonly alsoWithin: Schema.Literals<
              readonly ["your_reach", "weapon_range"]
            >;
            readonly notAttackedThisTurn: Schema.Boolean;
          }>;
          readonly damageAbilityModifier: Schema.Literals<
            readonly ["added", "negative_only"]
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"reroll_weapon_damage_dice">;
      readonly diceScope: Schema.Literal<"weapon_damage_dice">;
      readonly choose: Schema.Literal<"either_roll">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"add_attack_damage_dice">;
      readonly dice: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"class_level_table">;
            readonly dieSize: Schema.Number;
            readonly dice: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"rage_damage_bonus">;
            readonly dieSize: Schema.Literal<6>;
          }>,
        ]
      >;
      readonly damageType: Schema.Union<
        readonly [
          Schema.Literal<"same_as_attack">,
          Schema.Struct<{
            readonly kind: Schema.Literal<"choose_one_from">;
            readonly options: Schema.NonEmptyArray<
              Schema.Literals<
                readonly [
                  "bludgeoning",
                  "piercing",
                  "slashing",
                  "acid",
                  "cold",
                  "fire",
                  "force",
                  "lightning",
                  "necrotic",
                  "poison",
                  "psychic",
                  "radiant",
                  "thunder",
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
  ]
>;
export declare const SapMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<false>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"modify_roll_advantage">;
    readonly mode: Schema.Literal<"disadvantage">;
    readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
    readonly count: Schema.Literal<1>;
    readonly expiresOn: Schema.Struct<{
      readonly kind: Schema.Literal<"target_uses_or_turn_start">;
    }>;
  }>;
}>;
export declare const PushMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"push_creature">;
    readonly maxDistanceFeet: Schema.Literal<10>;
    readonly direction: Schema.Literal<"straight_away_from_self">;
    readonly maximumTargetSize: Schema.Literal<"large">;
  }>;
}>;
export declare const ToppleMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"save_gate">;
    readonly ability: Schema.Literal<"con">;
    readonly dc: Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_attack_dc">;
      readonly base: Schema.Literal<8>;
    }>;
    readonly onFail: Schema.Struct<{
      readonly kind: Schema.Literal<"apply_condition">;
      readonly condition: Schema.Literal<"prone">;
    }>;
    readonly onSuccess: Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>;
  }>;
}>;
export declare const SlowMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_damage_dealt">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"speed_delta">;
    readonly deltaFeet: Schema.Literal<-10>;
    readonly maximumReductionFeet: Schema.Literal<10>;
    readonly expiresOn: Schema.Struct<{
      readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
    }>;
  }>;
}>;
export declare const VexMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<false>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_damage_dealt">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"modify_roll_advantage">;
    readonly mode: Schema.Literal<"advantage">;
    readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
    readonly count: Schema.Literal<1>;
    readonly expiresOn: Schema.Struct<{
      readonly kind: Schema.Literal<"end_of_next_turn">;
    }>;
  }>;
}>;
export declare const CleaveMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"follow_up_attack">;
    readonly weapon: Schema.Literal<"same_weapon">;
    readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
    readonly target: Schema.Struct<{
      readonly kind: Schema.Literal<"different_creature_near_first_target">;
      readonly withinFeetOfFirstTarget: Schema.Literal<5>;
      readonly alsoWithin: Schema.Literals<
        readonly ["your_reach", "weapon_range"]
      >;
      readonly notAttackedThisTurn: Schema.Boolean;
    }>;
    readonly damageAbilityModifier: Schema.Literals<
      readonly ["added", "negative_only"]
    >;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
}>;
export declare const GrazeMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"weapon_attack_miss_damage">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_missed">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"deal_weapon_damage">;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_ability_modifier">;
    }>;
    readonly damageType: Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_damage_type">;
    }>;
    readonly increaseLimit: Schema.Literal<"attack_ability_modifier_only">;
  }>;
}>;
export declare const NickMasteryMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"light_property_extra_attack_timing">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"light_property_extra_attack">;
  }>;
  readonly replacement: Schema.Struct<{
    readonly from: Schema.Literal<"bonus_action">;
    readonly to: Schema.Literal<"attack_action">;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
}>;
declare const onHitMasteryMechanicsMembers: readonly [
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"push_creature">;
      readonly maxDistanceFeet: Schema.Literal<10>;
      readonly direction: Schema.Literal<"straight_away_from_self">;
      readonly maximumTargetSize: Schema.Literal<"large">;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<false>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"modify_roll_advantage">;
      readonly mode: Schema.Literal<"disadvantage">;
      readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
      readonly count: Schema.Literal<1>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"target_uses_or_turn_start">;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_damage_dealt">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"speed_delta">;
      readonly deltaFeet: Schema.Literal<-10>;
      readonly maximumReductionFeet: Schema.Literal<10>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"start_of_attacker_next_turn">;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"save_gate">;
      readonly ability: Schema.Literal<"con">;
      readonly dc: Schema.Struct<{
        readonly kind: Schema.Literal<"weapon_attack_dc">;
        readonly base: Schema.Literal<8>;
      }>;
      readonly onFail: Schema.Struct<{
        readonly kind: Schema.Literal<"apply_condition">;
        readonly condition: Schema.Literal<"prone">;
      }>;
      readonly onSuccess: Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<false>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_damage_dealt">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"modify_roll_advantage">;
      readonly mode: Schema.Literal<"advantage">;
      readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
      readonly count: Schema.Literal<1>;
      readonly expiresOn: Schema.Struct<{
        readonly kind: Schema.Literal<"end_of_next_turn">;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"follow_up_attack">;
      readonly weapon: Schema.Literal<"same_weapon">;
      readonly attackRange: Schema.Literals<readonly ["melee", "any"]>;
      readonly target: Schema.Struct<{
        readonly kind: Schema.Literal<"different_creature_near_first_target">;
        readonly withinFeetOfFirstTarget: Schema.Literal<5>;
        readonly alsoWithin: Schema.Literals<
          readonly ["your_reach", "weapon_range"]
        >;
        readonly notAttackedThisTurn: Schema.Boolean;
      }>;
      readonly damageAbilityModifier: Schema.Literals<
        readonly ["added", "negative_only"]
      >;
    }>;
    readonly usageLimit: Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>;
  }>,
];
type OnHitMasteryMechanicsCodec = Schema.Union<
  typeof onHitMasteryMechanicsMembers
>;
export declare const OnHitMasteryMechanicsSchema: OnHitMasteryMechanicsCodec;
declare const masteryMechanicsMembers: readonly [
  OnHitMasteryMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"weapon_attack_miss_damage">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_missed">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"deal_weapon_damage">;
      readonly amount: Schema.Struct<{
        readonly kind: Schema.Literal<"attack_ability_modifier">;
      }>;
      readonly damageType: Schema.Struct<{
        readonly kind: Schema.Literal<"weapon_damage_type">;
      }>;
      readonly increaseLimit: Schema.Literal<"attack_ability_modifier_only">;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"light_property_extra_attack_timing">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"light_property_extra_attack">;
    }>;
    readonly replacement: Schema.Struct<{
      readonly from: Schema.Literal<"bonus_action">;
      readonly to: Schema.Literal<"attack_action">;
    }>;
    readonly usageLimit: Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>;
  }>,
];
type MasteryMechanicsCodec = Schema.Union<typeof masteryMechanicsMembers>;
export declare const MasteryMechanicsSchema: MasteryMechanicsCodec;
/**
 * Extra attack damage dice whose count comes from a class level table, offered
 * once per turn on a matching hit: with a roll requirement beside the trigger
 * (Sneak Attack), or on the hit alone (Divine Strike).
 */
export declare const ClassLevelAttackDamageRiderMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly eligibility: Schema.optionalKey<
    Schema.Literal<"advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage">
  >;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"add_attack_damage_dice">;
    readonly dice: Schema.Struct<{
      readonly kind: Schema.Literal<"class_level_table">;
      readonly dieSize: Schema.Number;
      readonly dice: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly count: Schema.Number;
        }>
      >;
    }>;
    readonly damageType: Schema.Union<
      readonly [
        Schema.Literal<"same_as_attack">,
        Schema.Struct<{
          readonly kind: Schema.Literal<"choose_one_from">;
          readonly options: Schema.NonEmptyArray<
            Schema.Literals<
              readonly [
                "bludgeoning",
                "piercing",
                "slashing",
                "acid",
                "cold",
                "fire",
                "force",
                "lightning",
                "necrotic",
                "poison",
                "psychic",
                "radiant",
                "thunder",
              ]
            >
          >;
        }>,
      ]
    >;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
}>;
/**
 * Extra attack damage dice counted by the Rage Damage bonus, dealt to the
 * first target a matching hit strikes on the turn once the prerequisite holds
 * (Frenzy).
 */
export declare const RageAttackDamageRiderMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<false>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly prerequisite: Schema.Literal<"rage_active_and_reckless_attack_used_this_turn">;
  readonly hitLimit: Schema.Literal<"first_target_hit_this_turn">;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"add_attack_damage_dice">;
    readonly dice: Schema.Struct<{
      readonly kind: Schema.Literal<"rage_damage_bonus">;
      readonly dieSize: Schema.Literal<6>;
    }>;
    readonly damageType: Schema.Literal<"same_as_attack">;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
}>;
/** An attack damage rider: extra damage dice on a matching hit. */
export declare const AttackDamageRiderMechanicsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly family: Schema.Literal<"on_hit_trigger">;
      readonly optional: Schema.Literal<true>;
      readonly trigger: Schema.Struct<{
        readonly kind: Schema.Literal<"attack_outcome">;
        readonly on: Schema.Literal<"attack_hit">;
        readonly filter: Schema.optionalKey<
          typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
        >;
      }>;
      readonly eligibility: Schema.optionalKey<
        Schema.Literal<"advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage">
      >;
      readonly effect: Schema.Struct<{
        readonly kind: Schema.Literal<"add_attack_damage_dice">;
        readonly dice: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level_table">;
          readonly dieSize: Schema.Number;
          readonly dice: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Number;
              readonly count: Schema.Number;
            }>
          >;
        }>;
        readonly damageType: Schema.Union<
          readonly [
            Schema.Literal<"same_as_attack">,
            Schema.Struct<{
              readonly kind: Schema.Literal<"choose_one_from">;
              readonly options: Schema.NonEmptyArray<
                Schema.Literals<
                  readonly [
                    "bludgeoning",
                    "piercing",
                    "slashing",
                    "acid",
                    "cold",
                    "fire",
                    "force",
                    "lightning",
                    "necrotic",
                    "poison",
                    "psychic",
                    "radiant",
                    "thunder",
                  ]
                >
              >;
            }>,
          ]
        >;
      }>;
      readonly usageLimit: Schema.Struct<{
        readonly kind: Schema.Literal<"once_per_turn">;
      }>;
    }>,
    Schema.Struct<{
      readonly family: Schema.Literal<"on_hit_trigger">;
      readonly optional: Schema.Literal<false>;
      readonly trigger: Schema.Struct<{
        readonly kind: Schema.Literal<"attack_outcome">;
        readonly on: Schema.Literal<"attack_hit">;
        readonly filter: Schema.optionalKey<
          typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
        >;
      }>;
      readonly prerequisite: Schema.Literal<"rage_active_and_reckless_attack_used_this_turn">;
      readonly hitLimit: Schema.Literal<"first_target_hit_this_turn">;
      readonly effect: Schema.Struct<{
        readonly kind: Schema.Literal<"add_attack_damage_dice">;
        readonly dice: Schema.Struct<{
          readonly kind: Schema.Literal<"rage_damage_bonus">;
          readonly dieSize: Schema.Literal<6>;
        }>;
        readonly damageType: Schema.Literal<"same_as_attack">;
      }>;
      readonly usageLimit: Schema.Struct<{
        readonly kind: Schema.Literal<"once_per_turn">;
      }>;
    }>,
  ]
>;
export declare const WeaponDamageDiceRerollMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"on_hit_trigger">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_hit">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"reroll_weapon_damage_dice">;
    readonly diceScope: Schema.Literal<"weapon_damage_dice">;
    readonly choose: Schema.Literal<"either_roll">;
  }>;
  readonly usageLimit: Schema.Struct<{
    readonly kind: Schema.Literal<"once_per_turn">;
  }>;
}>;
export declare const WeaponAttackDamageDieFloorTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_damage_roll">;
  readonly attackWeapon: Schema.Struct<{
    readonly kind: Schema.Literal<"melee_weapon_held_with_two_hands">;
    readonly propertyGate: Schema.Literal<"two_handed_or_versatile">;
  }>;
}>;
export declare const WeaponAttackDamageDieFloorEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"floor_damage_die_results">;
  readonly dieScope: Schema.Literal<"attack_damage_dice">;
  readonly minimumResult: Schema.Literal<3>;
}>;
declare const weaponAttackDamageDieFloorMechanicsFields: {
  readonly family: Schema.Literal<"damage_die_floor">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_damage_roll">;
    readonly attackWeapon: Schema.Struct<{
      readonly kind: Schema.Literal<"melee_weapon_held_with_two_hands">;
      readonly propertyGate: Schema.Literal<"two_handed_or_versatile">;
    }>;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"floor_damage_die_results">;
    readonly dieScope: Schema.Literal<"attack_damage_dice">;
    readonly minimumResult: Schema.Literal<3>;
  }>;
};
type WeaponAttackDamageDieFloorMechanicsCodec = Schema.Struct<
  typeof weaponAttackDamageDieFloorMechanicsFields
>;
export declare const WeaponAttackDamageDieFloorMechanicsSchema: WeaponAttackDamageDieFloorMechanicsCodec;
export declare const LightExtraAttackDamageAbilityModifierTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"light_property_extra_attack_damage_roll">;
  readonly attackWeapon: Schema.Struct<{
    readonly kind: Schema.Literal<"weapon_with_light_property">;
  }>;
}>;
export declare const LightExtraAttackDamageAbilityModifierEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"permit_attack_damage_ability_modifier">;
  readonly modifierSource: Schema.Literal<"attack_ability_modifier">;
  readonly appliesWhen: Schema.Literal<"not_already_adding_ability_modifier">;
}>;
declare const lightExtraAttackDamageAbilityModifierMechanicsFields: {
  readonly family: Schema.Literal<"light_extra_attack_damage_ability_modifier">;
  readonly optional: Schema.Literal<true>;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"light_property_extra_attack_damage_roll">;
    readonly attackWeapon: Schema.Struct<{
      readonly kind: Schema.Literal<"weapon_with_light_property">;
    }>;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"permit_attack_damage_ability_modifier">;
    readonly modifierSource: Schema.Literal<"attack_ability_modifier">;
    readonly appliesWhen: Schema.Literal<"not_already_adding_ability_modifier">;
  }>;
};
type LightExtraAttackDamageAbilityModifierMechanicsCodec = Schema.Struct<
  typeof lightExtraAttackDamageAbilityModifierMechanicsFields
>;
export declare const LightExtraAttackDamageAbilityModifierMechanicsSchema: LightExtraAttackDamageAbilityModifierMechanicsCodec;
declare const onHitMasteryOrWeaponDamageDiceRerollMechanicsMembers: readonly [
  OnHitMasteryMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"on_hit_trigger">;
    readonly optional: Schema.Literal<true>;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_hit">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"reroll_weapon_damage_dice">;
      readonly diceScope: Schema.Literal<"weapon_damage_dice">;
      readonly choose: Schema.Literal<"either_roll">;
    }>;
    readonly usageLimit: Schema.Struct<{
      readonly kind: Schema.Literal<"once_per_turn">;
    }>;
  }>,
];
type OnHitMasteryOrWeaponDamageDiceRerollMechanicsCodec = Schema.Union<
  typeof onHitMasteryOrWeaponDamageDiceRerollMechanicsMembers
>;
export declare const OnHitMasteryOrWeaponDamageDiceRerollMechanicsSchema: OnHitMasteryOrWeaponDamageDiceRerollMechanicsCodec;
declare const onHitTriggerMechanicsMembers: readonly [
  OnHitMasteryOrWeaponDamageDiceRerollMechanicsCodec,
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly family: Schema.Literal<"on_hit_trigger">;
        readonly optional: Schema.Literal<true>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"attack_outcome">;
          readonly on: Schema.Literal<"attack_hit">;
          readonly filter: Schema.optionalKey<
            typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
          >;
        }>;
        readonly eligibility: Schema.optionalKey<
          Schema.Literal<"advantage_or_non_incapacitated_ally_within_5ft_of_target_without_disadvantage">
        >;
        readonly effect: Schema.Struct<{
          readonly kind: Schema.Literal<"add_attack_damage_dice">;
          readonly dice: Schema.Struct<{
            readonly kind: Schema.Literal<"class_level_table">;
            readonly dieSize: Schema.Number;
            readonly dice: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
          }>;
          readonly damageType: Schema.Union<
            readonly [
              Schema.Literal<"same_as_attack">,
              Schema.Struct<{
                readonly kind: Schema.Literal<"choose_one_from">;
                readonly options: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >
                >;
              }>,
            ]
          >;
        }>;
        readonly usageLimit: Schema.Struct<{
          readonly kind: Schema.Literal<"once_per_turn">;
        }>;
      }>,
      Schema.Struct<{
        readonly family: Schema.Literal<"on_hit_trigger">;
        readonly optional: Schema.Literal<false>;
        readonly trigger: Schema.Struct<{
          readonly kind: Schema.Literal<"attack_outcome">;
          readonly on: Schema.Literal<"attack_hit">;
          readonly filter: Schema.optionalKey<
            typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
          >;
        }>;
        readonly prerequisite: Schema.Literal<"rage_active_and_reckless_attack_used_this_turn">;
        readonly hitLimit: Schema.Literal<"first_target_hit_this_turn">;
        readonly effect: Schema.Struct<{
          readonly kind: Schema.Literal<"add_attack_damage_dice">;
          readonly dice: Schema.Struct<{
            readonly kind: Schema.Literal<"rage_damage_bonus">;
            readonly dieSize: Schema.Literal<6>;
          }>;
          readonly damageType: Schema.Literal<"same_as_attack">;
        }>;
        readonly usageLimit: Schema.Struct<{
          readonly kind: Schema.Literal<"once_per_turn">;
        }>;
      }>,
    ]
  >,
];
type OnHitTriggerMechanicsCodec = Schema.Union<
  typeof onHitTriggerMechanicsMembers
>;
export declare const OnHitTriggerMechanicsSchema: OnHitTriggerMechanicsCodec;
export declare const HitPointReplacementTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"reduced_to_0_hp_not_killed_outright">;
}>;
export declare const HitPointReplacementEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"prevent_drop_to_0_hp">;
  readonly replacementHp: Schema.Finite;
}>;
export declare const AttackRollMissReplacementTriggerSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"attack_outcome">;
  readonly on: Schema.Literal<"attack_missed">;
  readonly filter: Schema.optionalKey<
    typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
  >;
}>;
export declare const AttackRollMissReplacementEffectSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"replace_miss_with_hit">;
}>;
export declare const HitPointTriggeredReplacementMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"triggered_replacement">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"reduced_to_0_hp_not_killed_outright">;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"prevent_drop_to_0_hp">;
    readonly replacementHp: Schema.Finite;
  }>;
  readonly optional: Schema.Boolean;
  readonly resetCadence: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_or_long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"short_rest">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"partial_short_full_long">;
        readonly shortRestRefill: Schema.Finite;
      }>,
    ]
  >;
}>;
export declare const AttackRollMissToHitReplacementMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"triggered_replacement">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"attack_outcome">;
    readonly on: Schema.Literal<"attack_missed">;
    readonly filter: Schema.optionalKey<
      typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
    >;
  }>;
  readonly effect: Schema.Struct<{
    readonly kind: Schema.Literal<"replace_miss_with_hit">;
  }>;
  readonly optional: Schema.Literal<true>;
  readonly resetCadence: Schema.Struct<{
    readonly kind: Schema.Literal<"start_of_next_turn">;
  }>;
}>;
declare const triggeredReplacementMechanicsMembers: readonly [
  Schema.Struct<{
    readonly family: Schema.Literal<"triggered_replacement">;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"reduced_to_0_hp_not_killed_outright">;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"prevent_drop_to_0_hp">;
      readonly replacementHp: Schema.Finite;
    }>;
    readonly optional: Schema.Boolean;
    readonly resetCadence: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"short_or_long_rest">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"short_rest">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"partial_short_full_long">;
          readonly shortRestRefill: Schema.Finite;
        }>,
      ]
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"triggered_replacement">;
    readonly trigger: Schema.Struct<{
      readonly kind: Schema.Literal<"attack_outcome">;
      readonly on: Schema.Literal<"attack_missed">;
      readonly filter: Schema.optionalKey<
        typeof import("./schema-attack-outcome.ts").AttackOutcomeFilter
      >;
    }>;
    readonly effect: Schema.Struct<{
      readonly kind: Schema.Literal<"replace_miss_with_hit">;
    }>;
    readonly optional: Schema.Literal<true>;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"start_of_next_turn">;
    }>;
  }>,
];
type TriggeredReplacementMechanicsCodec = Schema.Union<
  typeof triggeredReplacementMechanicsMembers
>;
export declare const TriggeredReplacementMechanicsSchema: TriggeredReplacementMechanicsCodec;
export declare const PrimaryAbilityExpressionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"all_of">;
      readonly abilities: Schema.NonEmptyArray<
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"any_of">;
      readonly abilities: Schema.NonEmptyArray<
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
      >;
    }>,
  ]
>;
export declare const BackgroundAbilityScoreIncreaseSchema: Schema.Struct<{
  readonly abilities: Schema.Tuple<
    readonly [
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
    ]
  >;
  readonly methods: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"two_scores">;
        readonly primaryIncrease: Schema.Literal<2>;
        readonly secondaryIncrease: Schema.Literal<1>;
        readonly maxScore: Schema.Literal<20>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"three_scores">;
        readonly eachIncrease: Schema.Literal<1>;
        readonly maxScore: Schema.Literal<20>;
      }>,
    ]
  >;
}>;
export declare const STARTING_EQUIPMENT_SPELLCASTING_FOCUS_KINDS: readonly [
  "arcane",
];
export declare const StartingEquipmentItemRefSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"unit_ref">;
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly quantity: Schema.optionalKey<Schema.Number>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selected_tool_proficiency">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
      readonly authoredItemId: Schema.Codec<string, string, never, never>;
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly spellcastingFocusKind: Schema.Literals<readonly ["arcane"]>;
      readonly quantity: Schema.optionalKey<Schema.Number>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"draft_owned_item">;
      readonly itemName: Schema.Codec<string, string, never, never>;
      readonly quantity: Schema.optionalKey<Schema.Number>;
    }>,
  ]
>;
export declare const StartingEquipmentChoiceSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly id: Schema.Codec<string, string, never, never>;
      readonly kind: Schema.Literal<"coin_grant">;
      readonly coinsGp: Schema.Number;
    }>,
    Schema.Struct<{
      readonly id: Schema.Codec<string, string, never, never>;
      readonly kind: Schema.Literal<"item_bundle">;
      readonly items: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"unit_ref">;
              readonly unitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly quantity: Schema.optionalKey<Schema.Number>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"selected_tool_proficiency">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
              readonly authoredItemId: Schema.Codec<
                string,
                string,
                never,
                never
              >;
              readonly unitId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly spellcastingFocusKind: Schema.Literals<
                readonly ["arcane"]
              >;
              readonly quantity: Schema.optionalKey<Schema.Number>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"draft_owned_item">;
              readonly itemName: Schema.Codec<string, string, never, never>;
              readonly quantity: Schema.optionalKey<Schema.Number>;
            }>,
          ]
        >
      >;
      readonly coinsGp: Schema.optionalKey<Schema.Number>;
    }>,
  ]
>;
export declare const ClassFeatureGrantSchema: Schema.Struct<{
  readonly unitId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly level: Schema.Number;
}>;
export declare const ArmorTrainingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"trained">;
      readonly categories: Schema.NonEmptyArray<
        Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"none">;
    }>,
  ]
>;
export declare const ListPreparedSpellcastingCreationSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
  readonly featureLevel: Schema.Literal<1>;
  readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
  readonly cantripAccess: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
      readonly choose: Schema.Number;
      readonly spellIds: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"class_level">;
        readonly count: Schema.Number;
      }>;
    }>
  >;
  readonly preparedAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
    readonly choose: Schema.Number;
    readonly spells: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly spellLevel: Schema.Number;
      }>
    >;
    readonly changeOn: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly replacementCount: Schema.Literal<1>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
          readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
        }>,
      ]
    >;
  }>;
  readonly spellSlotProjection: Schema.Struct<{
    readonly kind: Schema.Literal<"leveled_spell_slots">;
    readonly slots: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellLevel: Schema.Number;
        readonly count: Schema.Number;
      }>
    >;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>;
  }>;
  readonly spellcastingFocus: Schema.Literals<
    readonly [
      "arcane_focus",
      "druidic_focus",
      "holy_symbol",
      "musical_instrument",
    ]
  >;
}>;
export declare const ListPreparedSpellcastingProgressionCreationSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
  readonly featureLevel: Schema.Literal<1>;
  readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
  readonly cantripAccess: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
      readonly choose: Schema.Number;
      readonly spellIds: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"class_level">;
        readonly count: Schema.Number;
      }>;
    }>
  >;
  readonly preparedAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
    readonly choose: Schema.Number;
    readonly spells: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly spellLevel: Schema.Number;
      }>
    >;
    readonly changeOn: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly replacementCount: Schema.Literal<1>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
          readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
        }>,
      ]
    >;
  }>;
  readonly spellSlotProjection: Schema.Struct<{
    readonly kind: Schema.Literal<"leveled_spell_slots">;
    readonly slots: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellLevel: Schema.Number;
        readonly count: Schema.Number;
      }>
    >;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>;
  }>;
  readonly spellcastingProgression: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly atLevel: Schema.Number;
      readonly cantripCount: Schema.Number;
      readonly preparedSpellCount: Schema.Number;
      readonly spellSlots: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellLevel: Schema.Number;
          readonly count: Schema.Number;
        }>
      >;
    }>
  >;
  readonly spellcastingFocus: Schema.Literals<
    readonly [
      "arcane_focus",
      "druidic_focus",
      "holy_symbol",
      "musical_instrument",
    ]
  >;
}>;
export declare const PactMagicSpellcastingCreationSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
  readonly featureLevel: Schema.Literal<1>;
  readonly spellcastingAbility: Schema.Literal<"cha">;
  readonly cantripAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
    readonly choose: Schema.Number;
    readonly spellIds: Schema.NonEmptyArray<
      Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >
    >;
    readonly changeOn: Schema.Struct<{
      readonly kind: Schema.Literal<"class_level">;
      readonly count: Schema.Number;
    }>;
  }>;
  readonly preparedAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
    readonly choose: Schema.Number;
    readonly spells: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly spellLevel: Schema.Number;
      }>
    >;
    readonly changeOn: Schema.Struct<{
      readonly kind: Schema.Literal<"class_level">;
      readonly replacementCount: Schema.Literal<1>;
    }>;
  }>;
  readonly pactSlotProjection: Schema.Struct<{
    readonly kind: Schema.Literal<"pact_slots">;
    readonly count: Schema.Number;
    readonly spellLevel: Schema.Number;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"short_or_long_rest">;
    }>;
  }>;
  readonly pactMagicProgression: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly atLevel: Schema.Number;
      readonly cantripTotal: Schema.Number;
      readonly preparedSpellTotal: Schema.Number;
      readonly pactSlotCount: Schema.Number;
      readonly pactSlotLevel: Schema.Number;
    }>
  >;
  readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
}>;
export declare const WizardSpellcastingCreationSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"wizard_spellcasting_creation">;
  readonly featureLevel: Schema.Literal<1>;
  readonly spellcastingAbility: Schema.Literal<"int">;
  readonly cantripAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"known_cantrips">;
    readonly choose: Schema.Number;
    readonly spellIds: Schema.NonEmptyArray<
      Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >
    >;
    readonly changeOn: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
      readonly count: Schema.Number;
    }>;
  }>;
  readonly spellbookAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"spellbook">;
    readonly choose: Schema.Number;
    readonly spells: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly spellLevel: Schema.Number;
      }>
    >;
  }>;
  readonly preparedAccess: Schema.Struct<{
    readonly kind: Schema.Literal<"prepared_from_spellbook">;
    readonly choose: Schema.Number;
    readonly spellIds: Schema.NonEmptyArray<
      Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >
    >;
    readonly changeOn: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>;
  }>;
  readonly spellSlotProjection: Schema.Struct<{
    readonly kind: Schema.Literal<"leveled_spell_slots">;
    readonly slots: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly spellLevel: Schema.Number;
        readonly count: Schema.Number;
      }>
    >;
    readonly resetCadence: Schema.Struct<{
      readonly kind: Schema.Literal<"long_rest">;
    }>;
  }>;
  readonly spellcastingProgression: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly atLevel: Schema.Number;
      readonly cantripCount: Schema.Number;
      readonly spellbookSpellCount: Schema.Number;
      readonly preparedSpellCount: Schema.Number;
      readonly spellSlots: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellLevel: Schema.Number;
          readonly count: Schema.Number;
        }>
      >;
    }>
  >;
  readonly spellcastingFocuses: Schema.NonEmptyArray<
    Schema.Literals<readonly ["arcane_focus", "spellbook"]>
  >;
}>;
export declare const ClassSpellcastingCreationSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
      readonly cantripAccess: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spellIds: Schema.NonEmptyArray<
            Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >
          >;
          readonly changeOn: Schema.Struct<{
            readonly kind: Schema.Literal<"class_level">;
            readonly count: Schema.Number;
          }>;
        }>
      >;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
        readonly changeOn: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"class_level">;
              readonly replacementCount: Schema.Literal<1>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
              readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
            }>,
          ]
        >;
      }>;
      readonly spellSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"leveled_spell_slots">;
        readonly slots: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
      }>;
      readonly spellcastingFocus: Schema.Literals<
        readonly [
          "arcane_focus",
          "druidic_focus",
          "holy_symbol",
          "musical_instrument",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
      readonly cantripAccess: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spellIds: Schema.NonEmptyArray<
            Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >
          >;
          readonly changeOn: Schema.Struct<{
            readonly kind: Schema.Literal<"class_level">;
            readonly count: Schema.Number;
          }>;
        }>
      >;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
        readonly changeOn: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"class_level">;
              readonly replacementCount: Schema.Literal<1>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
              readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
            }>,
          ]
        >;
      }>;
      readonly spellSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"leveled_spell_slots">;
        readonly slots: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
      }>;
      readonly spellcastingProgression: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly cantripCount: Schema.Number;
          readonly preparedSpellCount: Schema.Number;
          readonly spellSlots: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellLevel: Schema.Number;
              readonly count: Schema.Number;
            }>
          >;
        }>
      >;
      readonly spellcastingFocus: Schema.Literals<
        readonly [
          "arcane_focus",
          "druidic_focus",
          "holy_symbol",
          "musical_instrument",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literal<"cha">;
      readonly cantripAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spellIds: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly count: Schema.Number;
        }>;
      }>;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly replacementCount: Schema.Literal<1>;
        }>;
      }>;
      readonly pactSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"pact_slots">;
        readonly count: Schema.Number;
        readonly spellLevel: Schema.Number;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"short_or_long_rest">;
        }>;
      }>;
      readonly pactMagicProgression: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly cantripTotal: Schema.Number;
          readonly preparedSpellTotal: Schema.Number;
          readonly pactSlotCount: Schema.Number;
          readonly pactSlotLevel: Schema.Number;
        }>
      >;
      readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"wizard_spellcasting_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literal<"int">;
      readonly cantripAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"known_cantrips">;
        readonly choose: Schema.Number;
        readonly spellIds: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
          readonly count: Schema.Number;
        }>;
      }>;
      readonly spellbookAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"spellbook">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
      }>;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_spellbook">;
        readonly choose: Schema.Number;
        readonly spellIds: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
      }>;
      readonly spellSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"leveled_spell_slots">;
        readonly slots: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"long_rest">;
        }>;
      }>;
      readonly spellcastingProgression: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly cantripCount: Schema.Number;
          readonly spellbookSpellCount: Schema.Number;
          readonly preparedSpellCount: Schema.Number;
          readonly spellSlots: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellLevel: Schema.Number;
              readonly count: Schema.Number;
            }>
          >;
        }>
      >;
      readonly spellcastingFocuses: Schema.NonEmptyArray<
        Schema.Literals<readonly ["arcane_focus", "spellbook"]>
      >;
    }>,
  ]
>;
declare const wizardClassRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class">;
  readonly primaryAbilities: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
    ]
  >;
  readonly hitPointDie: Schema.Number;
  readonly savingThrowProficiencies: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly skillProficiencyChoice: Schema.Struct<{
    readonly choose: Schema.Number;
    readonly options: Schema.NonEmptyArray<
      Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >
    >;
  }>;
  readonly weaponProficiencies: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category_with_properties">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          readonly anyOfProperties: Schema.NonEmptyArray<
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
          >;
        }>,
      ]
    >
  >;
  readonly toolProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
    ]
  >;
  readonly armorTraining: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"trained">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
  readonly featureGrants: Schema.$Array<
    Schema.Struct<{
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly level: Schema.Number;
    }>
  >;
  readonly multiclassProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choice: Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed_choices">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choices: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>
        >;
      }>,
    ]
  >;
  readonly subclassChoices: Schema.$Array<
    Schema.Struct<{
      readonly level: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
    }>
  >;
  readonly className: Schema.Literal<"wizard">;
  readonly spellcasting: Schema.Struct<{
    readonly kind: Schema.Literal<"wizard_spellcasting_creation">;
    readonly featureLevel: Schema.Literal<1>;
    readonly spellcastingAbility: Schema.Literal<"int">;
    readonly cantripAccess: Schema.Struct<{
      readonly kind: Schema.Literal<"known_cantrips">;
      readonly choose: Schema.Number;
      readonly spellIds: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
        readonly count: Schema.Number;
      }>;
    }>;
    readonly spellbookAccess: Schema.Struct<{
      readonly kind: Schema.Literal<"spellbook">;
      readonly choose: Schema.Number;
      readonly spells: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly spellLevel: Schema.Number;
        }>
      >;
    }>;
    readonly preparedAccess: Schema.Struct<{
      readonly kind: Schema.Literal<"prepared_from_spellbook">;
      readonly choose: Schema.Number;
      readonly spellIds: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>;
    }>;
    readonly spellSlotProjection: Schema.Struct<{
      readonly kind: Schema.Literal<"leveled_spell_slots">;
      readonly slots: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellLevel: Schema.Number;
          readonly count: Schema.Number;
        }>
      >;
      readonly resetCadence: Schema.Struct<{
        readonly kind: Schema.Literal<"long_rest">;
      }>;
    }>;
    readonly spellcastingProgression: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly atLevel: Schema.Number;
        readonly cantripCount: Schema.Number;
        readonly spellbookSpellCount: Schema.Number;
        readonly preparedSpellCount: Schema.Number;
        readonly spellSlots: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
      }>
    >;
    readonly spellcastingFocuses: Schema.NonEmptyArray<
      Schema.Literals<readonly ["arcane_focus", "spellbook"]>
    >;
  }>;
};
type WizardClassRecordCodec = Schema.Struct<typeof wizardClassRecordFields>;
export declare const WizardClassRecordSchema: WizardClassRecordCodec;
export declare const ListPreparedSpellcastingClassRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class">;
  readonly primaryAbilities: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
    ]
  >;
  readonly hitPointDie: Schema.Number;
  readonly savingThrowProficiencies: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly skillProficiencyChoice: Schema.Struct<{
    readonly choose: Schema.Number;
    readonly options: Schema.NonEmptyArray<
      Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >
    >;
  }>;
  readonly weaponProficiencies: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category_with_properties">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          readonly anyOfProperties: Schema.NonEmptyArray<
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
          >;
        }>,
      ]
    >
  >;
  readonly toolProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
    ]
  >;
  readonly armorTraining: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"trained">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
  readonly featureGrants: Schema.$Array<
    Schema.Struct<{
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly level: Schema.Number;
    }>
  >;
  readonly multiclassProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choice: Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed_choices">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choices: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>
        >;
      }>,
    ]
  >;
  readonly subclassChoices: Schema.$Array<
    Schema.Struct<{
      readonly level: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
    }>
  >;
  readonly className: Schema.Literals<
    readonly ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer"]
  >;
  readonly spellcasting: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
        readonly featureLevel: Schema.Literal<1>;
        readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
        readonly cantripAccess: Schema.optionalKey<
          Schema.Struct<{
            readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spellIds: Schema.NonEmptyArray<
              Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >
            >;
            readonly changeOn: Schema.Struct<{
              readonly kind: Schema.Literal<"class_level">;
              readonly count: Schema.Number;
            }>;
          }>
        >;
        readonly preparedAccess: Schema.Struct<{
          readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spells: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly spellLevel: Schema.Number;
            }>
          >;
          readonly changeOn: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly replacementCount: Schema.Literal<1>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
                readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
              }>,
            ]
          >;
        }>;
        readonly spellSlotProjection: Schema.Struct<{
          readonly kind: Schema.Literal<"leveled_spell_slots">;
          readonly slots: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellLevel: Schema.Number;
              readonly count: Schema.Number;
            }>
          >;
          readonly resetCadence: Schema.Struct<{
            readonly kind: Schema.Literal<"long_rest">;
          }>;
        }>;
        readonly spellcastingFocus: Schema.Literals<
          readonly [
            "arcane_focus",
            "druidic_focus",
            "holy_symbol",
            "musical_instrument",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
        readonly featureLevel: Schema.Literal<1>;
        readonly spellcastingAbility: Schema.Literals<readonly ["cha", "wis"]>;
        readonly cantripAccess: Schema.optionalKey<
          Schema.Struct<{
            readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spellIds: Schema.NonEmptyArray<
              Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >
            >;
            readonly changeOn: Schema.Struct<{
              readonly kind: Schema.Literal<"class_level">;
              readonly count: Schema.Number;
            }>;
          }>
        >;
        readonly preparedAccess: Schema.Struct<{
          readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spells: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly spellLevel: Schema.Number;
            }>
          >;
          readonly changeOn: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly replacementCount: Schema.Literal<1>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
                readonly replacementCount: Schema.Literals<readonly [1, "any"]>;
              }>,
            ]
          >;
        }>;
        readonly spellSlotProjection: Schema.Struct<{
          readonly kind: Schema.Literal<"leveled_spell_slots">;
          readonly slots: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellLevel: Schema.Number;
              readonly count: Schema.Number;
            }>
          >;
          readonly resetCadence: Schema.Struct<{
            readonly kind: Schema.Literal<"long_rest">;
          }>;
        }>;
        readonly spellcastingProgression: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Number;
            readonly cantripCount: Schema.Number;
            readonly preparedSpellCount: Schema.Number;
            readonly spellSlots: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
          }>
        >;
        readonly spellcastingFocus: Schema.Literals<
          readonly [
            "arcane_focus",
            "druidic_focus",
            "holy_symbol",
            "musical_instrument",
          ]
        >;
      }>,
    ]
  >;
}>;
export declare const PactMagicClassRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class">;
  readonly primaryAbilities: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
    ]
  >;
  readonly hitPointDie: Schema.Number;
  readonly savingThrowProficiencies: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly skillProficiencyChoice: Schema.Struct<{
    readonly choose: Schema.Number;
    readonly options: Schema.NonEmptyArray<
      Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >
    >;
  }>;
  readonly weaponProficiencies: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category_with_properties">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          readonly anyOfProperties: Schema.NonEmptyArray<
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
          >;
        }>,
      ]
    >
  >;
  readonly toolProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
    ]
  >;
  readonly armorTraining: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"trained">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
  readonly featureGrants: Schema.$Array<
    Schema.Struct<{
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly level: Schema.Number;
    }>
  >;
  readonly multiclassProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choice: Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed_choices">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choices: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>
        >;
      }>,
    ]
  >;
  readonly subclassChoices: Schema.$Array<
    Schema.Struct<{
      readonly level: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
    }>
  >;
  readonly className: Schema.Literal<"warlock">;
  readonly spellcasting: Schema.Struct<{
    readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
    readonly featureLevel: Schema.Literal<1>;
    readonly spellcastingAbility: Schema.Literal<"cha">;
    readonly cantripAccess: Schema.Struct<{
      readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
      readonly choose: Schema.Number;
      readonly spellIds: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"class_level">;
        readonly count: Schema.Number;
      }>;
    }>;
    readonly preparedAccess: Schema.Struct<{
      readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
      readonly choose: Schema.Number;
      readonly spells: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly spellId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly spellLevel: Schema.Number;
        }>
      >;
      readonly changeOn: Schema.Struct<{
        readonly kind: Schema.Literal<"class_level">;
        readonly replacementCount: Schema.Literal<1>;
      }>;
    }>;
    readonly pactSlotProjection: Schema.Struct<{
      readonly kind: Schema.Literal<"pact_slots">;
      readonly count: Schema.Number;
      readonly spellLevel: Schema.Number;
      readonly resetCadence: Schema.Struct<{
        readonly kind: Schema.Literal<"short_or_long_rest">;
      }>;
    }>;
    readonly pactMagicProgression: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly atLevel: Schema.Number;
        readonly cantripTotal: Schema.Number;
        readonly preparedSpellTotal: Schema.Number;
        readonly pactSlotCount: Schema.Number;
        readonly pactSlotLevel: Schema.Number;
      }>
    >;
    readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
  }>;
}>;
export declare const SpellcastingClassRecordSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly id: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly name: Schema.Codec<string, string, never, never>;
      readonly provenance: Schema.Struct<{
        readonly kind: Schema.Literals<
          readonly ["srd-5.2.1", "xphb", "synthetic-test"]
        >;
        readonly section: Schema.Codec<string, string, never, never>;
      }>;
      readonly kind: Schema.Literal<"class">;
      readonly primaryAbilities: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"all_of">;
            readonly abilities: Schema.NonEmptyArray<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"any_of">;
            readonly abilities: Schema.NonEmptyArray<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>,
        ]
      >;
      readonly hitPointDie: Schema.Number;
      readonly savingThrowProficiencies: Schema.NonEmptyArray<
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
      >;
      readonly skillProficiencyChoice: Schema.Struct<{
        readonly choose: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Literals<
            import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              import("@dnd/shared/game-facts").SurfaceSkill
            >
          >
        >;
      }>;
      readonly weaponProficiencies: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category_with_properties">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
              readonly anyOfProperties: Schema.NonEmptyArray<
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
              >;
            }>,
          ]
        >
      >;
      readonly toolProficiencies: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly proficiencies: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly kind: Schema.Literal<"choice">;
          }>,
        ]
      >;
      readonly armorTraining: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"trained">;
            readonly categories: Schema.NonEmptyArray<
              Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
        ]
      >;
      readonly startingEquipment: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly id: Schema.Codec<string, string, never, never>;
              readonly kind: Schema.Literal<"coin_grant">;
              readonly coinsGp: Schema.Number;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<string, string, never, never>;
              readonly kind: Schema.Literal<"item_bundle">;
              readonly items: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unit_ref">;
                      readonly unitId: Schema.Codec<
                        string & import("effect/Brand").Brand<"UnitId">,
                        string,
                        never,
                        never
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selected_tool_proficiency">;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                      readonly authoredItemId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                      readonly unitId: Schema.Codec<
                        string & import("effect/Brand").Brand<"UnitId">,
                        string,
                        never,
                        never
                      >;
                      readonly spellcastingFocusKind: Schema.Literals<
                        readonly ["arcane"]
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"draft_owned_item">;
                      readonly itemName: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                  ]
                >
              >;
              readonly coinsGp: Schema.optionalKey<Schema.Number>;
            }>,
          ]
        >
      >;
      readonly featureGrants: Schema.$Array<
        Schema.Struct<{
          readonly unitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly level: Schema.Number;
        }>
      >;
      readonly multiclassProficiencies: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly proficiencies: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly kind: Schema.Literal<"choice">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"mixed">;
            readonly fixed: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choice: Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"mixed_choices">;
            readonly fixed: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choices: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly count: Schema.Number;
                readonly options: Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"skill">;
                        readonly skill: Schema.Literals<
                          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/shared/game-facts").SurfaceSkill
                          >
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"weapon_category">;
                        readonly category: Schema.Literals<
                          readonly ["simple", "martial"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"armor_category">;
                        readonly category: Schema.Literals<
                          readonly ["light", "medium", "heavy", "shield"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"tool">;
                        readonly toolId: Schema.Codec<
                          string,
                          string,
                          never,
                          never
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"tool_category">;
                        readonly category: Schema.Literals<
                          readonly [
                            "artisan_tool",
                            "gaming_set",
                            "musical_instrument",
                          ]
                        >;
                      }>,
                    ]
                  >
                >;
                readonly choiceKey: Schema.Codec<string, string, never, never>;
              }>
            >;
          }>,
        ]
      >;
      readonly subclassChoices: Schema.$Array<
        Schema.Struct<{
          readonly level: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >
          >;
        }>
      >;
      readonly className: Schema.Literals<
        readonly ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer"]
      >;
      readonly spellcasting: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
            readonly featureLevel: Schema.Literal<1>;
            readonly spellcastingAbility: Schema.Literals<
              readonly ["cha", "wis"]
            >;
            readonly cantripAccess: Schema.optionalKey<
              Schema.Struct<{
                readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
                readonly choose: Schema.Number;
                readonly spellIds: Schema.NonEmptyArray<
                  Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >
                >;
                readonly changeOn: Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly count: Schema.Number;
                }>;
              }>
            >;
            readonly preparedAccess: Schema.Struct<{
              readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spells: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellLevel: Schema.Number;
                }>
              >;
              readonly changeOn: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"class_level">;
                    readonly replacementCount: Schema.Literal<1>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"long_rest">;
                    readonly replacementCount: Schema.Literals<
                      readonly [1, "any"]
                    >;
                  }>,
                ]
              >;
            }>;
            readonly spellSlotProjection: Schema.Struct<{
              readonly kind: Schema.Literal<"leveled_spell_slots">;
              readonly slots: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellLevel: Schema.Number;
                  readonly count: Schema.Number;
                }>
              >;
              readonly resetCadence: Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
              }>;
            }>;
            readonly spellcastingFocus: Schema.Literals<
              readonly [
                "arcane_focus",
                "druidic_focus",
                "holy_symbol",
                "musical_instrument",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
            readonly featureLevel: Schema.Literal<1>;
            readonly spellcastingAbility: Schema.Literals<
              readonly ["cha", "wis"]
            >;
            readonly cantripAccess: Schema.optionalKey<
              Schema.Struct<{
                readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
                readonly choose: Schema.Number;
                readonly spellIds: Schema.NonEmptyArray<
                  Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >
                >;
                readonly changeOn: Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly count: Schema.Number;
                }>;
              }>
            >;
            readonly preparedAccess: Schema.Struct<{
              readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spells: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellLevel: Schema.Number;
                }>
              >;
              readonly changeOn: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"class_level">;
                    readonly replacementCount: Schema.Literal<1>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"long_rest">;
                    readonly replacementCount: Schema.Literals<
                      readonly [1, "any"]
                    >;
                  }>,
                ]
              >;
            }>;
            readonly spellSlotProjection: Schema.Struct<{
              readonly kind: Schema.Literal<"leveled_spell_slots">;
              readonly slots: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellLevel: Schema.Number;
                  readonly count: Schema.Number;
                }>
              >;
              readonly resetCadence: Schema.Struct<{
                readonly kind: Schema.Literal<"long_rest">;
              }>;
            }>;
            readonly spellcastingProgression: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly atLevel: Schema.Number;
                readonly cantripCount: Schema.Number;
                readonly preparedSpellCount: Schema.Number;
                readonly spellSlots: Schema.NonEmptyArray<
                  Schema.Struct<{
                    readonly spellLevel: Schema.Number;
                    readonly count: Schema.Number;
                  }>
                >;
              }>
            >;
            readonly spellcastingFocus: Schema.Literals<
              readonly [
                "arcane_focus",
                "druidic_focus",
                "holy_symbol",
                "musical_instrument",
              ]
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly id: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly name: Schema.Codec<string, string, never, never>;
      readonly provenance: Schema.Struct<{
        readonly kind: Schema.Literals<
          readonly ["srd-5.2.1", "xphb", "synthetic-test"]
        >;
        readonly section: Schema.Codec<string, string, never, never>;
      }>;
      readonly kind: Schema.Literal<"class">;
      readonly primaryAbilities: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"all_of">;
            readonly abilities: Schema.NonEmptyArray<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"any_of">;
            readonly abilities: Schema.NonEmptyArray<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>,
        ]
      >;
      readonly hitPointDie: Schema.Number;
      readonly savingThrowProficiencies: Schema.NonEmptyArray<
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
      >;
      readonly skillProficiencyChoice: Schema.Struct<{
        readonly choose: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Literals<
            import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              import("@dnd/shared/game-facts").SurfaceSkill
            >
          >
        >;
      }>;
      readonly weaponProficiencies: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"weapon_category_with_properties">;
              readonly category: Schema.Literals<
                readonly ["simple", "martial"]
              >;
              readonly anyOfProperties: Schema.NonEmptyArray<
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
              >;
            }>,
          ]
        >
      >;
      readonly toolProficiencies: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly proficiencies: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly kind: Schema.Literal<"choice">;
          }>,
        ]
      >;
      readonly armorTraining: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"trained">;
            readonly categories: Schema.NonEmptyArray<
              Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
        ]
      >;
      readonly startingEquipment: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly id: Schema.Codec<string, string, never, never>;
              readonly kind: Schema.Literal<"coin_grant">;
              readonly coinsGp: Schema.Number;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<string, string, never, never>;
              readonly kind: Schema.Literal<"item_bundle">;
              readonly items: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unit_ref">;
                      readonly unitId: Schema.Codec<
                        string & import("effect/Brand").Brand<"UnitId">,
                        string,
                        never,
                        never
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selected_tool_proficiency">;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                      readonly authoredItemId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                      readonly unitId: Schema.Codec<
                        string & import("effect/Brand").Brand<"UnitId">,
                        string,
                        never,
                        never
                      >;
                      readonly spellcastingFocusKind: Schema.Literals<
                        readonly ["arcane"]
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"draft_owned_item">;
                      readonly itemName: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                      readonly quantity: Schema.optionalKey<Schema.Number>;
                    }>,
                  ]
                >
              >;
              readonly coinsGp: Schema.optionalKey<Schema.Number>;
            }>,
          ]
        >
      >;
      readonly featureGrants: Schema.$Array<
        Schema.Struct<{
          readonly unitId: Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >;
          readonly level: Schema.Number;
        }>
      >;
      readonly multiclassProficiencies: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"none">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly proficiencies: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly kind: Schema.Literal<"choice">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"mixed">;
            readonly fixed: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choice: Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"mixed_choices">;
            readonly fixed: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choices: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly count: Schema.Number;
                readonly options: Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"skill">;
                        readonly skill: Schema.Literals<
                          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/shared/game-facts").SurfaceSkill
                          >
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"weapon_category">;
                        readonly category: Schema.Literals<
                          readonly ["simple", "martial"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"armor_category">;
                        readonly category: Schema.Literals<
                          readonly ["light", "medium", "heavy", "shield"]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"tool">;
                        readonly toolId: Schema.Codec<
                          string,
                          string,
                          never,
                          never
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"tool_category">;
                        readonly category: Schema.Literals<
                          readonly [
                            "artisan_tool",
                            "gaming_set",
                            "musical_instrument",
                          ]
                        >;
                      }>,
                    ]
                  >
                >;
                readonly choiceKey: Schema.Codec<string, string, never, never>;
              }>
            >;
          }>,
        ]
      >;
      readonly subclassChoices: Schema.$Array<
        Schema.Struct<{
          readonly level: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >
          >;
        }>
      >;
      readonly className: Schema.Literal<"warlock">;
      readonly spellcasting: Schema.Struct<{
        readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
        readonly featureLevel: Schema.Literal<1>;
        readonly spellcastingAbility: Schema.Literal<"cha">;
        readonly cantripAccess: Schema.Struct<{
          readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spellIds: Schema.NonEmptyArray<
            Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >
          >;
          readonly changeOn: Schema.Struct<{
            readonly kind: Schema.Literal<"class_level">;
            readonly count: Schema.Number;
          }>;
        }>;
        readonly preparedAccess: Schema.Struct<{
          readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
          readonly choose: Schema.Number;
          readonly spells: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly spellId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                string,
                never,
                never
              >;
              readonly spellLevel: Schema.Number;
            }>
          >;
          readonly changeOn: Schema.Struct<{
            readonly kind: Schema.Literal<"class_level">;
            readonly replacementCount: Schema.Literal<1>;
          }>;
        }>;
        readonly pactSlotProjection: Schema.Struct<{
          readonly kind: Schema.Literal<"pact_slots">;
          readonly count: Schema.Number;
          readonly spellLevel: Schema.Number;
          readonly resetCadence: Schema.Struct<{
            readonly kind: Schema.Literal<"short_or_long_rest">;
          }>;
        }>;
        readonly pactMagicProgression: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly atLevel: Schema.Number;
            readonly cantripTotal: Schema.Number;
            readonly preparedSpellTotal: Schema.Number;
            readonly pactSlotCount: Schema.Number;
            readonly pactSlotLevel: Schema.Number;
          }>
        >;
        readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
      }>;
    }>,
    WizardClassRecordCodec,
  ]
>;
export declare const NonSpellcastingClassRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class">;
  readonly primaryAbilities: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
    ]
  >;
  readonly hitPointDie: Schema.Number;
  readonly savingThrowProficiencies: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly skillProficiencyChoice: Schema.Struct<{
    readonly choose: Schema.Number;
    readonly options: Schema.NonEmptyArray<
      Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >
    >;
  }>;
  readonly weaponProficiencies: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category_with_properties">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          readonly anyOfProperties: Schema.NonEmptyArray<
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
          >;
        }>,
      ]
    >
  >;
  readonly toolProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
    ]
  >;
  readonly armorTraining: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"trained">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
  readonly featureGrants: Schema.$Array<
    Schema.Struct<{
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly level: Schema.Number;
    }>
  >;
  readonly multiclassProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choice: Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed_choices">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choices: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>
        >;
      }>,
    ]
  >;
  readonly subclassChoices: Schema.$Array<
    Schema.Struct<{
      readonly level: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
    }>
  >;
  readonly className: Schema.Literals<
    readonly ["barbarian", "fighter", "monk", "rogue"]
  >;
  readonly spellcasting: Schema.optionalKey<Schema.Never>;
}>;
export declare const ClassContainerOnlyRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class">;
  readonly primaryAbilities: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"all_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_of">;
        readonly abilities: Schema.NonEmptyArray<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>,
    ]
  >;
  readonly hitPointDie: Schema.Number;
  readonly savingThrowProficiencies: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
  readonly skillProficiencyChoice: Schema.Struct<{
    readonly choose: Schema.Number;
    readonly options: Schema.NonEmptyArray<
      Schema.Literals<
        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
          import("@dnd/shared/game-facts").SurfaceSkill
        >
      >
    >;
  }>;
  readonly weaponProficiencies: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category_with_properties">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          readonly anyOfProperties: Schema.NonEmptyArray<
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
          >;
        }>,
      ]
    >
  >;
  readonly toolProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
    ]
  >;
  readonly armorTraining: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"trained">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
  readonly featureGrants: Schema.$Array<
    Schema.Struct<{
      readonly unitId: Schema.Codec<
        string & import("effect/Brand").Brand<"UnitId">,
        string,
        never,
        never
      >;
      readonly level: Schema.Number;
    }>
  >;
  readonly multiclassProficiencies: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"none">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly proficiencies: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
      }>,
      Schema.Struct<{
        readonly count: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly kind: Schema.Literal<"choice">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choice: Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choiceKey: Schema.Codec<string, string, never, never>;
        }>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"mixed_choices">;
        readonly fixed: Schema.NonEmptyArray<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"skill">;
                readonly skill: Schema.Literals<
                  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                    import("@dnd/shared/game-facts").SurfaceSkill
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"weapon_category">;
                readonly category: Schema.Literals<
                  readonly ["simple", "martial"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"armor_category">;
                readonly category: Schema.Literals<
                  readonly ["light", "medium", "heavy", "shield"]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool">;
                readonly toolId: Schema.Codec<string, string, never, never>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"tool_category">;
                readonly category: Schema.Literals<
                  readonly ["artisan_tool", "gaming_set", "musical_instrument"]
                >;
              }>,
            ]
          >
        >;
        readonly choices: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>
        >;
      }>,
    ]
  >;
  readonly subclassChoices: Schema.$Array<
    Schema.Struct<{
      readonly level: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >;
    }>
  >;
  readonly className: Schema.Literals<
    readonly [
      "bard",
      "cleric",
      "druid",
      "paladin",
      "ranger",
      "sorcerer",
      "barbarian",
      "fighter",
      "monk",
      "rogue",
    ]
  >;
  readonly spellcasting: Schema.optionalKey<Schema.Never>;
}>;
declare const nonWizardClassRecordMembers: readonly [
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literals<
      readonly ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer"]
    >;
    readonly spellcasting: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
          readonly featureLevel: Schema.Literal<1>;
          readonly spellcastingAbility: Schema.Literals<
            readonly ["cha", "wis"]
          >;
          readonly cantripAccess: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spellIds: Schema.NonEmptyArray<
                Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >
              >;
              readonly changeOn: Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly count: Schema.Number;
              }>;
            }>
          >;
          readonly preparedAccess: Schema.Struct<{
            readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spells: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly spellLevel: Schema.Number;
              }>
            >;
            readonly changeOn: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly replacementCount: Schema.Literal<1>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"long_rest">;
                  readonly replacementCount: Schema.Literals<
                    readonly [1, "any"]
                  >;
                }>,
              ]
            >;
          }>;
          readonly spellSlotProjection: Schema.Struct<{
            readonly kind: Schema.Literal<"leveled_spell_slots">;
            readonly slots: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
            readonly resetCadence: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>;
          readonly spellcastingFocus: Schema.Literals<
            readonly [
              "arcane_focus",
              "druidic_focus",
              "holy_symbol",
              "musical_instrument",
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
          readonly featureLevel: Schema.Literal<1>;
          readonly spellcastingAbility: Schema.Literals<
            readonly ["cha", "wis"]
          >;
          readonly cantripAccess: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spellIds: Schema.NonEmptyArray<
                Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >
              >;
              readonly changeOn: Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly count: Schema.Number;
              }>;
            }>
          >;
          readonly preparedAccess: Schema.Struct<{
            readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spells: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly spellLevel: Schema.Number;
              }>
            >;
            readonly changeOn: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly replacementCount: Schema.Literal<1>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"long_rest">;
                  readonly replacementCount: Schema.Literals<
                    readonly [1, "any"]
                  >;
                }>,
              ]
            >;
          }>;
          readonly spellSlotProjection: Schema.Struct<{
            readonly kind: Schema.Literal<"leveled_spell_slots">;
            readonly slots: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
            readonly resetCadence: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>;
          readonly spellcastingProgression: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Number;
              readonly cantripCount: Schema.Number;
              readonly preparedSpellCount: Schema.Number;
              readonly spellSlots: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellLevel: Schema.Number;
                  readonly count: Schema.Number;
                }>
              >;
            }>
          >;
          readonly spellcastingFocus: Schema.Literals<
            readonly [
              "arcane_focus",
              "druidic_focus",
              "holy_symbol",
              "musical_instrument",
            ]
          >;
        }>,
      ]
    >;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literal<"warlock">;
    readonly spellcasting: Schema.Struct<{
      readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literal<"cha">;
      readonly cantripAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spellIds: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly count: Schema.Number;
        }>;
      }>;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly replacementCount: Schema.Literal<1>;
        }>;
      }>;
      readonly pactSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"pact_slots">;
        readonly count: Schema.Number;
        readonly spellLevel: Schema.Number;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"short_or_long_rest">;
        }>;
      }>;
      readonly pactMagicProgression: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly cantripTotal: Schema.Number;
          readonly preparedSpellTotal: Schema.Number;
          readonly pactSlotCount: Schema.Number;
          readonly pactSlotLevel: Schema.Number;
        }>
      >;
      readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literals<
      readonly [
        "bard",
        "cleric",
        "druid",
        "paladin",
        "ranger",
        "sorcerer",
        "barbarian",
        "fighter",
        "monk",
        "rogue",
      ]
    >;
    readonly spellcasting: Schema.optionalKey<Schema.Never>;
  }>,
];
type NonWizardClassRecordCodec = Schema.Union<
  typeof nonWizardClassRecordMembers
>;
export declare const NonWizardClassRecordSchema: NonWizardClassRecordCodec;
export declare const ClassRecordSchema: Schema.Union<
  readonly [NonWizardClassRecordCodec, WizardClassRecordCodec]
>;
declare const bardClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"bard">;
  readonly mechanics: BardClassFeatureMechanicsCodec;
};
type BardClassFeatureRecordCodec = Schema.Struct<
  typeof bardClassFeatureRecordFields
>;
export type BardClassFeatureRecord =
  Schema.Schema.Type<BardClassFeatureRecordCodec>;
export declare const BardClassFeatureRecordSchema: BardClassFeatureRecordCodec;
declare const wizardClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"wizard">;
  readonly mechanics: WizardClassFeatureMechanicsCodec;
};
type WizardClassFeatureRecordCodec = Schema.Struct<
  typeof wizardClassFeatureRecordFields
>;
export type WizardClassFeatureRecord =
  Schema.Schema.Type<WizardClassFeatureRecordCodec>;
export declare const WizardClassFeatureRecordSchema: WizardClassFeatureRecordCodec;
declare const barbarianClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"barbarian">;
  readonly mechanics: BarbarianClassFeatureMechanicsCodec;
};
type BarbarianClassFeatureRecordCodec = Schema.Struct<
  typeof barbarianClassFeatureRecordFields
>;
export type BarbarianClassFeatureRecord =
  Schema.Schema.Type<BarbarianClassFeatureRecordCodec>;
export declare const BarbarianClassFeatureRecordSchema: BarbarianClassFeatureRecordCodec;
declare const fighterClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"fighter">;
  readonly mechanics: FighterClassFeatureMechanicsCodec;
};
type FighterClassFeatureRecordCodec = Schema.Struct<
  typeof fighterClassFeatureRecordFields
>;
export type FighterClassFeatureRecord =
  Schema.Schema.Type<FighterClassFeatureRecordCodec>;
export declare const FighterClassFeatureRecordSchema: FighterClassFeatureRecordCodec;
declare const clericClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"cleric">;
  readonly mechanics: ClericClassFeatureMechanicsCodec;
};
type ClericClassFeatureRecordCodec = Schema.Struct<
  typeof clericClassFeatureRecordFields
>;
export type ClericClassFeatureRecord =
  Schema.Schema.Type<ClericClassFeatureRecordCodec>;
export declare const ClericClassFeatureRecordSchema: ClericClassFeatureRecordCodec;
declare const druidClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"druid">;
  readonly mechanics: DruidClassFeatureMechanicsCodec;
};
type DruidClassFeatureRecordCodec = Schema.Struct<
  typeof druidClassFeatureRecordFields
>;
export type DruidClassFeatureRecord =
  Schema.Schema.Type<DruidClassFeatureRecordCodec>;
export declare const DruidClassFeatureRecordSchema: DruidClassFeatureRecordCodec;
declare const monkClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"monk">;
  readonly mechanics: MonkClassFeatureMechanicsCodec;
};
type MonkClassFeatureRecordCodec = Schema.Struct<
  typeof monkClassFeatureRecordFields
>;
export type MonkClassFeatureRecord =
  Schema.Schema.Type<MonkClassFeatureRecordCodec>;
export declare const MonkClassFeatureRecordSchema: MonkClassFeatureRecordCodec;
declare const paladinClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"paladin">;
  readonly mechanics: PaladinClassFeatureMechanicsCodec;
};
type PaladinClassFeatureRecordCodec = Schema.Struct<
  typeof paladinClassFeatureRecordFields
>;
export type PaladinClassFeatureRecord =
  Schema.Schema.Type<PaladinClassFeatureRecordCodec>;
export declare const PaladinClassFeatureRecordSchema: PaladinClassFeatureRecordCodec;
declare const rangerClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"ranger">;
  readonly mechanics: RangerClassFeatureMechanicsCodec;
};
type RangerClassFeatureRecordCodec = Schema.Struct<
  typeof rangerClassFeatureRecordFields
>;
export type RangerClassFeatureRecord =
  Schema.Schema.Type<RangerClassFeatureRecordCodec>;
export declare const RangerClassFeatureRecordSchema: RangerClassFeatureRecordCodec;
declare const rogueClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"rogue">;
  readonly mechanics: RogueClassFeatureMechanicsCodec;
};
type RogueClassFeatureRecordCodec = Schema.Struct<
  typeof rogueClassFeatureRecordFields
>;
export type RogueClassFeatureRecord =
  Schema.Schema.Type<RogueClassFeatureRecordCodec>;
export declare const RogueClassFeatureRecordSchema: RogueClassFeatureRecordCodec;
declare const sorcererClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"sorcerer">;
  readonly mechanics: SorcererClassFeatureMechanicsCodec;
};
type SorcererClassFeatureRecordCodec = Schema.Struct<
  typeof sorcererClassFeatureRecordFields
>;
export type SorcererClassFeatureRecord =
  Schema.Schema.Type<SorcererClassFeatureRecordCodec>;
export declare const SorcererClassFeatureRecordSchema: SorcererClassFeatureRecordCodec;
declare const warlockClassFeatureRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"class_feature">;
  readonly acquiredAtLevel: Schema.Number;
  readonly className: Schema.Literal<"warlock">;
  readonly mechanics: WarlockClassFeatureMechanicsCodec;
};
type WarlockClassFeatureRecordCodec = Schema.Struct<
  typeof warlockClassFeatureRecordFields
>;
export type WarlockClassFeatureRecord =
  Schema.Schema.Type<WarlockClassFeatureRecordCodec>;
export declare const WarlockClassFeatureRecordSchema: WarlockClassFeatureRecordCodec;
declare const classFeatureRecordMembers: readonly [
  BardClassFeatureRecordCodec,
  WizardClassFeatureRecordCodec,
  BarbarianClassFeatureRecordCodec,
  FighterClassFeatureRecordCodec,
  ClericClassFeatureRecordCodec,
  DruidClassFeatureRecordCodec,
  MonkClassFeatureRecordCodec,
  PaladinClassFeatureRecordCodec,
  RangerClassFeatureRecordCodec,
  RogueClassFeatureRecordCodec,
  SorcererClassFeatureRecordCodec,
  WarlockClassFeatureRecordCodec,
];
type ClassFeatureRecordCodec = Schema.Union<typeof classFeatureRecordMembers>;
export type ClassFeatureRecord = Schema.Schema.Type<ClassFeatureRecordCodec>;
export declare const ClassFeatureRecordSchema: ClassFeatureRecordCodec;
declare const subclassRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"subclass">;
  readonly className: Schema.Literals<
    readonly [
      "barbarian",
      "bard",
      "cleric",
      "druid",
      "fighter",
      "monk",
      "paladin",
      "ranger",
      "rogue",
      "sorcerer",
      "warlock",
      "wizard",
    ]
  >;
  readonly featureGrants: Schema.withDecodingDefaultTypeKey<
    Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >,
    never
  >;
};
type SubclassRecordCodec = Schema.Struct<typeof subclassRecordFields>;
export declare const SubclassRecordSchema: SubclassRecordCodec;
declare const masteryRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"mastery">;
  readonly mechanics: MasteryMechanicsCodec;
};
type MasteryRecordCodec = Schema.Struct<typeof masteryRecordFields>;
export declare const MasteryRecordSchema: MasteryRecordCodec;
declare const featMechanicsMembers: readonly [
  PassiveMechanicsCodec,
  ActivatedAbilityMechanicsCodec,
  OnHitMasteryOrWeaponDamageDiceRerollMechanicsCodec,
  WeaponAttackDamageDieFloorMechanicsCodec,
  LightExtraAttackDamageAbilityModifierMechanicsCodec,
  TriggeredReplacementMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"grappler">;
    readonly punchAndGrab: Schema.Struct<{
      readonly trigger: Schema.Literal<"attack_action_unarmed_strike_hit_on_turn">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"damage">, Schema.Literal<"grapple">]
      >;
      readonly usageLimit: Schema.Struct<{
        readonly kind: Schema.Literal<"once_per_turn">;
      }>;
    }>;
    readonly attackAdvantage: Schema.Struct<{
      readonly mode: Schema.Literal<"advantage">;
      readonly on: Schema.Tuple<readonly [Schema.Literal<"attack_roll">]>;
      readonly target: Schema.Literal<"creature_grappled_by_you">;
    }>;
    readonly fastWrestler: Schema.Struct<{
      readonly movementCost: Schema.Literal<"no_extra_grapple_drag_cost">;
      readonly targetSize: Schema.Literal<"your_size_or_smaller">;
    }>;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"magic_initiate">;
    readonly spellList: Schema.Literals<readonly ["cleric", "druid", "wizard"]>;
  }>,
];
type FeatMechanicsCodec = Schema.Union<typeof featMechanicsMembers>;
export type FeatMechanics = Schema.Schema.Type<FeatMechanicsCodec>;
export declare const FeatMechanicsSchema: FeatMechanicsCodec;
declare const featRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"feat">;
  readonly category: Schema.Literals<
    readonly ["general", "fighting_style", "epic_boon", "origin"]
  >;
  readonly repeatable: Schema.optionalKey<Schema.Literal<true>>;
  readonly abilityScoreIncreaseChoice: Schema.optionalKey<
    Schema.Struct<{
      readonly abilityScope: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"all_abilities">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"specific_abilities">;
            readonly abilities: Schema.NonEmptyArray<
              Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >
            >;
          }>,
        ]
      >;
      readonly maxScore: Schema.brand<Schema.Number, "AbilityScore">;
      readonly methods: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"one_score">;
              readonly increase: Schema.brand<Schema.Number, "PositiveInteger">;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"two_scores">;
              readonly primaryIncrease: Schema.brand<
                Schema.Number,
                "PositiveInteger"
              >;
              readonly secondaryIncrease: Schema.brand<
                Schema.Number,
                "PositiveInteger"
              >;
            }>,
          ]
        >
      >;
    }>
  >;
  readonly mechanics: FeatMechanicsCodec;
};
type FeatRecordCodec = Schema.Struct<typeof featRecordFields>;
export type FeatRecord = Schema.Schema.Type<FeatRecordCodec>;
export declare const FeatRecordSchema: FeatRecordCodec;
declare const gnomishLineageMechanicsFields: {
  readonly family: Schema.Literal<"species_lineage_choice">;
  readonly choiceKey: Schema.Codec<
    "gnome_lineage",
    "gnome_lineage",
    never,
    never
  >;
  readonly timing: Schema.Literal<"species_selection">;
  readonly spellcastingAbilityChoice: Schema.Struct<{
    readonly kind: Schema.Literal<"spellcasting_ability_choice">;
    readonly abilities: Schema.Tuple<
      readonly [
        Schema.Literal<"int">,
        Schema.Literal<"wis">,
        Schema.Literal<"cha">,
      ]
    >;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<"forest_gnome", "forest_gnome", never, never>;
        readonly displayName: Schema.Codec<
          "Forest Gnome",
          "Forest Gnome",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "minor_illusion",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "speak_with_animals",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"prepared">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_free_casts">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "speak_with_animals",
                  never,
                  never
                >;
                readonly count: Schema.Struct<{
                  readonly kind: Schema.Literal<"proficiency_bonus">;
                }>;
                readonly resetCadence: Schema.Literal<"long_rest">;
              }>,
            ]
          >;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"rock_gnome", "rock_gnome", never, never>;
        readonly displayName: Schema.Codec<
          "Rock Gnome",
          "Rock Gnome",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "mending",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "prestidigitation",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly clockworkDevice: Schema.Struct<{
          readonly creation: Schema.Struct<{
            readonly trigger: Schema.Struct<{
              readonly kind: Schema.Literal<"prestidigitation_cast">;
              readonly spellId: Schema.Codec<
                string & import("effect/Brand").Brand<"UnitId">,
                "prestidigitation",
                never,
                never
              >;
              readonly castingTime: Schema.Struct<{
                readonly amount: Schema.Literal<10>;
                readonly unit: Schema.Literal<"minute">;
              }>;
            }>;
            readonly object: Schema.Struct<{
              readonly kind: Schema.Literal<"clockwork_device">;
              readonly size: Schema.Literal<"tiny">;
              readonly armorClass: Schema.Literal<5>;
              readonly hitPoints: Schema.Literal<1>;
            }>;
            readonly storedEffect: Schema.Struct<{
              readonly kind: Schema.Literal<"one_prestidigitation_effect_chosen_at_creation">;
              readonly optionChoicesLockedAtCreation: Schema.Literal<true>;
            }>;
          }>;
          readonly activation: Schema.Struct<{
            readonly action: Schema.Literal<"bonus_action">;
            readonly activator: Schema.Literal<"self_or_another_creature">;
            readonly contact: Schema.Literal<"touch">;
          }>;
          readonly concurrentLimit: Schema.Literal<3>;
          readonly duration: Schema.Struct<{
            readonly amount: Schema.Literal<8>;
            readonly unit: Schema.Literal<"hour">;
          }>;
          readonly dismantle: Schema.Struct<{
            readonly actor: Schema.Literal<"creator">;
            readonly action: Schema.Literal<"utilize">;
            readonly contact: Schema.Literal<"touch">;
          }>;
        }>;
      }>,
    ]
  >;
};
type GnomishLineageMechanicsCodec = Schema.Struct<
  typeof gnomishLineageMechanicsFields
>;
export declare const GnomishLineageMechanicsSchema: GnomishLineageMechanicsCodec;
declare const elvenLineageMechanicsFields: {
  readonly family: Schema.Literal<"species_lineage_choice">;
  readonly choiceKey: Schema.Codec<
    "elven_lineage",
    "elven_lineage",
    never,
    never
  >;
  readonly timing: Schema.Literal<"species_selection">;
  readonly spellcastingAbilityChoice: Schema.Struct<{
    readonly kind: Schema.Literal<"spellcasting_ability_choice">;
    readonly abilities: Schema.Tuple<
      readonly [
        Schema.Literal<"int">,
        Schema.Literal<"wis">,
        Schema.Literal<"cha">,
      ]
    >;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<"drow", "drow", never, never>;
        readonly displayName: Schema.Codec<"Drow", "Drow", never, never>;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_sense">;
                readonly sense: Schema.Literal<"darkvision">;
                readonly rangeFeet: Schema.Literal<120>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "dancing_lights",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "faerie_fire",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "faerie_fire",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "darkness",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "darkness",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"high_elf", "high_elf", never, never>;
        readonly displayName: Schema.Codec<
          "High Elf",
          "High Elf",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "prestidigitation",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "detect_magic",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "detect_magic",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "misty_step",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "misty_step",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
        readonly cantripReplacement: Schema.Struct<{
          readonly kind: Schema.Literal<"replace_lineage_cantrip">;
          readonly trigger: Schema.Literal<"long_rest">;
          readonly spellList: Schema.Literal<"wizard">;
        }>;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"wood_elf", "wood_elf", never, never>;
        readonly displayName: Schema.Codec<
          "Wood Elf",
          "Wood Elf",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"set_speed">;
                readonly feet: Schema.Literal<35>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "druidcraft",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "longstrider",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "longstrider",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "pass_without_trace",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "pass_without_trace",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
      }>,
    ]
  >;
};
type ElvenLineageMechanicsCodec = Schema.Struct<
  typeof elvenLineageMechanicsFields
>;
export declare const ElvenLineageMechanicsSchema: ElvenLineageMechanicsCodec;
declare const fiendishLegacyMechanicsFields: {
  readonly family: Schema.Literal<"species_lineage_choice">;
  readonly choiceKey: Schema.Codec<
    "fiendish_legacy",
    "fiendish_legacy",
    never,
    never
  >;
  readonly timing: Schema.Literal<"species_selection">;
  readonly spellcastingAbilityChoice: Schema.Struct<{
    readonly kind: Schema.Literal<"spellcasting_ability_choice">;
    readonly abilities: Schema.Tuple<
      readonly [
        Schema.Literal<"int">,
        Schema.Literal<"wis">,
        Schema.Literal<"cha">,
      ]
    >;
  }>;
  readonly options: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly id: Schema.Codec<"abyssal", "abyssal", never, never>;
        readonly displayName: Schema.Codec<"Abyssal", "Abyssal", never, never>;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_resistance">;
                readonly damageType: Schema.Literal<"poison">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "poison_spray",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "ray_of_sickness",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "ray_of_sickness",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "hold_person",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "hold_person",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"chthonic", "chthonic", never, never>;
        readonly displayName: Schema.Codec<
          "Chthonic",
          "Chthonic",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_resistance">;
                readonly damageType: Schema.Literal<"necrotic">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "chill_touch",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "false_life",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "false_life",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "ray_of_enfeeblement",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "ray_of_enfeeblement",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
      }>,
      Schema.Struct<{
        readonly id: Schema.Codec<"infernal", "infernal", never, never>;
        readonly displayName: Schema.Codec<
          "Infernal",
          "Infernal",
          never,
          never
        >;
        readonly mechanics: Schema.Struct<{
          readonly family: Schema.Literal<"passive">;
          readonly grants: Schema.Tuple<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_resistance">;
                readonly damageType: Schema.Literal<"fire">;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"grant_spell_access">;
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  "fire_bolt",
                  never,
                  never
                >;
                readonly mode: Schema.Literal<"known">;
              }>,
            ]
          >;
        }>;
        readonly characterLevelGrants: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<3>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "hellish_rebuke",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "hellish_rebuke",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly characterLevel: Schema.Literal<5>;
              readonly grants: Schema.Tuple<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_access">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "darkness",
                      never,
                      never
                    >;
                    readonly mode: Schema.Literal<"prepared">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"grant_spell_free_casts">;
                    readonly spellId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      "darkness",
                      never,
                      never
                    >;
                    readonly count: Schema.Literal<1>;
                    readonly resetCadence: Schema.Literal<"long_rest">;
                  }>,
                ]
              >;
            }>,
          ]
        >;
      }>,
    ]
  >;
};
type FiendishLegacyMechanicsCodec = Schema.Struct<
  typeof fiendishLegacyMechanicsFields
>;
export declare const FiendishLegacyMechanicsSchema: FiendishLegacyMechanicsCodec;
/**
 * A species trait that grants spells cast with the spellcasting ability chosen
 * for another trait of the same species: Otherworldly Presence's Thaumaturgy
 * uses the Fiendish Legacy's ability (SRD 5.2.1 character-origins.md, Tiefling).
 */
declare const speciesLineageAbilitySpellAccessMechanicsFields: {
  readonly family: Schema.Literal<"species_lineage_ability_spell_access">;
  readonly grants: Schema.Tuple<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"grant_spell_access">;
        readonly spellId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          "thaumaturgy",
          never,
          never
        >;
        readonly mode: Schema.Literal<"known">;
      }>,
    ]
  >;
  readonly spellcastingAbility: Schema.Struct<{
    readonly kind: Schema.Literal<"same_as_species_lineage">;
    readonly traitId: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      "species_tiefling_fiendish_legacy",
      never,
      never
    >;
  }>;
};
type SpeciesLineageAbilitySpellAccessMechanicsCodec = Schema.Struct<
  typeof speciesLineageAbilitySpellAccessMechanicsFields
>;
export declare const SpeciesLineageAbilitySpellAccessMechanicsSchema: SpeciesLineageAbilitySpellAccessMechanicsCodec;
declare const d20TestNaturalOneRerollMechanicsFields: {
  readonly family: Schema.Literal<"d20_test_natural_one_reroll">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"d20_test_roll_is">;
    readonly dieFace: Schema.Literal<1>;
  }>;
  readonly reroll: Schema.Struct<{
    readonly kind: Schema.Literal<"reroll_triggering_d20">;
    readonly use: Schema.Literal<"new_roll">;
  }>;
  readonly optional: Schema.Literal<true>;
};
type D20TestNaturalOneRerollMechanicsCodec = Schema.Struct<
  typeof d20TestNaturalOneRerollMechanicsFields
>;
export declare const D20TestNaturalOneRerollMechanicsSchema: D20TestNaturalOneRerollMechanicsCodec;
declare const creatureSpaceMovementPermissionMechanicsFields: {
  readonly family: Schema.Literal<"creature_space_movement_permission">;
  readonly moveThrough: Schema.Struct<{
    readonly kind: Schema.Literal<"occupied_creature_space">;
    readonly creatureSizeRelationToSelf: Schema.Literal<"larger">;
  }>;
  readonly canStopInOccupiedSpace: Schema.Literal<false>;
};
type CreatureSpaceMovementPermissionMechanicsCodec = Schema.Struct<
  typeof creatureSpaceMovementPermissionMechanicsFields
>;
export declare const CreatureSpaceMovementPermissionMechanicsSchema: CreatureSpaceMovementPermissionMechanicsCodec;
declare const hideActionObscurementPermissionMechanicsFields: {
  readonly family: Schema.Literal<"hide_action_obscurement_permission">;
  readonly action: Schema.Literal<"hide">;
  readonly allowedObscurement: Schema.Struct<{
    readonly kind: Schema.Literal<"obscured_only_by_creature">;
    readonly creatureSizeRelationToSelf: Schema.Literal<"at_least_one_size_larger">;
  }>;
};
type HideActionObscurementPermissionMechanicsCodec = Schema.Struct<
  typeof hideActionObscurementPermissionMechanicsFields
>;
export declare const HideActionObscurementPermissionMechanicsSchema: HideActionObscurementPermissionMechanicsCodec;
declare const restTriggeredHeroicInspirationMechanicsFields: {
  readonly family: Schema.Literal<"rest_triggered_heroic_inspiration">;
  readonly trigger: Schema.Struct<{
    readonly kind: Schema.Literal<"finish_rest">;
    readonly rest: Schema.Literals<readonly ["short", "long"]>;
  }>;
  readonly grant: Schema.Struct<{
    readonly kind: Schema.Literal<"heroic_inspiration">;
  }>;
};
type RestTriggeredHeroicInspirationMechanicsCodec = Schema.Struct<
  typeof restTriggeredHeroicInspirationMechanicsFields
>;
export declare const RestTriggeredHeroicInspirationMechanicsSchema: RestTriggeredHeroicInspirationMechanicsCodec;
declare const sleeplessTranceMechanicsFields: {
  readonly family: Schema.Literal<"sleepless_trance">;
  readonly sleep: Schema.Struct<{
    readonly needed: Schema.Literal<false>;
    readonly magicCanImpose: Schema.Literal<false>;
  }>;
  readonly longRest: Schema.Struct<{
    readonly kind: Schema.Literal<"trancelike_meditation">;
    readonly minimumHours: Schema.Literal<4>;
    readonly consciousness: Schema.Literal<"retained">;
  }>;
};
type SleeplessTranceMechanicsCodec = Schema.Struct<
  typeof sleeplessTranceMechanicsFields
>;
export declare const SleeplessTranceMechanicsSchema: SleeplessTranceMechanicsCodec;
declare const speciesTraitMechanicsMembers: readonly [
  PassiveMechanicsCodec,
  ActivatedAbilityMechanicsCodec,
  TriggeredReplacementMechanicsCodec,
  GnomishLineageMechanicsCodec,
  ElvenLineageMechanicsCodec,
  FiendishLegacyMechanicsCodec,
  SpeciesLineageAbilitySpellAccessMechanicsCodec,
  D20TestNaturalOneRerollMechanicsCodec,
  CreatureSpaceMovementPermissionMechanicsCodec,
  HideActionObscurementPermissionMechanicsCodec,
  RestTriggeredHeroicInspirationMechanicsCodec,
  SleeplessTranceMechanicsCodec,
];
type SpeciesTraitMechanicsCodec = Schema.Union<
  typeof speciesTraitMechanicsMembers
>;
export type SpeciesTraitMechanics =
  Schema.Schema.Type<SpeciesTraitMechanicsCodec>;
export declare const SpeciesTraitMechanicsSchema: SpeciesTraitMechanicsCodec;
declare const speciesTraitRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species_trait">;
  readonly species: Schema.Codec<string, string, never, never>;
  readonly acquiredAtCharacterLevel: Schema.optionalKey<Schema.Number>;
  readonly mechanics: SpeciesTraitMechanicsCodec;
};
type SpeciesTraitRecordCodec = Schema.Struct<typeof speciesTraitRecordFields>;
export type SpeciesTraitRecord = Schema.Schema.Type<SpeciesTraitRecordCodec>;
export declare const SpeciesTraitRecordSchema: SpeciesTraitRecordCodec;
export declare const BackgroundToolProficiencySchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"specific_tool">;
      readonly toolId: Schema.Codec<string, string, never, never>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"tool_category_choice">;
      readonly category: Schema.Literals<
        readonly ["gaming_set", "artisan_tool"]
      >;
      readonly choose: Schema.Number;
    }>,
  ]
>;
declare const backgroundRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"background">;
  readonly abilityScoreIncrease: Schema.Struct<{
    readonly abilities: Schema.Tuple<
      readonly [
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
        Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
      ]
    >;
    readonly methods: Schema.Tuple<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"two_scores">;
          readonly primaryIncrease: Schema.Literal<2>;
          readonly secondaryIncrease: Schema.Literal<1>;
          readonly maxScore: Schema.Literal<20>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"three_scores">;
          readonly eachIncrease: Schema.Literal<1>;
          readonly maxScore: Schema.Literal<20>;
        }>,
      ]
    >;
  }>;
  readonly originFeatId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly skillProficiencies: Schema.NonEmptyArray<
    Schema.Literals<
      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
        import("@dnd/shared/game-facts").SurfaceSkill
      >
    >
  >;
  readonly toolProficiency: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"specific_tool">;
        readonly toolId: Schema.Codec<string, string, never, never>;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"tool_category_choice">;
        readonly category: Schema.Literals<
          readonly ["gaming_set", "artisan_tool"]
        >;
        readonly choose: Schema.Number;
      }>,
    ]
  >;
  readonly startingEquipment: Schema.NonEmptyArray<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"coin_grant">;
          readonly coinsGp: Schema.Number;
        }>,
        Schema.Struct<{
          readonly id: Schema.Codec<string, string, never, never>;
          readonly kind: Schema.Literal<"item_bundle">;
          readonly items: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref">;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selected_tool_proficiency">;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                  readonly authoredItemId: Schema.Codec<
                    string,
                    string,
                    never,
                    never
                  >;
                  readonly unitId: Schema.Codec<
                    string & import("effect/Brand").Brand<"UnitId">,
                    string,
                    never,
                    never
                  >;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"draft_owned_item">;
                  readonly itemName: Schema.Codec<string, string, never, never>;
                  readonly quantity: Schema.optionalKey<Schema.Number>;
                }>,
              ]
            >
          >;
          readonly coinsGp: Schema.optionalKey<Schema.Number>;
        }>,
      ]
    >
  >;
};
type BackgroundRecordCodec = Schema.Struct<typeof backgroundRecordFields>;
export declare const BackgroundRecordSchema: BackgroundRecordCodec;
export declare const OrcSpeciesTraitsSchema: Schema.Struct<{
  readonly adrenalineRush: Schema.Literal<"orc_adrenaline_rush">;
  readonly darkvision: Schema.Literal<"orc_darkvision">;
  readonly relentlessEndurance: Schema.Literal<"orc_relentless_endurance">;
}>;
export declare const DragonbornSpeciesTraitsSchema: Schema.Struct<{
  readonly breathWeapon: Schema.Literal<"species_dragonborn_breath_weapon">;
  readonly damageResistance: Schema.Literal<"species_dragonborn_damage_resistance">;
  readonly darkvision: Schema.Literal<"species_dragonborn_darkvision">;
  readonly draconicFlight: Schema.Literal<"species_dragonborn_draconic_flight">;
}>;
export declare const DragonbornSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"dragonborn">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"medium">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly breathWeapon: Schema.Literal<"species_dragonborn_breath_weapon">;
    readonly damageResistance: Schema.Literal<"species_dragonborn_damage_resistance">;
    readonly darkvision: Schema.Literal<"species_dragonborn_darkvision">;
    readonly draconicFlight: Schema.Literal<"species_dragonborn_draconic_flight">;
  }>;
  readonly draconicAncestry: Schema.Struct<{
    readonly damageType: Schema.Struct<{
      readonly kind: Schema.Literal<"choice_table">;
      readonly holeId: Schema.Codec<
        "species_dragonborn_draconic_ancestry_damage_type",
        "species_dragonborn_draconic_ancestry_damage_type",
        never,
        never
      >;
      readonly label: Schema.Codec<
        "draconic ancestry",
        "draconic ancestry",
        never,
        never
      >;
      readonly options: Schema.Tuple<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<"black", "black", never, never>;
            readonly displayName: Schema.Codec<"Black", "Black", never, never>;
            readonly damageType: Schema.Literal<"acid">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"blue", "blue", never, never>;
            readonly displayName: Schema.Codec<"Blue", "Blue", never, never>;
            readonly damageType: Schema.Literal<"lightning">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"brass", "brass", never, never>;
            readonly displayName: Schema.Codec<"Brass", "Brass", never, never>;
            readonly damageType: Schema.Literal<"fire">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"bronze", "bronze", never, never>;
            readonly displayName: Schema.Codec<
              "Bronze",
              "Bronze",
              never,
              never
            >;
            readonly damageType: Schema.Literal<"lightning">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"copper", "copper", never, never>;
            readonly displayName: Schema.Codec<
              "Copper",
              "Copper",
              never,
              never
            >;
            readonly damageType: Schema.Literal<"acid">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"gold", "gold", never, never>;
            readonly displayName: Schema.Codec<"Gold", "Gold", never, never>;
            readonly damageType: Schema.Literal<"fire">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"green", "green", never, never>;
            readonly displayName: Schema.Codec<"Green", "Green", never, never>;
            readonly damageType: Schema.Literal<"poison">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"red", "red", never, never>;
            readonly displayName: Schema.Codec<"Red", "Red", never, never>;
            readonly damageType: Schema.Literal<"fire">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"silver", "silver", never, never>;
            readonly displayName: Schema.Codec<
              "Silver",
              "Silver",
              never,
              never
            >;
            readonly damageType: Schema.Literal<"cold">;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<"white", "white", never, never>;
            readonly displayName: Schema.Codec<"White", "White", never, never>;
            readonly damageType: Schema.Literal<"cold">;
          }>,
        ]
      >;
    }>;
  }>;
}>;
export declare const DwarfSpeciesTraitsSchema: Schema.Struct<{
  readonly darkvision: Schema.Literal<"dwarf_darkvision">;
  readonly dwarvenResilience: Schema.Literal<"dwarf_dwarven_resilience">;
  readonly dwarvenToughness: Schema.Literal<"dwarf_dwarven_toughness">;
}>;
export declare const DwarfSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"dwarf">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"medium">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly darkvision: Schema.Literal<"dwarf_darkvision">;
    readonly dwarvenResilience: Schema.Literal<"dwarf_dwarven_resilience">;
    readonly dwarvenToughness: Schema.Literal<"dwarf_dwarven_toughness">;
  }>;
}>;
export declare const ElfSpeciesTraitsSchema: Schema.Struct<{
  readonly darkvision: Schema.Literal<"elf_darkvision">;
  readonly feyAncestry: Schema.Literal<"species_elf_fey_ancestry">;
  readonly keenSenses: Schema.Literal<"species_elf_keen_senses">;
  readonly elvenLineage: Schema.Literal<"species_elf_elven_lineage">;
  readonly trance: Schema.Literal<"species_elf_trance">;
}>;
export declare const ElfSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"elf">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"medium">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly darkvision: Schema.Literal<"elf_darkvision">;
    readonly feyAncestry: Schema.Literal<"species_elf_fey_ancestry">;
    readonly keenSenses: Schema.Literal<"species_elf_keen_senses">;
    readonly elvenLineage: Schema.Literal<"species_elf_elven_lineage">;
    readonly trance: Schema.Literal<"species_elf_trance">;
  }>;
}>;
export declare const GnomeSpeciesTraitsSchema: Schema.Struct<{
  readonly darkvision: Schema.Literal<"species_gnome_darkvision">;
  readonly gnomishCunning: Schema.Literal<"species_gnome_gnomish_cunning">;
  readonly gnomishLineage: Schema.Literal<"species_gnome_gnomish_lineage">;
}>;
export declare const GnomeSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"gnome">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"small">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly darkvision: Schema.Literal<"species_gnome_darkvision">;
    readonly gnomishCunning: Schema.Literal<"species_gnome_gnomish_cunning">;
    readonly gnomishLineage: Schema.Literal<"species_gnome_gnomish_lineage">;
  }>;
}>;
export declare const HalflingSpeciesTraitsSchema: Schema.Struct<{
  readonly brave: Schema.Literal<"species_halfling_brave">;
  readonly halflingNimbleness: Schema.Literal<"species_halfling_nimbleness">;
  readonly luck: Schema.Literal<"species_halfling_luck">;
  readonly naturallyStealthy: Schema.Literal<"species_halfling_naturally_stealthy">;
}>;
export declare const HalflingSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"halfling">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"small">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly brave: Schema.Literal<"species_halfling_brave">;
    readonly halflingNimbleness: Schema.Literal<"species_halfling_nimbleness">;
    readonly luck: Schema.Literal<"species_halfling_luck">;
    readonly naturallyStealthy: Schema.Literal<"species_halfling_naturally_stealthy">;
  }>;
}>;
export declare const HumanSpeciesTraitsSchema: Schema.Struct<{
  readonly resourceful: Schema.Literal<"species_human_resourceful">;
  readonly skillful: Schema.Literal<"species_human_skillful">;
  readonly versatile: Schema.Literal<"species_human_versatile">;
}>;
export declare const HumanSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"human">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"choice">;
    readonly options: Schema.Tuple<
      readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
    >;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly resourceful: Schema.Literal<"species_human_resourceful">;
    readonly skillful: Schema.Literal<"species_human_skillful">;
    readonly versatile: Schema.Literal<"species_human_versatile">;
  }>;
}>;
export declare const GoliathSpeciesTraitsSchema: Schema.Struct<{
  readonly largeForm: Schema.Literal<"species_goliath_large_form">;
  readonly powerfulBuild: Schema.Literal<"species_goliath_powerful_build">;
}>;
export declare const GoliathSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"goliath">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"medium">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<35>;
  }>;
  readonly traits: Schema.Struct<{
    readonly largeForm: Schema.Literal<"species_goliath_large_form">;
    readonly powerfulBuild: Schema.Literal<"species_goliath_powerful_build">;
  }>;
}>;
export declare const OrcSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"orc">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly size: Schema.Literal<"medium">;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly adrenalineRush: Schema.Literal<"orc_adrenaline_rush">;
    readonly darkvision: Schema.Literal<"orc_darkvision">;
    readonly relentlessEndurance: Schema.Literal<"orc_relentless_endurance">;
  }>;
}>;
export declare const TieflingSpeciesTraitsSchema: Schema.Struct<{
  readonly darkvision: Schema.Literal<"species_tiefling_darkvision">;
  readonly fiendishLegacy: Schema.Literal<"species_tiefling_fiendish_legacy">;
  readonly otherworldlyPresence: Schema.Literal<"species_tiefling_otherworldly_presence">;
}>;
export declare const TieflingSpeciesRecordSchema: Schema.Struct<{
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"species">;
  readonly creatureType: Schema.Literal<"humanoid">;
  readonly species: Schema.Literal<"tiefling">;
  readonly size: Schema.Struct<{
    readonly kind: Schema.Literal<"choice">;
    readonly options: Schema.Tuple<
      readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
    >;
  }>;
  readonly speed: Schema.Struct<{
    readonly walkFeet: Schema.Literal<30>;
  }>;
  readonly traits: Schema.Struct<{
    readonly darkvision: Schema.Literal<"species_tiefling_darkvision">;
    readonly fiendishLegacy: Schema.Literal<"species_tiefling_fiendish_legacy">;
    readonly otherworldlyPresence: Schema.Literal<"species_tiefling_otherworldly_presence">;
  }>;
}>;
declare const speciesRecordMembers: readonly [
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"dragonborn">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly breathWeapon: Schema.Literal<"species_dragonborn_breath_weapon">;
      readonly damageResistance: Schema.Literal<"species_dragonborn_damage_resistance">;
      readonly darkvision: Schema.Literal<"species_dragonborn_darkvision">;
      readonly draconicFlight: Schema.Literal<"species_dragonborn_draconic_flight">;
    }>;
    readonly draconicAncestry: Schema.Struct<{
      readonly damageType: Schema.Struct<{
        readonly kind: Schema.Literal<"choice_table">;
        readonly holeId: Schema.Codec<
          "species_dragonborn_draconic_ancestry_damage_type",
          "species_dragonborn_draconic_ancestry_damage_type",
          never,
          never
        >;
        readonly label: Schema.Codec<
          "draconic ancestry",
          "draconic ancestry",
          never,
          never
        >;
        readonly options: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly id: Schema.Codec<"black", "black", never, never>;
              readonly displayName: Schema.Codec<
                "Black",
                "Black",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"acid">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"blue", "blue", never, never>;
              readonly displayName: Schema.Codec<"Blue", "Blue", never, never>;
              readonly damageType: Schema.Literal<"lightning">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"brass", "brass", never, never>;
              readonly displayName: Schema.Codec<
                "Brass",
                "Brass",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"bronze", "bronze", never, never>;
              readonly displayName: Schema.Codec<
                "Bronze",
                "Bronze",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"lightning">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"copper", "copper", never, never>;
              readonly displayName: Schema.Codec<
                "Copper",
                "Copper",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"acid">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"gold", "gold", never, never>;
              readonly displayName: Schema.Codec<"Gold", "Gold", never, never>;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"green", "green", never, never>;
              readonly displayName: Schema.Codec<
                "Green",
                "Green",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"poison">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"red", "red", never, never>;
              readonly displayName: Schema.Codec<"Red", "Red", never, never>;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"silver", "silver", never, never>;
              readonly displayName: Schema.Codec<
                "Silver",
                "Silver",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"cold">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"white", "white", never, never>;
              readonly displayName: Schema.Codec<
                "White",
                "White",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"cold">;
            }>,
          ]
        >;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"dwarf">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"dwarf_darkvision">;
      readonly dwarvenResilience: Schema.Literal<"dwarf_dwarven_resilience">;
      readonly dwarvenToughness: Schema.Literal<"dwarf_dwarven_toughness">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"elf">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"elf_darkvision">;
      readonly feyAncestry: Schema.Literal<"species_elf_fey_ancestry">;
      readonly keenSenses: Schema.Literal<"species_elf_keen_senses">;
      readonly elvenLineage: Schema.Literal<"species_elf_elven_lineage">;
      readonly trance: Schema.Literal<"species_elf_trance">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"gnome">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"small">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"species_gnome_darkvision">;
      readonly gnomishCunning: Schema.Literal<"species_gnome_gnomish_cunning">;
      readonly gnomishLineage: Schema.Literal<"species_gnome_gnomish_lineage">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"halfling">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"small">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly brave: Schema.Literal<"species_halfling_brave">;
      readonly halflingNimbleness: Schema.Literal<"species_halfling_nimbleness">;
      readonly luck: Schema.Literal<"species_halfling_luck">;
      readonly naturallyStealthy: Schema.Literal<"species_halfling_naturally_stealthy">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"human">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
      >;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly resourceful: Schema.Literal<"species_human_resourceful">;
      readonly skillful: Schema.Literal<"species_human_skillful">;
      readonly versatile: Schema.Literal<"species_human_versatile">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"goliath">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<35>;
    }>;
    readonly traits: Schema.Struct<{
      readonly largeForm: Schema.Literal<"species_goliath_large_form">;
      readonly powerfulBuild: Schema.Literal<"species_goliath_powerful_build">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"orc">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly adrenalineRush: Schema.Literal<"orc_adrenaline_rush">;
      readonly darkvision: Schema.Literal<"orc_darkvision">;
      readonly relentlessEndurance: Schema.Literal<"orc_relentless_endurance">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"tiefling">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
      >;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"species_tiefling_darkvision">;
      readonly fiendishLegacy: Schema.Literal<"species_tiefling_fiendish_legacy">;
      readonly otherworldlyPresence: Schema.Literal<"species_tiefling_otherworldly_presence">;
    }>;
  }>,
];
type SpeciesRecordCodec = Schema.Union<typeof speciesRecordMembers>;
export declare const SpeciesRecordSchema: SpeciesRecordCodec;
declare const magicItemComponentMechanicsMembers: readonly [
  PassiveMechanicsCodec,
  ActivatedAbilityMechanicsCodec,
  TriggeredReactionAbilityMechanicsCodec,
  OnHitMasteryOrWeaponDamageDiceRerollMechanicsCodec,
  MagicItemSpawnedCreatureMechanicsCodec,
];
type MagicItemComponentMechanicsCodec = Schema.Union<
  typeof magicItemComponentMechanicsMembers
>;
export type MagicItemComponentMechanics =
  Schema.Schema.Type<MagicItemComponentMechanicsCodec>;
export declare const MagicItemComponentMechanicsSchema: MagicItemComponentMechanicsCodec;
declare const compositeMagicItemMechanicsFields: {
  readonly family: Schema.Literal<"composite">;
  readonly parts: Schema.NonEmptyArray<MagicItemComponentMechanicsCodec>;
};
type CompositeMagicItemMechanicsCodec = Schema.Struct<
  typeof compositeMagicItemMechanicsFields
>;
export type CompositeMagicItemMechanics =
  Schema.Schema.Type<CompositeMagicItemMechanicsCodec>;
export declare const CompositeMagicItemMechanicsSchema: CompositeMagicItemMechanicsCodec;
export declare const ItemChargeActivationIdSchema: Schema.Codec<
  string & import("effect/Brand").Brand<"ItemChargeActivationId">,
  string,
  never,
  never
>;
export declare const SharedChargePoolMagicItemMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"shared_charge_pool">;
  readonly pool: Schema.Struct<{
    readonly kind: Schema.Literal<"charge_pool">;
    readonly poolId: Schema.Codec<
      string & import("effect/Brand").Brand<"ItemChargePoolId">,
      string,
      never,
      never
    >;
    readonly cap: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly uses: Schema.Number;
    }>;
    readonly recharge: Schema.optionalKey<
      Schema.Struct<{
        readonly kind: Schema.Literal<"dawn">;
        readonly regain: Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly expr: Schema.Struct<{
            readonly dice: Schema.Number;
            readonly dieSize: Schema.Number;
          }>;
        }>;
      }>
    >;
  }>;
  readonly activations: Schema.NonEmptyArray<
    Schema.Struct<{
      readonly activationId: Schema.Codec<
        string & import("effect/Brand").Brand<"ItemChargeActivationId">,
        string,
        never,
        never
      >;
      readonly poolId: Schema.Codec<
        string & import("effect/Brand").Brand<"ItemChargePoolId">,
        string,
        never,
        never
      >;
      readonly chargeCost: Schema.Number;
      readonly activationCost: Schema.Struct<{
        readonly kind: Schema.Literal<"standard_action">;
        readonly action: Schema.Literal<"magic">;
      }>;
      readonly condition: Schema.Struct<{
        readonly kind: Schema.Literal<"holding_item">;
      }>;
      readonly phase: Schema.Struct<{
        readonly kind: Schema.Literal<"direct">;
        readonly attachment: Schema.Struct<{
          readonly kind: Schema.Literal<"self">;
        }>;
        readonly effects: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly kind: Schema.Literal<"heal_hp">;
            readonly amount: Schema.Struct<{
              readonly kind: Schema.Literal<"fixed">;
              readonly expr: Schema.Struct<{
                readonly dice: Schema.Number;
                readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
                readonly flat: Schema.optionalKey<Schema.Int>;
              }>;
            }>;
            readonly target: Schema.Literal<"self">;
          }>
        >;
      }>;
    }>
  >;
}>;
export declare const ConsumableHealingMagicItemMechanicsSchema: Schema.Struct<{
  readonly family: Schema.Literal<"consumable_healing">;
  readonly activationCost: Schema.Struct<{
    readonly kind: Schema.Literal<"bonus_action">;
  }>;
  readonly recipient: Schema.Struct<{
    readonly kind: Schema.Literal<"drink_or_administer">;
    readonly administerRangeFeet: Schema.Literal<5>;
    readonly requirement: Schema.Literal<"swallow">;
  }>;
  readonly amount: Schema.Struct<{
    readonly kind: Schema.Literal<"fixed">;
    readonly expr: Schema.Struct<{
      readonly dice: Schema.Number;
      readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
      readonly flat: Schema.optionalKey<Schema.Int>;
    }>;
  }>;
}>;
declare const magicItemMechanicsMembers: readonly [
  MagicItemComponentMechanicsCodec,
  CompositeMagicItemMechanicsCodec,
  Schema.Struct<{
    readonly family: Schema.Literal<"shared_charge_pool">;
    readonly pool: Schema.Struct<{
      readonly kind: Schema.Literal<"charge_pool">;
      readonly poolId: Schema.Codec<
        string & import("effect/Brand").Brand<"ItemChargePoolId">,
        string,
        never,
        never
      >;
      readonly cap: Schema.Struct<{
        readonly kind: Schema.Literal<"fixed">;
        readonly uses: Schema.Number;
      }>;
      readonly recharge: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"dawn">;
          readonly regain: Schema.Struct<{
            readonly kind: Schema.Literal<"fixed">;
            readonly expr: Schema.Struct<{
              readonly dice: Schema.Number;
              readonly dieSize: Schema.Number;
            }>;
          }>;
        }>
      >;
    }>;
    readonly activations: Schema.NonEmptyArray<
      Schema.Struct<{
        readonly activationId: Schema.Codec<
          string & import("effect/Brand").Brand<"ItemChargeActivationId">,
          string,
          never,
          never
        >;
        readonly poolId: Schema.Codec<
          string & import("effect/Brand").Brand<"ItemChargePoolId">,
          string,
          never,
          never
        >;
        readonly chargeCost: Schema.Number;
        readonly activationCost: Schema.Struct<{
          readonly kind: Schema.Literal<"standard_action">;
          readonly action: Schema.Literal<"magic">;
        }>;
        readonly condition: Schema.Struct<{
          readonly kind: Schema.Literal<"holding_item">;
        }>;
        readonly phase: Schema.Struct<{
          readonly kind: Schema.Literal<"direct">;
          readonly attachment: Schema.Struct<{
            readonly kind: Schema.Literal<"self">;
          }>;
          readonly effects: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly kind: Schema.Literal<"heal_hp">;
              readonly amount: Schema.Struct<{
                readonly kind: Schema.Literal<"fixed">;
                readonly expr: Schema.Struct<{
                  readonly dice: Schema.Number;
                  readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
                  readonly flat: Schema.optionalKey<Schema.Int>;
                }>;
              }>;
              readonly target: Schema.Literal<"self">;
            }>
          >;
        }>;
      }>
    >;
  }>,
  Schema.Struct<{
    readonly family: Schema.Literal<"consumable_healing">;
    readonly activationCost: Schema.Struct<{
      readonly kind: Schema.Literal<"bonus_action">;
    }>;
    readonly recipient: Schema.Struct<{
      readonly kind: Schema.Literal<"drink_or_administer">;
      readonly administerRangeFeet: Schema.Literal<5>;
      readonly requirement: Schema.Literal<"swallow">;
    }>;
    readonly amount: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Number;
        readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
        readonly flat: Schema.optionalKey<Schema.Int>;
      }>;
    }>;
  }>,
];
type MagicItemMechanicsCodec = Schema.Union<typeof magicItemMechanicsMembers>;
export type MagicItemMechanics = Schema.Schema.Type<MagicItemMechanicsCodec>;
export declare const MagicItemMechanicsSchema: MagicItemMechanicsCodec;
declare const magicItemAttunementRestrictionMembers: readonly [
  Schema.Struct<{
    readonly kind: Schema.Literal<"spellcaster">;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"class_list">;
    readonly classes: Schema.NonEmptyArray<
      Schema.Literals<
        readonly [
          "barbarian",
          "bard",
          "cleric",
          "druid",
          "fighter",
          "monk",
          "paladin",
          "ranger",
          "rogue",
          "sorcerer",
          "warlock",
          "wizard",
        ]
      >
    >;
  }>,
];
type MagicItemAttunementRestrictionCodec = Schema.Union<
  typeof magicItemAttunementRestrictionMembers
>;
export declare const MagicItemAttunementRestrictionSchema: MagicItemAttunementRestrictionCodec;
declare const itemDestructionPolicyMembers: readonly [
  Schema.Struct<{
    readonly kind: Schema.Literal<"none">;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"becomes_nonmagical_on_hit">;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"last_charge_roll">;
    readonly die: Schema.Finite;
    readonly destroyOn: Schema.Finite;
  }>,
  Schema.Struct<{
    readonly kind: Schema.Literal<"permanent_on_empty">;
  }>,
];
type ItemDestructionPolicyCodec = Schema.Union<
  typeof itemDestructionPolicyMembers
>;
export declare const ItemDestructionPolicySchema: ItemDestructionPolicyCodec;
export declare const HELD_ITEM_LAST_CHARGE_DESTRUCTION: {
  readonly kind: "last_charge_roll";
  readonly die: 20;
  readonly destroyOn: 1;
};
declare const magicItemAttunementMembers: readonly [
  Schema.Struct<{
    readonly requiresAttunement: Schema.Literal<false>;
  }>,
  Schema.Struct<{
    readonly requiresAttunement: Schema.Literal<true>;
    readonly attunementRestriction: Schema.optionalKey<MagicItemAttunementRestrictionCodec>;
  }>,
];
type MagicItemAttunementCodec = Schema.Union<typeof magicItemAttunementMembers>;
export declare const MagicItemAttunementSchema: MagicItemAttunementCodec;
declare const magicItemVariantFields: {
  readonly id: Schema.Codec<string, string, never, never>;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly description: Schema.optionalKey<
    Schema.Codec<string, string, never, never>
  >;
  readonly rarity: Schema.Literals<
    readonly [
      "common",
      "uncommon",
      "rare",
      "very_rare",
      "legendary",
      "artifact",
    ]
  >;
  readonly mechanics: MagicItemMechanicsCodec;
  readonly destruction: ItemDestructionPolicyCodec;
  readonly attunementOverride: Schema.optionalKey<MagicItemAttunementCodec>;
};
type MagicItemVariantCodec = Schema.Struct<typeof magicItemVariantFields>;
export type MagicItemVariant = Schema.Schema.Type<MagicItemVariantCodec>;
export declare const MagicItemVariantSchema: MagicItemVariantCodec;
declare const magicItemRecordMembers: readonly [
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly rarity: Schema.Literals<
      readonly [
        "common",
        "uncommon",
        "rare",
        "very_rare",
        "legendary",
        "artifact",
      ]
    >;
    readonly mechanics: MagicItemMechanicsCodec;
    readonly destruction: ItemDestructionPolicyCodec;
    readonly requiresAttunement: Schema.Literal<false>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly rarity: Schema.Literals<
      readonly [
        "common",
        "uncommon",
        "rare",
        "very_rare",
        "legendary",
        "artifact",
      ]
    >;
    readonly mechanics: MagicItemMechanicsCodec;
    readonly destruction: ItemDestructionPolicyCodec;
    readonly requiresAttunement: Schema.Literal<true>;
    readonly attunementRestriction: Schema.optionalKey<MagicItemAttunementRestrictionCodec>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly defaultAttunement: MagicItemAttunementCodec;
    readonly variants: Schema.NonEmptyArray<MagicItemVariantCodec>;
  }>,
];
type MagicItemRecordCodec = Schema.Union<typeof magicItemRecordMembers>;
export type MagicItemRecord = Schema.Schema.Type<MagicItemRecordCodec>;
export declare const MagicItemRecordSchema: MagicItemRecordCodec;
declare const magicEquipmentTraitFields: {
  readonly rarity: Schema.Literals<
    readonly [
      "common",
      "uncommon",
      "rare",
      "very_rare",
      "legendary",
      "artifact",
    ]
  >;
  readonly attunement: MagicItemAttunementCodec;
  readonly mechanics: MagicItemMechanicsCodec;
  readonly destruction: ItemDestructionPolicyCodec;
};
type MagicEquipmentTraitCodec = Schema.Struct<typeof magicEquipmentTraitFields>;
export type MagicEquipmentTrait = Schema.Schema.Type<MagicEquipmentTraitCodec>;
export declare const MagicEquipmentTraitSchema: MagicEquipmentTraitCodec;
declare const magicEquipmentVariantFields: {
  readonly id: Schema.Codec<string, string, never, never>;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly description: Schema.optionalKey<
    Schema.Codec<string, string, never, never>
  >;
  readonly magic: MagicEquipmentTraitCodec;
};
type MagicEquipmentVariantCodec = Schema.Struct<
  typeof magicEquipmentVariantFields
>;
export type MagicEquipmentVariant =
  Schema.Schema.Type<MagicEquipmentVariantCodec>;
export declare const MagicEquipmentVariantSchema: MagicEquipmentVariantCodec;
declare const armorRecordMembers: readonly [
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"light">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"light_dex">;
      readonly base: Schema.Finite;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"medium">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"medium_dex_max_2">;
      readonly base: Schema.Finite;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"heavy">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"heavy_fixed">;
      readonly ac: Schema.Finite;
    }>;
  }>,
];
type ArmorRecordCodec = Schema.Union<typeof armorRecordMembers>;
export declare const ArmorRecordSchema: ArmorRecordCodec;
declare const armorTemplateRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"armor_template">;
  readonly template: Schema.Literal<"any_armor_magic">;
  readonly armorApplicability: Schema.Struct<{
    readonly kind: Schema.Literal<"any_armor">;
    readonly categories: Schema.NonEmptyArray<
      Schema.Literals<readonly ["light", "medium", "heavy"]>
    >;
    readonly excludedArmorIds: Schema.optionalKey<
      Schema.$Array<
        Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >
      >
    >;
  }>;
  readonly variants: Schema.NonEmptyArray<MagicEquipmentVariantCodec>;
};
type ArmorTemplateRecordCodec = Schema.Struct<typeof armorTemplateRecordFields>;
export type ArmorTemplateRecord = Schema.Schema.Type<ArmorTemplateRecordCodec>;
export declare const ArmorTemplateRecordSchema: ArmorTemplateRecordCodec;
declare const shieldRecordMembers: readonly [
  Schema.Struct<{
    id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    name: Schema.Codec<string, string, never, never>;
    provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    kind: Schema.Literal<"shield">;
    armorClassProjection: Schema.Struct<{
      readonly kind: Schema.Literal<"trained_shield_bonus">;
      readonly handUse: Schema.Literal<"shield">;
      readonly trainingRequired: Schema.Literal<"shield">;
      readonly bonus: Schema.Finite;
    }>;
    weightPounds: Schema.Finite;
    costGp: Schema.Finite;
    donDoff: Schema.Struct<{
      readonly action: Schema.Literal<"utilize">;
    }>;
  }>,
];
type ShieldRecordCodec = Schema.Union<typeof shieldRecordMembers>;
export declare const ShieldRecordSchema: ShieldRecordCodec;
declare const shieldTemplateRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"shield_template">;
  readonly template: Schema.Literal<"shield_magic">;
  readonly armorClassProjection: Schema.Struct<{
    readonly kind: Schema.Literal<"trained_shield_bonus">;
    readonly handUse: Schema.Literal<"shield">;
    readonly trainingRequired: Schema.Literal<"shield">;
    readonly bonus: Schema.Finite;
  }>;
  readonly weightPounds: Schema.Finite;
  readonly costGp: Schema.Finite;
  readonly donDoff: Schema.Struct<{
    readonly action: Schema.Literal<"utilize">;
  }>;
  readonly variants: Schema.NonEmptyArray<MagicEquipmentVariantCodec>;
};
type ShieldTemplateRecordCodec = Schema.Struct<
  typeof shieldTemplateRecordFields
>;
export type ShieldTemplateRecord =
  Schema.Schema.Type<ShieldTemplateRecordCodec>;
export declare const ShieldTemplateRecordSchema: ShieldTemplateRecordCodec;
declare const weaponTemplateRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"weapon_template">;
  readonly template: Schema.Literals<
    readonly ["any_weapon_magic", "ammunition_magic"]
  >;
  readonly ammunitionQuantity: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"typically_found_or_sold">;
      readonly counts: Schema.NonEmptyArray<Schema.Finite>;
      readonly valueEquivalence: Schema.Struct<{
        readonly count: Schema.Finite;
        readonly item: Schema.Literal<"potion_of_same_rarity">;
      }>;
    }>
  >;
  readonly weaponApplicability: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_weapon">;
        readonly categories: Schema.NonEmptyArray<
          Schema.Literals<readonly ["simple", "martial"]>
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"any_melee_weapon">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"ammunition">;
      }>,
    ]
  >;
  readonly variants: Schema.NonEmptyArray<MagicEquipmentVariantCodec>;
};
type WeaponTemplateRecordCodec = Schema.Struct<
  typeof weaponTemplateRecordFields
>;
export type WeaponTemplateRecord =
  Schema.Schema.Type<WeaponTemplateRecordCodec>;
export declare const WeaponTemplateRecordSchema: WeaponTemplateRecordCodec;
declare const weaponRecordFields: {
  readonly id: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly name: Schema.Codec<string, string, never, never>;
  readonly provenance: Schema.Struct<{
    readonly kind: Schema.Literals<
      readonly ["srd-5.2.1", "xphb", "synthetic-test"]
    >;
    readonly section: Schema.Codec<string, string, never, never>;
  }>;
  readonly kind: Schema.Literal<"weapon">;
  readonly attachedWeaponAttackOverrideEligibility: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"clubOrQuarterstaff">;
    }>
  >;
  readonly category: Schema.Literals<readonly ["simple", "martial"]>;
  readonly usage: Schema.Literals<readonly ["melee", "ranged"]>;
  readonly damage: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"dice">;
        readonly dice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"flat">;
        readonly amount: Schema.Finite;
        readonly damageType: Schema.Literals<
          readonly [
            "bludgeoning",
            "piercing",
            "slashing",
            "acid",
            "cold",
            "fire",
            "force",
            "lightning",
            "necrotic",
            "poison",
            "psychic",
            "radiant",
            "thunder",
          ]
        >;
      }>,
    ]
  >;
  readonly properties: Schema.optionalKey<
    Schema.$Array<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"ammunition">;
            readonly range: Schema.Struct<{
              readonly normal: Schema.Finite;
              readonly long: Schema.Finite;
            }>;
            readonly ammunition: Schema.Literals<
              readonly ["arrow", "bolt", "bullet", "needle", "sling_bullet"]
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"finesse">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"heavy">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"light">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"loading">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"reach">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"thrown">;
            readonly range: Schema.Struct<{
              readonly normal: Schema.Finite;
              readonly long: Schema.Finite;
            }>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"two_handed">;
            readonly unless: Schema.optionalKey<Schema.Literal<"mounted">>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"versatile">;
            readonly damage: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"dice">;
                  readonly dice: Schema.Finite;
                  readonly dieSize: Schema.Finite;
                  readonly damageType: Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"flat">;
                  readonly amount: Schema.Finite;
                  readonly damageType: Schema.Literals<
                    readonly [
                      "bludgeoning",
                      "piercing",
                      "slashing",
                      "acid",
                      "cold",
                      "fire",
                      "force",
                      "lightning",
                      "necrotic",
                      "poison",
                      "psychic",
                      "radiant",
                      "thunder",
                    ]
                  >;
                }>,
              ]
            >;
          }>,
        ]
      >
    >
  >;
  readonly masteryUnitId: Schema.Codec<
    string & import("effect/Brand").Brand<"UnitId">,
    string,
    never,
    never
  >;
  readonly weightPounds: Schema.optionalKey<Schema.Finite>;
  readonly costGp: Schema.Finite;
};
type WeaponRecordCodec = Schema.Struct<typeof weaponRecordFields>;
export declare const WeaponRecordSchema: WeaponRecordCodec;
export declare const UNIT_RECORD_MEMBER_SCHEMAS: readonly [
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: typeof ProvenanceSchema;
    readonly kind: Schema.Literal<"spell">;
    readonly mechanics: typeof import("./schema-spell.ts").SpellMechanicsSchema;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literals<
      readonly ["bard", "cleric", "druid", "paladin", "ranger", "sorcerer"]
    >;
    readonly spellcasting: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"list_prepared_spellcasting_creation">;
          readonly featureLevel: Schema.Literal<1>;
          readonly spellcastingAbility: Schema.Literals<
            readonly ["cha", "wis"]
          >;
          readonly cantripAccess: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spellIds: Schema.NonEmptyArray<
                Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >
              >;
              readonly changeOn: Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly count: Schema.Number;
              }>;
            }>
          >;
          readonly preparedAccess: Schema.Struct<{
            readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spells: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly spellLevel: Schema.Number;
              }>
            >;
            readonly changeOn: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly replacementCount: Schema.Literal<1>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"long_rest">;
                  readonly replacementCount: Schema.Literals<
                    readonly [1, "any"]
                  >;
                }>,
              ]
            >;
          }>;
          readonly spellSlotProjection: Schema.Struct<{
            readonly kind: Schema.Literal<"leveled_spell_slots">;
            readonly slots: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
            readonly resetCadence: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>;
          readonly spellcastingFocus: Schema.Literals<
            readonly [
              "arcane_focus",
              "druidic_focus",
              "holy_symbol",
              "musical_instrument",
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"list_prepared_spellcasting_progression_creation">;
          readonly featureLevel: Schema.Literal<1>;
          readonly spellcastingAbility: Schema.Literals<
            readonly ["cha", "wis"]
          >;
          readonly cantripAccess: Schema.optionalKey<
            Schema.Struct<{
              readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
              readonly choose: Schema.Number;
              readonly spellIds: Schema.NonEmptyArray<
                Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >
              >;
              readonly changeOn: Schema.Struct<{
                readonly kind: Schema.Literal<"class_level">;
                readonly count: Schema.Number;
              }>;
            }>
          >;
          readonly preparedAccess: Schema.Struct<{
            readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
            readonly choose: Schema.Number;
            readonly spells: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellId: Schema.Codec<
                  string & import("effect/Brand").Brand<"UnitId">,
                  string,
                  never,
                  never
                >;
                readonly spellLevel: Schema.Number;
              }>
            >;
            readonly changeOn: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"class_level">;
                  readonly replacementCount: Schema.Literal<1>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"long_rest">;
                  readonly replacementCount: Schema.Literals<
                    readonly [1, "any"]
                  >;
                }>,
              ]
            >;
          }>;
          readonly spellSlotProjection: Schema.Struct<{
            readonly kind: Schema.Literal<"leveled_spell_slots">;
            readonly slots: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
            readonly resetCadence: Schema.Struct<{
              readonly kind: Schema.Literal<"long_rest">;
            }>;
          }>;
          readonly spellcastingProgression: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly atLevel: Schema.Number;
              readonly cantripCount: Schema.Number;
              readonly preparedSpellCount: Schema.Number;
              readonly spellSlots: Schema.NonEmptyArray<
                Schema.Struct<{
                  readonly spellLevel: Schema.Number;
                  readonly count: Schema.Number;
                }>
              >;
            }>
          >;
          readonly spellcastingFocus: Schema.Literals<
            readonly [
              "arcane_focus",
              "druidic_focus",
              "holy_symbol",
              "musical_instrument",
            ]
          >;
        }>,
      ]
    >;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literal<"warlock">;
    readonly spellcasting: Schema.Struct<{
      readonly kind: Schema.Literal<"pact_magic_spellcasting_creation">;
      readonly featureLevel: Schema.Literal<1>;
      readonly spellcastingAbility: Schema.Literal<"cha">;
      readonly cantripAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"known_cantrips_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spellIds: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly count: Schema.Number;
        }>;
      }>;
      readonly preparedAccess: Schema.Struct<{
        readonly kind: Schema.Literal<"prepared_from_class_spell_list">;
        readonly choose: Schema.Number;
        readonly spells: Schema.NonEmptyArray<
          Schema.Struct<{
            readonly spellId: Schema.Codec<
              string & import("effect/Brand").Brand<"UnitId">,
              string,
              never,
              never
            >;
            readonly spellLevel: Schema.Number;
          }>
        >;
        readonly changeOn: Schema.Struct<{
          readonly kind: Schema.Literal<"class_level">;
          readonly replacementCount: Schema.Literal<1>;
        }>;
      }>;
      readonly pactSlotProjection: Schema.Struct<{
        readonly kind: Schema.Literal<"pact_slots">;
        readonly count: Schema.Number;
        readonly spellLevel: Schema.Number;
        readonly resetCadence: Schema.Struct<{
          readonly kind: Schema.Literal<"short_or_long_rest">;
        }>;
      }>;
      readonly pactMagicProgression: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly atLevel: Schema.Number;
          readonly cantripTotal: Schema.Number;
          readonly preparedSpellTotal: Schema.Number;
          readonly pactSlotCount: Schema.Number;
          readonly pactSlotLevel: Schema.Number;
        }>
      >;
      readonly spellcastingFocus: Schema.Literal<"arcane_focus">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"class">;
    readonly primaryAbilities: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"all_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"any_of">;
          readonly abilities: Schema.NonEmptyArray<
            Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
          >;
        }>,
      ]
    >;
    readonly hitPointDie: Schema.Number;
    readonly savingThrowProficiencies: Schema.NonEmptyArray<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
    readonly skillProficiencyChoice: Schema.Struct<{
      readonly choose: Schema.Number;
      readonly options: Schema.NonEmptyArray<
        Schema.Literals<
          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
            import("@dnd/shared/game-facts").SurfaceSkill
          >
        >
      >;
    }>;
    readonly weaponProficiencies: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"weapon_category_with_properties">;
            readonly category: Schema.Literals<readonly ["simple", "martial"]>;
            readonly anyOfProperties: Schema.NonEmptyArray<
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
            >;
          }>,
        ]
      >
    >;
    readonly toolProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
      ]
    >;
    readonly armorTraining: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"trained">;
          readonly categories: Schema.NonEmptyArray<
            Schema.Literals<readonly ["light", "medium", "heavy", "shield"]>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
      ]
    >;
    readonly startingEquipment: Schema.NonEmptyArray<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"coin_grant">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly id: Schema.Codec<string, string, never, never>;
            readonly kind: Schema.Literal<"item_bundle">;
            readonly items: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref">;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"selected_tool_proficiency">;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"unit_ref_with_spellcasting_focus">;
                    readonly authoredItemId: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly unitId: Schema.Codec<
                      string & import("effect/Brand").Brand<"UnitId">,
                      string,
                      never,
                      never
                    >;
                    readonly spellcastingFocusKind: Schema.Literals<
                      readonly ["arcane"]
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"draft_owned_item">;
                    readonly itemName: Schema.Codec<
                      string,
                      string,
                      never,
                      never
                    >;
                    readonly quantity: Schema.optionalKey<Schema.Number>;
                  }>,
                ]
              >
            >;
            readonly coinsGp: Schema.optionalKey<Schema.Number>;
          }>,
        ]
      >
    >;
    readonly featureGrants: Schema.$Array<
      Schema.Struct<{
        readonly unitId: Schema.Codec<
          string & import("effect/Brand").Brand<"UnitId">,
          string,
          never,
          never
        >;
        readonly level: Schema.Number;
      }>
    >;
    readonly multiclassProficiencies: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"none">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly proficiencies: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly count: Schema.Number;
          readonly options: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly kind: Schema.Literal<"choice">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choice: Schema.Struct<{
            readonly count: Schema.Number;
            readonly options: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"skill">;
                    readonly skill: Schema.Literals<
                      import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                        import("@dnd/shared/game-facts").SurfaceSkill
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"weapon_category">;
                    readonly category: Schema.Literals<
                      readonly ["simple", "martial"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"armor_category">;
                    readonly category: Schema.Literals<
                      readonly ["light", "medium", "heavy", "shield"]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool">;
                    readonly toolId: Schema.Codec<string, string, never, never>;
                  }>,
                  Schema.Struct<{
                    readonly kind: Schema.Literal<"tool_category">;
                    readonly category: Schema.Literals<
                      readonly [
                        "artisan_tool",
                        "gaming_set",
                        "musical_instrument",
                      ]
                    >;
                  }>,
                ]
              >
            >;
            readonly choiceKey: Schema.Codec<string, string, never, never>;
          }>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"mixed_choices">;
          readonly fixed: Schema.NonEmptyArray<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"skill">;
                  readonly skill: Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"weapon_category">;
                  readonly category: Schema.Literals<
                    readonly ["simple", "martial"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"armor_category">;
                  readonly category: Schema.Literals<
                    readonly ["light", "medium", "heavy", "shield"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool">;
                  readonly toolId: Schema.Codec<string, string, never, never>;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"tool_category">;
                  readonly category: Schema.Literals<
                    readonly [
                      "artisan_tool",
                      "gaming_set",
                      "musical_instrument",
                    ]
                  >;
                }>,
              ]
            >
          >;
          readonly choices: Schema.NonEmptyArray<
            Schema.Struct<{
              readonly count: Schema.Number;
              readonly options: Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"skill">;
                      readonly skill: Schema.Literals<
                        import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                          import("@dnd/shared/game-facts").SurfaceSkill
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"weapon_category">;
                      readonly category: Schema.Literals<
                        readonly ["simple", "martial"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"armor_category">;
                      readonly category: Schema.Literals<
                        readonly ["light", "medium", "heavy", "shield"]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool">;
                      readonly toolId: Schema.Codec<
                        string,
                        string,
                        never,
                        never
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"tool_category">;
                      readonly category: Schema.Literals<
                        readonly [
                          "artisan_tool",
                          "gaming_set",
                          "musical_instrument",
                        ]
                      >;
                    }>,
                  ]
                >
              >;
              readonly choiceKey: Schema.Codec<string, string, never, never>;
            }>
          >;
        }>,
      ]
    >;
    readonly subclassChoices: Schema.$Array<
      Schema.Struct<{
        readonly level: Schema.Number;
        readonly options: Schema.NonEmptyArray<
          Schema.Codec<
            string & import("effect/Brand").Brand<"UnitId">,
            string,
            never,
            never
          >
        >;
      }>
    >;
    readonly className: Schema.Literals<
      readonly [
        "bard",
        "cleric",
        "druid",
        "paladin",
        "ranger",
        "sorcerer",
        "barbarian",
        "fighter",
        "monk",
        "rogue",
      ]
    >;
    readonly spellcasting: Schema.optionalKey<Schema.Never>;
  }>,
  WizardClassRecordCodec,
  SubclassRecordCodec,
  BardClassFeatureRecordCodec,
  WizardClassFeatureRecordCodec,
  BarbarianClassFeatureRecordCodec,
  FighterClassFeatureRecordCodec,
  ClericClassFeatureRecordCodec,
  DruidClassFeatureRecordCodec,
  MonkClassFeatureRecordCodec,
  PaladinClassFeatureRecordCodec,
  RangerClassFeatureRecordCodec,
  RogueClassFeatureRecordCodec,
  SorcererClassFeatureRecordCodec,
  WarlockClassFeatureRecordCodec,
  BackgroundRecordCodec,
  MasteryRecordCodec,
  FeatRecordCodec,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"dragonborn">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly breathWeapon: Schema.Literal<"species_dragonborn_breath_weapon">;
      readonly damageResistance: Schema.Literal<"species_dragonborn_damage_resistance">;
      readonly darkvision: Schema.Literal<"species_dragonborn_darkvision">;
      readonly draconicFlight: Schema.Literal<"species_dragonborn_draconic_flight">;
    }>;
    readonly draconicAncestry: Schema.Struct<{
      readonly damageType: Schema.Struct<{
        readonly kind: Schema.Literal<"choice_table">;
        readonly holeId: Schema.Codec<
          "species_dragonborn_draconic_ancestry_damage_type",
          "species_dragonborn_draconic_ancestry_damage_type",
          never,
          never
        >;
        readonly label: Schema.Codec<
          "draconic ancestry",
          "draconic ancestry",
          never,
          never
        >;
        readonly options: Schema.Tuple<
          readonly [
            Schema.Struct<{
              readonly id: Schema.Codec<"black", "black", never, never>;
              readonly displayName: Schema.Codec<
                "Black",
                "Black",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"acid">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"blue", "blue", never, never>;
              readonly displayName: Schema.Codec<"Blue", "Blue", never, never>;
              readonly damageType: Schema.Literal<"lightning">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"brass", "brass", never, never>;
              readonly displayName: Schema.Codec<
                "Brass",
                "Brass",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"bronze", "bronze", never, never>;
              readonly displayName: Schema.Codec<
                "Bronze",
                "Bronze",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"lightning">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"copper", "copper", never, never>;
              readonly displayName: Schema.Codec<
                "Copper",
                "Copper",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"acid">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"gold", "gold", never, never>;
              readonly displayName: Schema.Codec<"Gold", "Gold", never, never>;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"green", "green", never, never>;
              readonly displayName: Schema.Codec<
                "Green",
                "Green",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"poison">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"red", "red", never, never>;
              readonly displayName: Schema.Codec<"Red", "Red", never, never>;
              readonly damageType: Schema.Literal<"fire">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"silver", "silver", never, never>;
              readonly displayName: Schema.Codec<
                "Silver",
                "Silver",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"cold">;
            }>,
            Schema.Struct<{
              readonly id: Schema.Codec<"white", "white", never, never>;
              readonly displayName: Schema.Codec<
                "White",
                "White",
                never,
                never
              >;
              readonly damageType: Schema.Literal<"cold">;
            }>,
          ]
        >;
      }>;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"dwarf">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"dwarf_darkvision">;
      readonly dwarvenResilience: Schema.Literal<"dwarf_dwarven_resilience">;
      readonly dwarvenToughness: Schema.Literal<"dwarf_dwarven_toughness">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"elf">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"elf_darkvision">;
      readonly feyAncestry: Schema.Literal<"species_elf_fey_ancestry">;
      readonly keenSenses: Schema.Literal<"species_elf_keen_senses">;
      readonly elvenLineage: Schema.Literal<"species_elf_elven_lineage">;
      readonly trance: Schema.Literal<"species_elf_trance">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"gnome">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"small">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"species_gnome_darkvision">;
      readonly gnomishCunning: Schema.Literal<"species_gnome_gnomish_cunning">;
      readonly gnomishLineage: Schema.Literal<"species_gnome_gnomish_lineage">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"halfling">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"small">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly brave: Schema.Literal<"species_halfling_brave">;
      readonly halflingNimbleness: Schema.Literal<"species_halfling_nimbleness">;
      readonly luck: Schema.Literal<"species_halfling_luck">;
      readonly naturallyStealthy: Schema.Literal<"species_halfling_naturally_stealthy">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"human">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
      >;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly resourceful: Schema.Literal<"species_human_resourceful">;
      readonly skillful: Schema.Literal<"species_human_skillful">;
      readonly versatile: Schema.Literal<"species_human_versatile">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"goliath">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<35>;
    }>;
    readonly traits: Schema.Struct<{
      readonly largeForm: Schema.Literal<"species_goliath_large_form">;
      readonly powerfulBuild: Schema.Literal<"species_goliath_powerful_build">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"orc">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"fixed">;
      readonly size: Schema.Literal<"medium">;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly adrenalineRush: Schema.Literal<"orc_adrenaline_rush">;
      readonly darkvision: Schema.Literal<"orc_darkvision">;
      readonly relentlessEndurance: Schema.Literal<"orc_relentless_endurance">;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"species">;
    readonly creatureType: Schema.Literal<"humanoid">;
    readonly species: Schema.Literal<"tiefling">;
    readonly size: Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly options: Schema.Tuple<
        readonly [Schema.Literal<"medium">, Schema.Literal<"small">]
      >;
    }>;
    readonly speed: Schema.Struct<{
      readonly walkFeet: Schema.Literal<30>;
    }>;
    readonly traits: Schema.Struct<{
      readonly darkvision: Schema.Literal<"species_tiefling_darkvision">;
      readonly fiendishLegacy: Schema.Literal<"species_tiefling_fiendish_legacy">;
      readonly otherworldlyPresence: Schema.Literal<"species_tiefling_otherworldly_presence">;
    }>;
  }>,
  SpeciesTraitRecordCodec,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly rarity: Schema.Literals<
      readonly [
        "common",
        "uncommon",
        "rare",
        "very_rare",
        "legendary",
        "artifact",
      ]
    >;
    readonly mechanics: MagicItemMechanicsCodec;
    readonly destruction: ItemDestructionPolicyCodec;
    readonly requiresAttunement: Schema.Literal<false>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly rarity: Schema.Literals<
      readonly [
        "common",
        "uncommon",
        "rare",
        "very_rare",
        "legendary",
        "artifact",
      ]
    >;
    readonly mechanics: MagicItemMechanicsCodec;
    readonly destruction: ItemDestructionPolicyCodec;
    readonly requiresAttunement: Schema.Literal<true>;
    readonly attunementRestriction: Schema.optionalKey<MagicItemAttunementRestrictionCodec>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"magic_item">;
    readonly defaultAttunement: MagicItemAttunementCodec;
    readonly variants: Schema.NonEmptyArray<MagicItemVariantCodec>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"light">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"light_dex">;
      readonly base: Schema.Finite;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"medium">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"medium_dex_max_2">;
      readonly base: Schema.Finite;
    }>;
  }>,
  Schema.Struct<{
    readonly id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    readonly name: Schema.Codec<string, string, never, never>;
    readonly provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    readonly kind: Schema.Literal<"armor">;
    readonly strengthRequirement: Schema.optionalKey<Schema.Finite>;
    readonly stealthDisadvantage: Schema.optionalKey<Schema.Literal<true>>;
    readonly weightPounds: Schema.Finite;
    readonly costGp: Schema.Finite;
    readonly donDoff: Schema.Struct<{
      readonly donMinutes: Schema.Finite;
      readonly doffMinutes: Schema.Finite;
    }>;
    readonly category: Schema.Literal<"heavy">;
    readonly acFormula: Schema.Struct<{
      readonly kind: Schema.Literal<"heavy_fixed">;
      readonly ac: Schema.Finite;
    }>;
  }>,
  ArmorTemplateRecordCodec,
  Schema.Struct<{
    id: Schema.Codec<
      string & import("effect/Brand").Brand<"UnitId">,
      string,
      never,
      never
    >;
    name: Schema.Codec<string, string, never, never>;
    provenance: Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["srd-5.2.1", "xphb", "synthetic-test"]
      >;
      readonly section: Schema.Codec<string, string, never, never>;
    }>;
    kind: Schema.Literal<"shield">;
    armorClassProjection: Schema.Struct<{
      readonly kind: Schema.Literal<"trained_shield_bonus">;
      readonly handUse: Schema.Literal<"shield">;
      readonly trainingRequired: Schema.Literal<"shield">;
      readonly bonus: Schema.Finite;
    }>;
    weightPounds: Schema.Finite;
    costGp: Schema.Finite;
    donDoff: Schema.Struct<{
      readonly action: Schema.Literal<"utilize">;
    }>;
  }>,
  ShieldTemplateRecordCodec,
  WeaponTemplateRecordCodec,
  WeaponRecordCodec,
];
type UnitRecordCodec = Schema.Union<typeof UNIT_RECORD_MEMBER_SCHEMAS>;
export type UnitRecord = Schema.Schema.Type<UnitRecordCodec>;
export declare const UnitRecordSchema: UnitRecordCodec;
export {};
