import type { WeaponMasteryName } from "@dnd/surface/surface/types";
import { Schema } from "effect";
export declare const WeaponExecutionFactFields: {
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
  readonly properties: Schema.$Array<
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
  >;
  readonly costGp: Schema.Finite;
};
/**
 * `masteryProperty` is present only when mastery behavior has been admitted
 * into execution facts. Authored mastery identity never enters this shape.
 */
export declare const WeaponExecutionFactsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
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
      readonly properties: Schema.$Array<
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
      >;
      readonly costGp: Schema.Finite;
      readonly masteryProperty: Schema.Literals<
        readonly [
          "cleave",
          "graze",
          "nick",
          "push",
          "sap",
          "slow",
          "topple",
          "vex",
        ]
      >;
    }>,
    Schema.Struct<{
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
      readonly properties: Schema.$Array<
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
      >;
      readonly costGp: Schema.Finite;
    }>,
  ]
>;
export declare const CharacterWeaponAttackExecutionWeaponSchema: Schema.Union<
  readonly [
    Schema.Struct<{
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
      readonly properties: Schema.$Array<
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
      >;
      readonly costGp: Schema.Finite;
      readonly weaponUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly masteryProperty: Schema.Literals<
        readonly [
          "cleave",
          "graze",
          "nick",
          "push",
          "sap",
          "slow",
          "topple",
          "vex",
        ]
      >;
    }>,
    Schema.Struct<{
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
      readonly properties: Schema.$Array<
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
      >;
      readonly costGp: Schema.Finite;
      readonly weaponUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
    }>,
  ]
>;
export type CharacterWeaponAttackExecutionWeapon =
  typeof CharacterWeaponAttackExecutionWeaponSchema.Type;
export type CharacterWeaponAttackExecutionWeaponWithMasteryProperty = Extract<
  CharacterWeaponAttackExecutionWeapon,
  {
    readonly masteryProperty: WeaponMasteryName;
  }
>;
export type WeaponExecutionFacts = typeof WeaponExecutionFactsSchema.Type;
export type WeaponExecutionFactsWithMasteryProperty = Extract<
  WeaponExecutionFacts,
  {
    readonly masteryProperty: WeaponMasteryName;
  }
>;
export type WeaponExecutionFactsWithoutMasteryProperty = Exclude<
  WeaponExecutionFacts,
  {
    readonly masteryProperty: WeaponMasteryName;
  }
>;
