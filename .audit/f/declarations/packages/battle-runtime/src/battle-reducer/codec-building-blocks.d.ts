import {
  AbilityModifier,
  AttackBonus,
  DamageAmount,
  DamageDieSizeSchema,
  DifficultyClass,
  MovementDeltaFeet,
  MovementFeet,
  SpellSlotLevel,
} from "@dnd/shared/types";
import {
  AbilitySchema,
  DamageTypeSchema,
  DcSourceSchema,
  DiceExprSchema,
  SizeSchema,
} from "@dnd/surface/surface/schema";
import { Schema } from "effect";
export {
  AbilityModifier,
  AbilitySchema,
  AttackBonus,
  DamageAmount,
  DamageDieSizeSchema,
  DamageTypeSchema,
  DcSourceSchema,
  DiceExprSchema,
  DifficultyClass,
  MovementDeltaFeet,
  MovementFeet,
  SizeSchema,
  SpellSlotLevel,
};
export declare const BATTLE_SURFACE_SKILLS: import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
  import("@dnd/shared/game-facts").SurfaceSkill
>;
export declare const BATTLE_SURFACE_ABILITIES: readonly [
  "str",
  "dex",
  "con",
  "int",
  "wis",
  "cha",
];
/** A roll modifier effect's number or dice, and whether it adds or subtracts. */
export declare const BattleD20RollModifierDeltaSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixedNumber">;
      readonly amount: Schema.Finite;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
    }>,
    Schema.Struct<{
      readonly dice: Schema.Finite;
      readonly dieSize: Schema.Literals<readonly [1, 4]>;
      readonly sign: Schema.Literals<readonly ["+", "-"]>;
    }>,
  ]
>;
export declare const SpellDamageSchema: Schema.Struct<{
  readonly expr: Schema.Struct<{
    readonly dice: Schema.Finite;
    readonly dieSize: Schema.Finite;
    readonly flat: Schema.optionalKey<Schema.Finite>;
    readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
    readonly abilityModifier: Schema.optionalKey<
      Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
    >;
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
}>;
export declare const BattleConditionSchema: Schema.Literals<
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
>;
export declare const BattleAudibleBoomSchema: Schema.Struct<{
  readonly sound: Schema.Literal<"thunderous boom">;
  readonly audibleRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
}>;
export declare const DimIlluminationEmissionSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"dim">;
  readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
}>;
export declare const IlluminationEmissionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"dim">;
      readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"bright">;
      readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"brightAndDim">;
      readonly brightRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly dimAdditionalFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
  ]
>;
export declare const EmitterOpaqueCoverInteractionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"blocksEmission">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"doesNotBlockEmission">;
    }>,
  ]
>;
export declare const DimIlluminationEmissionFactsSchema: Schema.Struct<{
  readonly emission: Schema.Struct<{
    readonly kind: Schema.Literal<"dim">;
    readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
  }>;
  readonly opaqueCoverInteraction: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"blocksEmission">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"doesNotBlockEmission">;
      }>,
    ]
  >;
}>;
export declare const BrightAndDimIlluminationEmissionFactsSchema: Schema.Struct<{
  readonly emission: Schema.Struct<{
    readonly kind: Schema.Literal<"brightAndDim">;
    readonly brightRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
    readonly dimAdditionalFeet: Schema.brand<Schema.Number, "MovementFeet">;
  }>;
  readonly opaqueCoverInteraction: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"blocksEmission">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"doesNotBlockEmission">;
      }>,
    ]
  >;
}>;
export declare const BrightIlluminationEmissionFactsSchema: Schema.Struct<{
  readonly emission: Schema.Struct<{
    readonly kind: Schema.Literal<"bright">;
    readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
  }>;
  readonly opaqueCoverInteraction: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"blocksEmission">;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"doesNotBlockEmission">;
      }>,
    ]
  >;
}>;
export declare const BrightRadiusIlluminationEmissionFactsSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly emission: Schema.Struct<{
        readonly kind: Schema.Literal<"bright">;
        readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
      readonly opaqueCoverInteraction: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"blocksEmission">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"doesNotBlockEmission">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly emission: Schema.Struct<{
        readonly kind: Schema.Literal<"brightAndDim">;
        readonly brightRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly dimAdditionalFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
      readonly opaqueCoverInteraction: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"blocksEmission">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"doesNotBlockEmission">;
          }>,
        ]
      >;
    }>,
  ]
>;
export declare const SpellPostSaveAreaEffectSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"areaObjectIgnition">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"areaObjectDamage">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfOriginCubePush">;
      readonly creaturePush: Schema.Struct<{
        readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly originDirection: Schema.Literal<"away_from_caster">;
      }>;
      readonly unsecuredObjectPush: Schema.Struct<{
        readonly distanceFeet: Schema.brand<Schema.Number, "MovementFeet">;
        readonly originDirection: Schema.Literal<"away_from_caster">;
        readonly objectLocation: Schema.Literal<"entirely_within_area">;
      }>;
      readonly audibleBoom: Schema.Struct<{
        readonly sound: Schema.Literal<"thunderous boom">;
        readonly audibleRadiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
    }>,
  ]
>;
export declare const SpellSavingThrowRollModeRuleSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"hostileTarget">;
      readonly mode: Schema.Literal<"advantage">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"creatureType">;
      readonly creatureType: Schema.Literals<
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
      >;
      readonly mode: Schema.Literal<"disadvantage">;
    }>,
  ]
>;
export declare const SpellFailedSavePostDamageRiderSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"nextAttackRollByTarget">;
      readonly mode: Schema.Literal<"disadvantage">;
      readonly expiresAt: Schema.Literal<"endOfTargetNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"forcedReactionMovement">;
      readonly direction: Schema.Literal<"awayFromCaster">;
      readonly route: Schema.Literal<"safest">;
      readonly distance: Schema.Literal<"asFarAsPossible">;
      readonly cost: Schema.Literal<"targetReactionIfAvailable">;
    }>,
  ]
>;
export declare const SpellPostDamageRiderSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"speedDelta">;
      readonly deltaFeet: Schema.brand<Schema.Number, "MovementDeltaFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"condition">;
      readonly condition: Schema.Literals<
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
      >;
      readonly expiresAt: Schema.Literal<"endOfCasterNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"opportunityAttackDenied">;
      readonly expiresAt: Schema.Literal<"startOfTargetNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"nextAttackRollAgainstTarget">;
      readonly mode: Schema.Literal<"advantage">;
      readonly expiresAt: Schema.Literal<"endOfCasterNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"hitPointRegainPrevented">;
      readonly expiresAt: Schema.Literal<"endOfCasterNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"invisibleBenefitDenied">;
      readonly expiresAt: Schema.Literal<"endOfCasterNextTurn">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"lightEmission">;
      readonly emission: Schema.Struct<{
        readonly kind: Schema.Literal<"dim">;
        readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      }>;
      readonly expiresAt: Schema.Literal<"endOfCasterNextTurn">;
    }>,
  ]
>;
export declare const CharacterWeaponAttackActionOptionSchema: Schema.Struct<{
  readonly weaponDelivery: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"thrown">;
      readonly range: Schema.Struct<{
        readonly normal: Schema.Finite;
        readonly long: Schema.Finite;
      }>;
    }>
  >;
  readonly meleeGripDamage: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"versatile">;
      readonly damage: Schema.Struct<{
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
      }>;
    }>
  >;
  readonly kind: Schema.Literal<"weapon">;
  readonly weapon: Schema.Union<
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
  readonly weaponObjectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
  readonly ability: Schema.Literals<
    readonly ["str", "dex", "con", "int", "wis", "cha"]
  >;
  readonly abilityModifier: Schema.brand<Schema.Number, "AbilityModifier">;
  readonly attackBonus: Schema.optionalKey<
    Schema.brand<Schema.Number, "AttackBonus">
  >;
  readonly damageAbilityModifier: Schema.optionalKey<
    Schema.brand<Schema.Number, "AbilityModifier">
  >;
  readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
    Schema.Struct<{
      readonly procedureRefs: Schema.NonEmptyArray<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
      >;
      readonly appliedDamageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly declinedDamageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly unitIds: Schema.optionalKey<Schema.Never>;
    }>
  >;
  readonly damageBonus: Schema.optionalKey<Schema.Finite>;
  readonly damageTypeChoices: Schema.optionalKey<
    Schema.TupleWithRest<
      Schema.Tuple<
        readonly [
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
          >,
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
          >,
        ]
      >,
      readonly [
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
        >,
      ]
    >
  >;
  readonly alternateAbilityChoices: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly abilityModifier: Schema.brand<
          Schema.Number,
          "AbilityModifier"
        >;
        readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
        readonly damageAbilityModifier: Schema.brand<
          Schema.Number,
          "AbilityModifier"
        >;
        readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
          Schema.Struct<{
            readonly procedureRefs: Schema.NonEmptyArray<
              Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
            >;
            readonly appliedDamageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly declinedDamageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly unitIds: Schema.optionalKey<Schema.Never>;
          }>
        >;
      }>
    >
  >;
}>;
export declare const BoundCharacterWeaponAttackActionOptionSchema: Schema.Struct<{
  readonly weaponDelivery: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"thrown">;
      readonly range: Schema.Struct<{
        readonly normal: Schema.Finite;
        readonly long: Schema.Finite;
      }>;
    }>
  >;
  readonly meleeGripDamage: Schema.optionalKey<
    Schema.Struct<{
      readonly kind: Schema.Literal<"versatile">;
      readonly damage: Schema.Struct<{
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
      }>;
    }>
  >;
  readonly kind: Schema.Literal<"weapon">;
  readonly weapon: Schema.Union<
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
  readonly weaponObjectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
  readonly ability: Schema.Literals<
    readonly ["str", "dex", "con", "int", "wis", "cha"]
  >;
  readonly abilityModifier: Schema.brand<Schema.Number, "AbilityModifier">;
  readonly attackBonus: Schema.optionalKey<
    Schema.brand<Schema.Number, "AttackBonus">
  >;
  readonly damageAbilityModifier: Schema.optionalKey<
    Schema.brand<Schema.Number, "AbilityModifier">
  >;
  readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
    Schema.Struct<{
      readonly procedureRefs: Schema.NonEmptyArray<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
      >;
      readonly appliedDamageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly declinedDamageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly unitIds: Schema.optionalKey<Schema.Never>;
    }>
  >;
  readonly damageBonus: Schema.optionalKey<Schema.Finite>;
  readonly damageTypeChoices: Schema.optionalKey<
    Schema.TupleWithRest<
      Schema.Tuple<
        readonly [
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
          >,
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
          >,
        ]
      >,
      readonly [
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
        >,
      ]
    >
  >;
  readonly alternateAbilityChoices: Schema.optionalKey<
    Schema.NonEmptyArray<
      Schema.Struct<{
        readonly ability: Schema.Literals<
          readonly ["str", "dex", "con", "int", "wis", "cha"]
        >;
        readonly abilityModifier: Schema.brand<
          Schema.Number,
          "AbilityModifier"
        >;
        readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
        readonly damageAbilityModifier: Schema.brand<
          Schema.Number,
          "AbilityModifier"
        >;
        readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
          Schema.Struct<{
            readonly procedureRefs: Schema.NonEmptyArray<
              Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
            >;
            readonly appliedDamageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly declinedDamageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly unitIds: Schema.optionalKey<Schema.Never>;
          }>
        >;
      }>
    >
  >;
  readonly procedureRef: Schema.brand<
    Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
    "BattleAttackProcedureExecutionRef"
  >;
}>;
export declare const SupportedAttackActionOptionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly weaponDelivery: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"thrown">;
          readonly range: Schema.Struct<{
            readonly normal: Schema.Finite;
            readonly long: Schema.Finite;
          }>;
        }>
      >;
      readonly meleeGripDamage: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"versatile">;
          readonly damage: Schema.Struct<{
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
          }>;
        }>
      >;
      readonly kind: Schema.Literal<"weapon">;
      readonly weapon: Schema.Union<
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
                      readonly [
                        "arrow",
                        "bolt",
                        "bullet",
                        "needle",
                        "sling_bullet",
                      ]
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
                    readonly unless: Schema.optionalKey<
                      Schema.Literal<"mounted">
                    >;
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
                      readonly [
                        "arrow",
                        "bolt",
                        "bullet",
                        "needle",
                        "sling_bullet",
                      ]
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
                    readonly unless: Schema.optionalKey<
                      Schema.Literal<"mounted">
                    >;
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
      readonly weaponObjectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly abilityModifier: Schema.brand<Schema.Number, "AbilityModifier">;
      readonly attackBonus: Schema.optionalKey<
        Schema.brand<Schema.Number, "AttackBonus">
      >;
      readonly damageAbilityModifier: Schema.optionalKey<
        Schema.brand<Schema.Number, "AbilityModifier">
      >;
      readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
        Schema.Struct<{
          readonly procedureRefs: Schema.NonEmptyArray<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
          >;
          readonly appliedDamageAbilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
          readonly declinedDamageAbilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
          readonly unitIds: Schema.optionalKey<Schema.Never>;
        }>
      >;
      readonly damageBonus: Schema.optionalKey<Schema.Finite>;
      readonly damageTypeChoices: Schema.optionalKey<
        Schema.TupleWithRest<
          Schema.Tuple<
            readonly [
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
              >,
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
              >,
            ]
          >,
          readonly [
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
            >,
          ]
        >
      >;
      readonly alternateAbilityChoices: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly abilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
            readonly damageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
              Schema.Struct<{
                readonly procedureRefs: Schema.NonEmptyArray<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
                >;
                readonly appliedDamageAbilityModifier: Schema.brand<
                  Schema.Number,
                  "AbilityModifier"
                >;
                readonly declinedDamageAbilityModifier: Schema.brand<
                  Schema.Number,
                  "AbilityModifier"
                >;
                readonly unitIds: Schema.optionalKey<Schema.Never>;
              }>
            >;
          }>
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"unarmedStrike">;
      readonly effect: Schema.Struct<{
        readonly kind: Schema.Literal<"damage">;
        readonly damage: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"base">;
              readonly damageType: Schema.Literal<"bludgeoning">;
              readonly flat: Schema.Literal<1>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"mechanicalReplacement">;
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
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
              readonly kind: Schema.Literal<"procedureReplacement">;
              readonly sourceProcedureRef: Schema.brand<
                Schema.Trimmed,
                "BattleProcedureExecutionRef"
              >;
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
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
      }>;
      readonly attackAbility: Schema.Union<
        readonly [
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
          Schema.Literal<"spellcasting">,
        ]
      >;
      readonly attackAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
      readonly damageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly damageBonus: Schema.optionalKey<Schema.Finite>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"statBlockAttack">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly attack: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly attackAbility: Schema.Union<
              readonly [
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >,
                Schema.Literal<"spellcasting">,
              ]
            >;
            readonly attackBonus: Schema.Struct<{
              readonly kind: Schema.Literal<"literal">;
              readonly value: Schema.Finite;
            }>;
            readonly multiattackCount: Schema.optionalKey<Schema.Never>;
            readonly onHit: Schema.Struct<{
              readonly damage: Schema.brand<
                Schema.Struct<{
                  readonly baseComponents: Schema.NonEmptyArray<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                  readonly advantageBonus: Schema.optionalKey<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                }>,
                "SelectedStatBlockAttackDamage"
              >;
              readonly conditionRider: Schema.optionalKey<
                Schema.Struct<{
                  readonly condition: Schema.Literal<"prone">;
                  readonly targetSizePredicate: Schema.Struct<{
                    readonly kind: Schema.Literal<"targetCreatureSizeAtMost">;
                    readonly maxCreatureSize: Schema.Literals<
                      readonly [
                        "tiny",
                        "small",
                        "medium",
                        "large",
                        "huge",
                        "gargantuan",
                      ]
                    >;
                  }>;
                }>
              >;
            }>;
            readonly attackType: Schema.Literal<"melee">;
            readonly reachFeet: Schema.Finite;
            readonly rangeFeet: Schema.optionalKey<Schema.Never>;
            readonly ammunition: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly attackAbility: Schema.Union<
              readonly [
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >,
                Schema.Literal<"spellcasting">,
              ]
            >;
            readonly attackBonus: Schema.Struct<{
              readonly kind: Schema.Literal<"literal">;
              readonly value: Schema.Finite;
            }>;
            readonly multiattackCount: Schema.optionalKey<Schema.Never>;
            readonly onHit: Schema.Struct<{
              readonly damage: Schema.brand<
                Schema.Struct<{
                  readonly baseComponents: Schema.NonEmptyArray<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                  readonly advantageBonus: Schema.optionalKey<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                }>,
                "SelectedStatBlockAttackDamage"
              >;
              readonly conditionRider: Schema.optionalKey<
                Schema.Struct<{
                  readonly condition: Schema.Literal<"prone">;
                  readonly targetSizePredicate: Schema.Struct<{
                    readonly kind: Schema.Literal<"targetCreatureSizeAtMost">;
                    readonly maxCreatureSize: Schema.Literals<
                      readonly [
                        "tiny",
                        "small",
                        "medium",
                        "large",
                        "huge",
                        "gargantuan",
                      ]
                    >;
                  }>;
                }>
              >;
            }>;
            readonly attackType: Schema.Literal<"ranged">;
            readonly reachFeet: Schema.optionalKey<Schema.Never>;
            readonly rangeFeet: Schema.Struct<{
              readonly normal: Schema.Finite;
              readonly long: Schema.Finite;
            }>;
            readonly ammunition: Schema.optionalKey<
              Schema.Literals<
                readonly ["arrow", "bolt", "bullet", "needle", "sling_bullet"]
              >
            >;
          }>,
        ]
      >;
      readonly traitAttackRollModes: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly predicate: Schema.Literals<
              readonly ["nonIncapacitatedAllyWithin5FeetOfTarget"]
            >;
          }>
        >
      >;
    }>,
  ]
>;
export declare const MechanicalSupportedAttackActionOptionSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly weaponDelivery: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"thrown">;
          readonly range: Schema.Struct<{
            readonly normal: Schema.Finite;
            readonly long: Schema.Finite;
          }>;
        }>
      >;
      readonly meleeGripDamage: Schema.optionalKey<
        Schema.Struct<{
          readonly kind: Schema.Literal<"versatile">;
          readonly damage: Schema.Struct<{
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
          }>;
        }>
      >;
      readonly kind: Schema.Literal<"weapon">;
      readonly weapon: Schema.Union<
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
                      readonly [
                        "arrow",
                        "bolt",
                        "bullet",
                        "needle",
                        "sling_bullet",
                      ]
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
                    readonly unless: Schema.optionalKey<
                      Schema.Literal<"mounted">
                    >;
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
                      readonly [
                        "arrow",
                        "bolt",
                        "bullet",
                        "needle",
                        "sling_bullet",
                      ]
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
                    readonly unless: Schema.optionalKey<
                      Schema.Literal<"mounted">
                    >;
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
      readonly weaponObjectId: Schema.brand<Schema.Trimmed, "BattleObjectId">;
      readonly ability: Schema.Literals<
        readonly ["str", "dex", "con", "int", "wis", "cha"]
      >;
      readonly abilityModifier: Schema.brand<Schema.Number, "AbilityModifier">;
      readonly attackBonus: Schema.optionalKey<
        Schema.brand<Schema.Number, "AttackBonus">
      >;
      readonly damageAbilityModifier: Schema.optionalKey<
        Schema.brand<Schema.Number, "AbilityModifier">
      >;
      readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
        Schema.Struct<{
          readonly procedureRefs: Schema.NonEmptyArray<
            Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
          >;
          readonly appliedDamageAbilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
          readonly declinedDamageAbilityModifier: Schema.brand<
            Schema.Number,
            "AbilityModifier"
          >;
        }>
      >;
      readonly damageBonus: Schema.optionalKey<Schema.Finite>;
      readonly damageTypeChoices: Schema.optionalKey<
        Schema.TupleWithRest<
          Schema.Tuple<
            readonly [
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
              >,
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
              >,
            ]
          >,
          readonly [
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
            >,
          ]
        >
      >;
      readonly alternateAbilityChoices: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly abilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
            readonly damageAbilityModifier: Schema.brand<
              Schema.Number,
              "AbilityModifier"
            >;
            readonly attackDamageAbilityModifierChoice: Schema.optionalKey<
              Schema.Struct<{
                readonly procedureRefs: Schema.NonEmptyArray<
                  Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">
                >;
                readonly appliedDamageAbilityModifier: Schema.brand<
                  Schema.Number,
                  "AbilityModifier"
                >;
                readonly declinedDamageAbilityModifier: Schema.brand<
                  Schema.Number,
                  "AbilityModifier"
                >;
              }>
            >;
          }>
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"unarmedStrike">;
      readonly effect: Schema.Struct<{
        readonly kind: Schema.Literal<"damage">;
        readonly damage: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"base">;
              readonly damageType: Schema.Literal<"bludgeoning">;
              readonly flat: Schema.Literal<1>;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"mechanicalReplacement">;
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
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
              readonly kind: Schema.Literal<"procedureReplacement">;
              readonly sourceProcedureRef: Schema.brand<
                Schema.Trimmed,
                "BattleProcedureExecutionRef"
              >;
              readonly dice: Schema.Literal<1>;
              readonly dieSize: Schema.Literals<readonly [4, 6, 8, 10, 12]>;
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
      }>;
      readonly attackAbility: Schema.Union<
        readonly [
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>,
          Schema.Literal<"spellcasting">,
        ]
      >;
      readonly attackAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly attackBonus: Schema.brand<Schema.Number, "AttackBonus">;
      readonly damageAbilityModifier: Schema.brand<
        Schema.Number,
        "AbilityModifier"
      >;
      readonly damageBonus: Schema.optionalKey<Schema.Finite>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"statBlockAttack">;
      readonly procedureRef: Schema.brand<
        Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
        "BattleStatBlockProcedureExecutionRef"
      >;
      readonly attack: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly attackAbility: Schema.Union<
              readonly [
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >,
                Schema.Literal<"spellcasting">,
              ]
            >;
            readonly attackBonus: Schema.Struct<{
              readonly kind: Schema.Literal<"literal">;
              readonly value: Schema.Finite;
            }>;
            readonly multiattackCount: Schema.optionalKey<Schema.Never>;
            readonly onHit: Schema.Struct<{
              readonly damage: Schema.brand<
                Schema.Struct<{
                  readonly baseComponents: Schema.NonEmptyArray<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                  readonly advantageBonus: Schema.optionalKey<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                }>,
                "SelectedStatBlockAttackDamage"
              >;
              readonly conditionRider: Schema.optionalKey<
                Schema.Struct<{
                  readonly condition: Schema.Literal<"prone">;
                  readonly targetSizePredicate: Schema.Struct<{
                    readonly kind: Schema.Literal<"targetCreatureSizeAtMost">;
                    readonly maxCreatureSize: Schema.Literals<
                      readonly [
                        "tiny",
                        "small",
                        "medium",
                        "large",
                        "huge",
                        "gargantuan",
                      ]
                    >;
                  }>;
                }>
              >;
            }>;
            readonly attackType: Schema.Literal<"melee">;
            readonly reachFeet: Schema.Finite;
            readonly rangeFeet: Schema.optionalKey<Schema.Never>;
            readonly ammunition: Schema.optionalKey<Schema.Never>;
          }>,
          Schema.Struct<{
            readonly attackAbility: Schema.Union<
              readonly [
                Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >,
                Schema.Literal<"spellcasting">,
              ]
            >;
            readonly attackBonus: Schema.Struct<{
              readonly kind: Schema.Literal<"literal">;
              readonly value: Schema.Finite;
            }>;
            readonly multiattackCount: Schema.optionalKey<Schema.Never>;
            readonly onHit: Schema.Struct<{
              readonly damage: Schema.brand<
                Schema.Struct<{
                  readonly baseComponents: Schema.NonEmptyArray<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                  readonly advantageBonus: Schema.optionalKey<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"fixed">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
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
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"rolled">;
                          readonly componentRef: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"baseDamageComponent">;
                                readonly ordinal: Schema.brand<
                                  Schema.Number,
                                  "StatBlockBaseDamageComponentOrdinal"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"advantageBonusDamageComponent">;
                              }>,
                            ]
                          >;
                          readonly expr: Schema.Struct<{
                            readonly dice: Schema.Finite;
                            readonly dieSize: Schema.Finite;
                            readonly flat: Schema.optionalKey<Schema.Finite>;
                            readonly spellcastingMod: Schema.optionalKey<
                              Schema.Literal<true>
                            >;
                            readonly abilityModifier: Schema.optionalKey<
                              Schema.Literals<
                                readonly [
                                  "str",
                                  "dex",
                                  "con",
                                  "int",
                                  "wis",
                                  "cha",
                                ]
                              >
                            >;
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
                }>,
                "SelectedStatBlockAttackDamage"
              >;
              readonly conditionRider: Schema.optionalKey<
                Schema.Struct<{
                  readonly condition: Schema.Literal<"prone">;
                  readonly targetSizePredicate: Schema.Struct<{
                    readonly kind: Schema.Literal<"targetCreatureSizeAtMost">;
                    readonly maxCreatureSize: Schema.Literals<
                      readonly [
                        "tiny",
                        "small",
                        "medium",
                        "large",
                        "huge",
                        "gargantuan",
                      ]
                    >;
                  }>;
                }>
              >;
            }>;
            readonly attackType: Schema.Literal<"ranged">;
            readonly reachFeet: Schema.optionalKey<Schema.Never>;
            readonly rangeFeet: Schema.Struct<{
              readonly normal: Schema.Finite;
              readonly long: Schema.Finite;
            }>;
            readonly ammunition: Schema.optionalKey<
              Schema.Literals<
                readonly ["arrow", "bolt", "bullet", "needle", "sling_bullet"]
              >
            >;
          }>,
        ]
      >;
      readonly traitAttackRollModes: Schema.optionalKey<
        Schema.NonEmptyArray<
          Schema.Struct<{
            readonly mode: Schema.Literal<"advantage">;
            readonly predicate: Schema.Literals<
              readonly ["nonIncapacitatedAllyWithin5FeetOfTarget"]
            >;
          }>
        >
      >;
    }>,
  ]
>;
export type MechanicalSupportedAttackActionOption =
  typeof MechanicalSupportedAttackActionOptionSchema.Type;
export declare const CharacterPreparedSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"prepared">;
}>;
export declare const LeveledSpellAccessSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"prepared">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"statBlockLeveled">;
      readonly invocationRef: Schema.Struct<{
        readonly procedureRef: Schema.brand<
          Schema.brand<Schema.Trimmed, "BattleProcedureExecutionRef">,
          "BattleStatBlockProcedureExecutionRef"
        >;
        readonly groupOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingGroupOrdinal"
        >;
        readonly invocationOrdinal: Schema.brand<
          Schema.Number,
          "StatBlockSpellcastingInvocationOrdinal"
        >;
      }>;
    }>,
  ]
>;
export {
  CantripSpellAccessSchema,
  ClassCantripSpellAccessSchema,
} from "../procedure-execution/spell-invocation-codecs.ts";
export declare const ArmorOfShadowsSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"armorOfShadows">;
}>;
export declare const SpellEffectSpellAccessSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"spellEffect">;
  readonly sourceCombatantId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
}>;
export declare const SpellSlotInvocationResourceSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"spellSlot">;
  readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
}>;
export {
  CantripSpellInvocationResourceSchema,
  NoSpellInvocationResourceSchema,
} from "../procedure-execution/spell-invocation-codecs.ts";
export declare const SpellAccessFreeCastInvocationResourceSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"spellAccessFreeCast">;
  readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
  readonly resourcePoolRef: Schema.brand<
    Schema.Trimmed,
    "BattleResourcePoolExecutionRef"
  >;
}>;
export declare const SpellAccessFreeCastExecutionResourceSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"spellAccessFreeCast">;
  readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
  readonly resourcePoolRef: Schema.brand<
    Schema.Trimmed,
    "BattleResourcePoolExecutionRef"
  >;
}>;
export declare const LeveledSpellInvocationResourceSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly tag: Schema.Literal<"statBlockAtWill">;
          readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
        }>,
        Schema.Struct<{
          readonly tag: Schema.Literal<"statBlockLimited">;
          readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
          readonly resourcePoolRef: Schema.brand<
            Schema.Trimmed,
            "BattleResourcePoolExecutionRef"
          >;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellSlot">;
      readonly slotLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"spellAccessFreeCast">;
      readonly castLevel: Schema.brand<Schema.Number, "SpellSlotLevel">;
      readonly resourcePoolRef: Schema.brand<
        Schema.Trimmed,
        "BattleResourcePoolExecutionRef"
      >;
    }>,
  ]
>;
export declare const SingleCreatureOrObjectSpellTargetingSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"singleCreatureOrObject">;
}>;
export declare const SpellAttackDamageTargetingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"singleCombatant">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"singleCreatureOrObject">;
    }>,
  ]
>;
export declare const SaveGatedConditionSpellTargetingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"targetList">;
      readonly minTargets: Schema.Literal<1>;
      readonly maxTargets: Schema.Finite;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginSphere">;
          readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
          readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginCube">;
          readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selfOriginCone">;
          readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
      ]
    >,
  ]
>;
export declare const SaveGatedDamageSpellTargetingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"singleCombatant">;
    }>,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginSphere">;
          readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginCubeExcludingCaster">;
          readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"pointOriginCube">;
          readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selfOriginCone">;
          readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
        }>,
      ]
    >,
    Schema.Struct<{
      readonly kind: Schema.Literal<"pointOriginCylinder">;
      readonly radiusFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly heightFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfOriginCube">;
      readonly sideFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfOriginLine">;
      readonly lengthFeet: Schema.brand<Schema.Number, "MovementFeet">;
      readonly widthFeet: Schema.brand<Schema.Number, "MovementFeet">;
    }>,
  ]
>;
export declare const CantripSpellAttackSequenceAttackCountSchema: Schema.Literals<
  readonly [1, ...(2 | 3 | 4)[]]
>;
export declare const PreparedSpellAttackSequenceAttackCountSchema: Schema.Literals<
  readonly [3, 4, 5, 6, 7, 8, 9, 10]
>;
export declare const CantripSpellAttackSequenceTargetingSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spellAttackSequenceCreatureOrObject">;
  readonly countSource: Schema.Literal<"characterLevel">;
  readonly attackCount: Schema.Literals<readonly [1, ...(2 | 3 | 4)[]]>;
}>;
export declare const PreparedSpellAttackSequenceTargetingSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"spellAttackSequenceCreatureOrObject">;
  readonly countSource: Schema.Literal<"spellSlotLevel">;
  readonly attackCount: Schema.Literals<readonly [3, 4, 5, 6, 7, 8, 9, 10]>;
}>;
export declare const SpellAttackDamagePayloadSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"fixedSpellAttackDamage">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly flat: Schema.optionalKey<Schema.Finite>;
        readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
        readonly abilityModifier: Schema.optionalKey<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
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
    Schema.Struct<{
      readonly kind: Schema.Literal<"spellAttackDamageTypeChoice">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly flat: Schema.optionalKey<Schema.Finite>;
        readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
        readonly abilityModifier: Schema.optionalKey<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
      }>;
      readonly damageTypeChoices: Schema.NonEmptyArray<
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
      readonly maxDieAdditionalDiceLimit: Schema.Number;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selectedSpellAttackDamage">;
      readonly expr: Schema.Struct<{
        readonly dice: Schema.Finite;
        readonly dieSize: Schema.Finite;
        readonly flat: Schema.optionalKey<Schema.Finite>;
        readonly spellcastingMod: Schema.optionalKey<Schema.Literal<true>>;
        readonly abilityModifier: Schema.optionalKey<
          Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
        >;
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
      readonly maxDieAdditionalDiceLimit: Schema.Number;
    }>,
  ]
>;
export declare const SpellAttackMissDamageSchema: Schema.Literals<
  readonly ["none", "halfInitialOnly"]
>;
export declare const SpellFailedSaveConditionExpirationSchema: Schema.Union<
  readonly [
    Schema.Literals<readonly ["endOfCasterNextTurn", "concentration"]>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"concentration">;
      readonly durationTicks: Schema.Finite;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"duration">;
      readonly durationTicks: Schema.Finite;
    }>,
  ]
>;
export declare const SpellConditionEscapeSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"abilityCheck">;
      readonly ability: Schema.Literal<"str">;
      readonly skill: Schema.Literal<"athletics">;
      readonly allowedActor: Schema.Literals<
        readonly ["target", "targetOrCreatureWithinReach"]
      >;
      readonly successEnds: Schema.Literals<readonly ["condition", "spell"]>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
    }>,
  ]
>;
export declare const SpellConditionRepeatSaveSchema: Schema.Struct<{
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
}>;
export declare const SpellConditionCountedRepeatSaveSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"counted">;
  readonly save: Schema.Struct<{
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
  }>;
  readonly successThreshold: Schema.Finite;
  readonly failureThreshold: Schema.Finite;
  readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
    Schema.Literals<readonly ["str", "dex", "con", "int", "wis", "cha"]>
  >;
}>;
export declare const SpellFailedSaveConditionEffectSchema: Schema.Union<
  readonly [
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly condition: Schema.Literals<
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
          >;
          readonly expiresAt: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["endOfCasterNextTurn", "concentration"]
              >,
              Schema.Struct<{
                readonly kind: Schema.Literal<"concentration">;
                readonly durationTicks: Schema.Finite;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"duration">;
                readonly durationTicks: Schema.Finite;
              }>,
            ]
          >;
          readonly escape: Schema.NullOr<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"abilityCheck">;
                  readonly ability: Schema.Literal<"str">;
                  readonly skill: Schema.Literal<"athletics">;
                  readonly allowedActor: Schema.Literals<
                    readonly ["target", "targetOrCreatureWithinReach"]
                  >;
                  readonly successEnds: Schema.Literals<
                    readonly ["condition", "spell"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                }>,
              ]
            >
          >;
          readonly turnStartDamage: Schema.NullOr<
            Schema.Struct<{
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
            }>
          >;
          readonly repeatSave: Schema.Null;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"fixed">;
          readonly condition: Schema.Literals<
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
          >;
          readonly expiresAt: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["endOfCasterNextTurn", "concentration"]
              >,
              Schema.Struct<{
                readonly kind: Schema.Literal<"concentration">;
                readonly durationTicks: Schema.Finite;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"duration">;
                readonly durationTicks: Schema.Finite;
              }>,
            ]
          >;
          readonly escape: Schema.Null;
          readonly turnStartDamage: Schema.Null;
          readonly repeatSave: Schema.Union<
            readonly [
              Schema.Struct<{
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
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"counted">;
                readonly save: Schema.Struct<{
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
                }>;
                readonly successThreshold: Schema.Finite;
                readonly failureThreshold: Schema.Finite;
                readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>,
            ]
          >;
        }>,
      ]
    >,
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"choice">;
          readonly choices: Schema.NonEmptyArray<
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
          readonly expiresAt: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["endOfCasterNextTurn", "concentration"]
              >,
              Schema.Struct<{
                readonly kind: Schema.Literal<"concentration">;
                readonly durationTicks: Schema.Finite;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"duration">;
                readonly durationTicks: Schema.Finite;
              }>,
            ]
          >;
          readonly escape: Schema.NullOr<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"abilityCheck">;
                  readonly ability: Schema.Literal<"str">;
                  readonly skill: Schema.Literal<"athletics">;
                  readonly allowedActor: Schema.Literals<
                    readonly ["target", "targetOrCreatureWithinReach"]
                  >;
                  readonly successEnds: Schema.Literals<
                    readonly ["condition", "spell"]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"targetDamagedByCasterOrAlly">;
                }>,
              ]
            >
          >;
          readonly turnStartDamage: Schema.NullOr<
            Schema.Struct<{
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
            }>
          >;
          readonly repeatSave: Schema.Null;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"choice">;
          readonly choices: Schema.NonEmptyArray<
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
          readonly expiresAt: Schema.Union<
            readonly [
              Schema.Literals<
                readonly ["endOfCasterNextTurn", "concentration"]
              >,
              Schema.Struct<{
                readonly kind: Schema.Literal<"concentration">;
                readonly durationTicks: Schema.Finite;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"duration">;
                readonly durationTicks: Schema.Finite;
              }>,
            ]
          >;
          readonly escape: Schema.Null;
          readonly turnStartDamage: Schema.Null;
          readonly repeatSave: Schema.Union<
            readonly [
              Schema.Struct<{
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
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"counted">;
                readonly save: Schema.Struct<{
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
                }>;
                readonly successThreshold: Schema.Finite;
                readonly failureThreshold: Schema.Finite;
                readonly savingThrowDisadvantageAbilities: Schema.NonEmptyArray<
                  Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >
                >;
              }>,
            ]
          >;
        }>,
      ]
    >,
  ]
>;
export declare const RollModifierSpellTargetingSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"targetList">;
      readonly minTargets: Schema.Literal<1>;
      readonly maxTargets: Schema.Finite;
      readonly requiredTargetDisposition: Schema.Literals<
        readonly ["unrestricted", "willing"]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"targetList">;
      readonly minTargets: Schema.Literal<1>;
      readonly maxTargets: Schema.Literal<"allLegalTargets">;
      readonly requiredTargetDisposition: Schema.Literals<
        readonly ["unrestricted", "willing"]
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"selfAndChosenLegalTargets">;
      readonly minTargets: Schema.Literal<1>;
    }>,
  ]
>;
export declare const RollModifierSpellSaveGateSchema: Schema.NullOr<
  Schema.Struct<{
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
  }>
>;
