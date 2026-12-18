import { Result, Schema } from "effect";
import {
  type CharacterBuildProjection,
  type CreationBatchFillResult,
  type CreationFill,
  type CreationFinalizationResult,
  type CreationHole,
  type CreationHoleIdText,
} from "./types.ts";
export declare const CreationHoleFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly source: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"draft">;
            readonly path: Schema.Literals<
              readonly [
                "draft.background",
                "draft.species",
                "draft.speciesSize",
                "draft.draconicAncestry",
                "draft.languages",
                "draft.alignment",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unitChoice">;
            readonly unitId: Schema.brand<
              Schema.brand<Schema.Trimmed, "UnitId">,
              "UnitChoiceSourceUnitId"
            >;
            readonly choiceKey: Schema.Literals<
              readonly [
                "background_ability_score_increase",
                "background_tool_choice",
                "class_equipment_choice",
                "background_equipment_choice",
                "equipment_purchase",
                "class_skill_proficiency_choice",
                "class_tool_proficiency_choice",
                "class_subclass_choice",
                "class_feature_feat_choice",
                "class_feature_ability_score_increase_choice",
                "class_feature_proficiency_choice",
                "class_feature_language_choice",
                "chosen_prepared_spell_access",
                "origin_feat_proficiency_choice",
                "origin_feat_magic_initiate_cantrip_choice",
                "origin_feat_magic_initiate_level_one_spell_choice",
                "origin_feat_magic_initiate_spellcasting_ability_choice",
                "species_trait_proficiency_choice",
                "gnome_lineage",
                "elven_lineage",
                "fiendish_legacy",
                "species_lineage_spellcasting_ability",
                "species_origin_feat_choice",
                "species_origin_feat_proficiency_choice",
                "divine_order",
                "primal_order",
                "blessed_strikes",
                "elemental_fury",
                "elemental_affinity",
                "paladin_fighting_style",
                "ranger_fighting_style",
                "hunters_prey",
                "attack_roll_defense_choice",
                "bard_multiclass_skill_proficiency",
                "bard_multiclass_musical_instrument_proficiency",
                "ranger_multiclass_skill_proficiency",
                "rogue_multiclass_skill_proficiency",
                "eldritch_invocations",
                "sorcerer_metamagic_options",
                "weapon_mastery_options",
                "class_cantrip_choices",
                "class_prepared_spell_choices",
                "wizard_cantrip_choices",
                "wizard_spellbook_choices",
                "wizard_prepared_spell_choices",
              ]
            >;
            readonly grantLevel: Schema.optionalKey<
              Schema.brand<Schema.Finite, "CharacterClassLevel">
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"loadout">;
            readonly equipmentUnitId: Schema.brand<
              Schema.brand<Schema.Trimmed, "UnitId">,
              "LoadoutEquipmentUnitId"
            >;
            readonly slot: Schema.Literals<
              readonly ["armor", "shield", "weapon"]
            >;
          }>,
        ]
      >;
      readonly cardinality: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"exactly">;
            readonly count: Schema.brand<Schema.Number, "ChoiceCount">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"between">;
            readonly min: Schema.brand<
              Schema.brand<Schema.Number, "NonNegativeInteger">,
              "ChoiceMinimumCount"
            >;
            readonly max: Schema.brand<Schema.Number, "ChoiceCount">;
          }>,
        ]
      >;
      readonly options: Schema.$Array<
        Schema.Struct<{
          readonly optionId: Schema.brand<
            Schema.String,
            "CreationChoiceOptionId"
          >;
          readonly unitRef: Schema.optionalKey<
            Schema.Struct<{
              readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly selectedOption: Schema.optionalKey<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"huntersPrey">;
                      readonly selection: Schema.Literals<
                        readonly [
                          "woundedTargetWeaponDamage",
                          "nearbyDifferentTargetSameWeaponAttack",
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"attackRollDefense">;
                      readonly selection: Schema.Literals<
                        readonly [
                          "opportunityAttackDisadvantage",
                          "repeatAttackerAfterHitDisadvantage",
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"classFeatureOption">;
                      readonly optionId: Schema.brand<
                        Schema.String,
                        "CreationChoiceOptionId"
                      >;
                    }>,
                  ]
                >
              >;
            }>
          >;
        }>
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"abilityScores">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly source: Schema.Struct<{
        readonly tag: Schema.Literal<"draft">;
        readonly path: Schema.Literal<"draft.abilityScoreGeneration">;
      }>;
      readonly methods: Schema.$Array<
        Schema.Literals<
          readonly ["standardArray", "pointBuy", "randomGeneration"]
        >
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"progression">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly source: Schema.Struct<{
        readonly tag: Schema.Literal<"draft">;
        readonly path: Schema.Literal<"draft.progression.initial">;
      }>;
      readonly capabilities: Schema.Struct<{
        readonly singleClassLevelFrontiers: Schema.$Array<
          Schema.Struct<{
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly throughClassLevel: Schema.brand<
              Schema.Finite,
              "CharacterClassLevel"
            >;
          }>
        >;
        readonly firstMulticlassLevelGains: Schema.$Array<
          Schema.Struct<{
            readonly startingClassUnitId: Schema.brand<
              Schema.Trimmed,
              "UnitId"
            >;
            readonly gainedClassUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>
        >;
      }>;
      readonly classes: Schema.$Array<
        Schema.Struct<{
          readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly hitPointDie: Schema.Int;
        }>
      >;
    }>,
  ]
>;
export type CreationHoleFact = Schema.Schema.Type<
  typeof CreationHoleFactSchema
>;
export declare const CreationFrontierFactSchema: Schema.Struct<{
  readonly holes: Schema.$Array<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"choice">;
          readonly holeId: Schema.brand<
            Schema.refine<CreationHoleIdText, Schema.String>,
            "CreationHoleId"
          >;
          readonly source: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly tag: Schema.Literal<"draft">;
                readonly path: Schema.Literals<
                  readonly [
                    "draft.background",
                    "draft.species",
                    "draft.speciesSize",
                    "draft.draconicAncestry",
                    "draft.languages",
                    "draft.alignment",
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly tag: Schema.Literal<"unitChoice">;
                readonly unitId: Schema.brand<
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  "UnitChoiceSourceUnitId"
                >;
                readonly choiceKey: Schema.Literals<
                  readonly [
                    "background_ability_score_increase",
                    "background_tool_choice",
                    "class_equipment_choice",
                    "background_equipment_choice",
                    "equipment_purchase",
                    "class_skill_proficiency_choice",
                    "class_tool_proficiency_choice",
                    "class_subclass_choice",
                    "class_feature_feat_choice",
                    "class_feature_ability_score_increase_choice",
                    "class_feature_proficiency_choice",
                    "class_feature_language_choice",
                    "chosen_prepared_spell_access",
                    "origin_feat_proficiency_choice",
                    "origin_feat_magic_initiate_cantrip_choice",
                    "origin_feat_magic_initiate_level_one_spell_choice",
                    "origin_feat_magic_initiate_spellcasting_ability_choice",
                    "species_trait_proficiency_choice",
                    "gnome_lineage",
                    "elven_lineage",
                    "fiendish_legacy",
                    "species_lineage_spellcasting_ability",
                    "species_origin_feat_choice",
                    "species_origin_feat_proficiency_choice",
                    "divine_order",
                    "primal_order",
                    "blessed_strikes",
                    "elemental_fury",
                    "elemental_affinity",
                    "paladin_fighting_style",
                    "ranger_fighting_style",
                    "hunters_prey",
                    "attack_roll_defense_choice",
                    "bard_multiclass_skill_proficiency",
                    "bard_multiclass_musical_instrument_proficiency",
                    "ranger_multiclass_skill_proficiency",
                    "rogue_multiclass_skill_proficiency",
                    "eldritch_invocations",
                    "sorcerer_metamagic_options",
                    "weapon_mastery_options",
                    "class_cantrip_choices",
                    "class_prepared_spell_choices",
                    "wizard_cantrip_choices",
                    "wizard_spellbook_choices",
                    "wizard_prepared_spell_choices",
                  ]
                >;
                readonly grantLevel: Schema.optionalKey<
                  Schema.brand<Schema.Finite, "CharacterClassLevel">
                >;
              }>,
              Schema.Struct<{
                readonly tag: Schema.Literal<"loadout">;
                readonly equipmentUnitId: Schema.brand<
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  "LoadoutEquipmentUnitId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["armor", "shield", "weapon"]
                >;
              }>,
            ]
          >;
          readonly cardinality: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly tag: Schema.Literal<"exactly">;
                readonly count: Schema.brand<Schema.Number, "ChoiceCount">;
              }>,
              Schema.Struct<{
                readonly tag: Schema.Literal<"between">;
                readonly min: Schema.brand<
                  Schema.brand<Schema.Number, "NonNegativeInteger">,
                  "ChoiceMinimumCount"
                >;
                readonly max: Schema.brand<Schema.Number, "ChoiceCount">;
              }>,
            ]
          >;
          readonly options: Schema.$Array<
            Schema.Struct<{
              readonly optionId: Schema.brand<
                Schema.String,
                "CreationChoiceOptionId"
              >;
              readonly unitRef: Schema.optionalKey<
                Schema.Struct<{
                  readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly selectedOption: Schema.optionalKey<
                    Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"huntersPrey">;
                          readonly selection: Schema.Literals<
                            readonly [
                              "woundedTargetWeaponDamage",
                              "nearbyDifferentTargetSameWeaponAttack",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"attackRollDefense">;
                          readonly selection: Schema.Literals<
                            readonly [
                              "opportunityAttackDisadvantage",
                              "repeatAttackerAfterHitDisadvantage",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"classFeatureOption">;
                          readonly optionId: Schema.brand<
                            Schema.String,
                            "CreationChoiceOptionId"
                          >;
                        }>,
                      ]
                    >
                  >;
                }>
              >;
            }>
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"abilityScores">;
          readonly holeId: Schema.brand<
            Schema.refine<CreationHoleIdText, Schema.String>,
            "CreationHoleId"
          >;
          readonly source: Schema.Struct<{
            readonly tag: Schema.Literal<"draft">;
            readonly path: Schema.Literal<"draft.abilityScoreGeneration">;
          }>;
          readonly methods: Schema.$Array<
            Schema.Literals<
              readonly ["standardArray", "pointBuy", "randomGeneration"]
            >
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"progression">;
          readonly holeId: Schema.brand<
            Schema.refine<CreationHoleIdText, Schema.String>,
            "CreationHoleId"
          >;
          readonly source: Schema.Struct<{
            readonly tag: Schema.Literal<"draft">;
            readonly path: Schema.Literal<"draft.progression.initial">;
          }>;
          readonly capabilities: Schema.Struct<{
            readonly singleClassLevelFrontiers: Schema.$Array<
              Schema.Struct<{
                readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly throughClassLevel: Schema.brand<
                  Schema.Finite,
                  "CharacterClassLevel"
                >;
              }>
            >;
            readonly firstMulticlassLevelGains: Schema.$Array<
              Schema.Struct<{
                readonly startingClassUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly gainedClassUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
              }>
            >;
          }>;
          readonly classes: Schema.$Array<
            Schema.Struct<{
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly hitPointDie: Schema.Int;
            }>
          >;
        }>,
      ]
    >
  >;
}>;
export type CreationFrontierFact = Schema.Schema.Type<
  typeof CreationFrontierFactSchema
>;
export declare const CreationFillFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly kind: Schema.Literal<"choice">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly optionIds: Schema.$Array<
        Schema.brand<Schema.String, "CreationChoiceOptionId">
      >;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"abilityScores">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly method: Schema.Literals<
        readonly ["standardArray", "pointBuy", "randomGeneration"]
      >;
      readonly value: Schema.Struct<{
        readonly str: Schema.brand<Schema.Number, "AbilityScore">;
        readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
        readonly con: Schema.brand<Schema.Number, "AbilityScore">;
        readonly int: Schema.brand<Schema.Number, "AbilityScore">;
        readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
        readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
      }>;
    }>,
    Schema.Struct<{
      readonly kind: Schema.Literal<"progression">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly classPath: Schema.TupleWithRest<
        Schema.Tuple<readonly [Schema.brand<Schema.Trimmed, "UnitId">]>,
        readonly [
          Schema.Union<
            readonly [
              Schema.brand<Schema.Trimmed, "UnitId">,
              Schema.Struct<{
                readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly hitPointRule: Schema.Struct<{
                  readonly tag: Schema.Literal<"rolledHigherLevelGain">;
                  readonly hitDieResult: Schema.brand<
                    Schema.brand<Schema.Number, "PositiveInteger">,
                    "DieRollResult"
                  >;
                }>;
              }>,
            ]
          >,
        ]
      >;
    }>,
  ]
>;
export type CreationFillFact = Schema.Schema.Type<
  typeof CreationFillFactSchema
>;
export declare const CharacterBuildFactSchema: Schema.Struct<{
  readonly progression: Schema.Struct<{
    readonly startingClass: Schema.brand<
      Schema.brand<Schema.Trimmed, "UnitId">,
      "ClassUnitId"
    >;
    readonly advancements: Schema.$Array<
      Schema.Struct<{
        readonly classUnitId: Schema.brand<
          Schema.brand<Schema.Trimmed, "UnitId">,
          "ClassUnitId"
        >;
        readonly hitPointRule: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"fixedHigherLevelGain">;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"rolledHigherLevelGain">;
              readonly hitDieResult: Schema.brand<
                Schema.brand<Schema.Number, "PositiveInteger">,
                "DieRollResult"
              >;
            }>,
          ]
        >;
        readonly constitutionModifierAtGain: Schema.Number;
      }>
    >;
  }>;
  readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly speciesSize: Schema.optionalKey<
    Schema.Literals<readonly ["medium", "small"]>
  >;
  readonly speciesChoiceFacts: Schema.optionalKey<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly draconicAncestry: Schema.Struct<{
            readonly kind: Schema.Literal<"draconicAncestry">;
            readonly ancestorId: Schema.brand<
              Schema.String,
              "CharacterDraconicAncestrySelection"
            >;
          }>;
        }>,
        Schema.Struct<{
          readonly speciesLineage: Schema.Struct<{
            readonly kind: Schema.Literal<"speciesLineage">;
            readonly lineageId: Schema.Literals<
              readonly [
                "forest_gnome",
                "rock_gnome",
                "drow",
                "high_elf",
                "wood_elf",
                "abyssal",
                "chthonic",
                "infernal",
              ]
            >;
            readonly spellcastingAbility: Schema.Literals<
              readonly ["int", "wis", "cha"]
            >;
          }>;
        }>,
      ]
    >
  >;
  readonly originLanguages: Schema.refine<
    import("@dnd/shared/game-facts").CharacterStartingLanguages,
    Schema.Tuple<
      readonly [
        Schema.Literal<"Common">,
        Schema.Literals<
          readonly [
            "Common",
            "Common Sign Language",
            "Draconic",
            "Dwarvish",
            "Elvish",
            "Giant",
            "Gnomish",
            "Goblin",
            "Halfling",
            "Orc",
          ]
        >,
        Schema.Literals<
          readonly [
            "Common",
            "Common Sign Language",
            "Draconic",
            "Dwarvish",
            "Elvish",
            "Giant",
            "Gnomish",
            "Goblin",
            "Halfling",
            "Orc",
          ]
        >,
      ]
    >
  >;
  readonly classFeatureLanguages: Schema.$Array<
    Schema.Struct<{
      readonly kind: Schema.Literals<
        readonly ["classFeatureLanguageGrant", "classFeatureLanguageChoice"]
      >;
      readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly language: Schema.Literals<
        readonly [
          "Common",
          "Common Sign Language",
          "Draconic",
          "Dwarvish",
          "Elvish",
          "Giant",
          "Gnomish",
          "Goblin",
          "Halfling",
          "Orc",
          "Abyssal",
          "Celestial",
          "Deep Speech",
          "Druidic",
          "Infernal",
          "Primordial",
          "Sylvan",
          "Thieves' Cant",
          "Undercommon",
        ]
      >;
    }>
  >;
  readonly alignment: Schema.Struct<{
    readonly order: Schema.Literals<readonly ["lawful", "neutral", "chaotic"]>;
    readonly morality: Schema.Literals<readonly ["good", "neutral", "evil"]>;
  }>;
  readonly abilityScores: Schema.Struct<{
    readonly str: Schema.brand<Schema.Number, "AbilityScore">;
    readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
    readonly con: Schema.brand<Schema.Number, "AbilityScore">;
    readonly int: Schema.brand<Schema.Number, "AbilityScore">;
    readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
    readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
  }>;
  readonly proficiencyChoices: Schema.$Array<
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
          readonly kind: Schema.Literal<"skill_expertise">;
          readonly skill: Schema.Literals<
            import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
              import("@dnd/shared/game-facts").SurfaceSkill
            >
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"weapon_category">;
          readonly category: Schema.Literals<readonly ["simple", "martial"]>;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"armor_category">;
          readonly category: Schema.Literals<
            readonly ["light", "medium", "heavy", "shield"]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"tool">;
          readonly toolId: Schema.brand<Schema.String, "ToolProficiencyId">;
        }>,
      ]
    >
  >;
  readonly features: Schema.$Array<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"selectedPreparedSpellAccess">;
          readonly selectedFromUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly spellIds: Schema.Tuple<
            readonly [
              Schema.brand<Schema.Trimmed, "UnitId">,
              Schema.brand<Schema.Trimmed, "UnitId">,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selectedClassChoice">;
          readonly selectedFromGrantLevel: Schema.optionalKey<
            Schema.brand<Schema.Finite, "CharacterClassLevel">
          >;
          readonly selectedFromUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly selectedOption: Schema.optionalKey<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"huntersPrey">;
                  readonly selection: Schema.Literals<
                    readonly [
                      "woundedTargetWeaponDamage",
                      "nearbyDifferentTargetSameWeaponAttack",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"attackRollDefense">;
                  readonly selection: Schema.Literals<
                    readonly [
                      "opportunityAttackDisadvantage",
                      "repeatAttackerAfterHitDisadvantage",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"classFeatureOption">;
                  readonly optionId: Schema.brand<
                    Schema.String,
                    "CreationChoiceOptionId"
                  >;
                }>,
              ]
            >
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selectedEldritchInvocation">;
          readonly selectedFromUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly selection: Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"nonRepeatable">;
                readonly invocationId: Schema.brand<
                  Schema.String,
                  "EldritchInvocationId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"repeatable">;
                readonly invocationId: Schema.brand<
                  Schema.String,
                  "EldritchInvocationId"
                >;
                readonly repeatableChoice: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"knownWarlockCantrip">;
                      readonly cantripId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"originFeat">;
                      readonly featUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                    }>,
                  ]
                >;
              }>,
            ]
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"selectedSorcererMetamagicOption">;
          readonly selectedFromUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly optionId: Schema.brand<
            Schema.String,
            "SorcererMetamagicOptionId"
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"abilityCheckBonus">;
          readonly selectedFromUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly ability: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly skills: Schema.$Array<
            Schema.Literals<
              import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                import("@dnd/shared/game-facts").SurfaceSkill
              >
            >
          >;
          readonly bonus: Schema.Struct<{
            readonly kind: Schema.Literal<"abilityModifier">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly minimum: Schema.Number;
          }>;
        }>,
      ]
    >
  >;
  readonly spellcasting: Schema.optionalKey<
    Schema.Struct<{
      readonly sources: Schema.NonEmptyArray<
        Schema.Struct<{
          readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly spellcastingAbility: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly cantrips: Schema.$Array<
            Schema.brand<Schema.Trimmed, "UnitId">
          >;
          readonly spellbook: Schema.$Array<
            Schema.brand<Schema.Trimmed, "UnitId">
          >;
          readonly preparedSpells: Schema.$Array<
            Schema.brand<Schema.Trimmed, "UnitId">
          >;
          readonly spellcastingFocuses: Schema.$Array<
            Schema.Literals<
              readonly [
                "arcane_focus",
                "druidic_focus",
                "holy_symbol",
                "musical_instrument",
                "book_of_shadows",
                "spellbook",
              ]
            >
          >;
          readonly bookOfShadows: Schema.optionalKey<
            Schema.Struct<{
              readonly tag: Schema.Literal<"bookOfShadows">;
              readonly cantrips: Schema.Tuple<
                readonly [
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  Schema.brand<Schema.Trimmed, "UnitId">,
                ]
              >;
              readonly ritualSpells: Schema.Tuple<
                readonly [
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  Schema.brand<Schema.Trimmed, "UnitId">,
                ]
              >;
              readonly spellcastingFocus: Schema.Literal<"book_of_shadows">;
            }>
          >;
        }>
      >;
      readonly slotPools: Schema.Struct<{
        readonly spellcasting: Schema.optionalKey<
          Schema.Struct<{
            readonly kind: Schema.Literal<"spellcasting">;
            readonly slots: Schema.$Array<
              Schema.Struct<{
                readonly spellLevel: Schema.Number;
                readonly count: Schema.Number;
              }>
            >;
          }>
        >;
        readonly pactMagic: Schema.optionalKey<
          Schema.Struct<{
            readonly kind: Schema.Literal<"pactMagic">;
            readonly slotLevel: Schema.Number;
            readonly count: Schema.Number;
          }>
        >;
      }>;
    }>
  >;
  readonly magicInitiateSpellAccesses: Schema.$Array<
    Schema.Struct<{
      readonly featUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly spellcastingAbility: Schema.Literals<
        readonly ["int", "wis", "cha"]
      >;
      readonly cantrips: Schema.Tuple<
        readonly [
          Schema.brand<Schema.Trimmed, "UnitId">,
          Schema.brand<Schema.Trimmed, "UnitId">,
        ]
      >;
      readonly levelOneSpell: Schema.brand<Schema.Trimmed, "UnitId">;
    }>
  >;
  readonly equipment: Schema.Struct<{
    readonly owned: Schema.$Array<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"itemInstance">;
            readonly instanceId: Schema.brand<
              Schema.Trimmed,
              "OwnedItemInstanceId"
            >;
            readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly remaining: Schema.brand<Schema.Number, "ResourceCount">;
            readonly dawnRecharge: Schema.optionalKey<
              Schema.Struct<{
                readonly poolId: Schema.brand<
                  Schema.Trimmed,
                  "ItemChargePoolId"
                >;
                readonly consumedOccurrenceIds: Schema.NonEmptyArray<
                  Schema.brand<Schema.Trimmed, "DawnOccurrenceId">
                >;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"catalogItem">;
            readonly itemId: Schema.brand<
              Schema.refine<
                | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                Schema.String
              >,
              "CharacterEquipmentItemId"
            >;
            readonly quantity: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"authoredCatalogItem">;
            readonly itemId: Schema.brand<
              Schema.refine<
                | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                Schema.String
              >,
              "CharacterEquipmentItemId"
            >;
            readonly authoredItemId: Schema.NonEmptyString;
            readonly spellcastingFocusKind: Schema.Literals<
              readonly ["arcane"]
            >;
            readonly quantity: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"authoredStartingItem">;
            readonly itemName: Schema.NonEmptyString;
            readonly quantity: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly kind: Schema.Literal<"selectedToolItem">;
            readonly toolProficiencyId: Schema.brand<
              Schema.Literals<
                readonly [
                  "alchemists_supplies",
                  "brewers_supplies",
                  "calligraphers_supplies",
                  "carpenters_tools",
                  "cartographers_tools",
                  "cobblers_tools",
                  "cooks_utensils",
                  "glassblowers_tools",
                  "jewelers_tools",
                  "leatherworkers_tools",
                  "masons_tools",
                  "painters_supplies",
                  "potters_tools",
                  "smiths_tools",
                  "tinkers_tools",
                  "weavers_tools",
                  "woodcarvers_tools",
                  "tool_dice_set",
                  "tool_dragonchess_set",
                  "tool_playing_card_set",
                  "tool_three_dragon_ante_set",
                  "tool_bagpipes",
                  "tool_drum",
                  "tool_dulcimer",
                  "tool_flute",
                  "tool_horn",
                  "tool_lute",
                  "tool_lyre",
                  "tool_pan_flute",
                  "tool_shawm",
                  "tool_viol",
                  "disguise_kit",
                  "forgery_kit",
                  "herbalism_kit",
                  "navigators_tools",
                  "poisoners_kit",
                  "thieves_tools",
                ]
              >,
              "ToolProficiencyId"
            >;
            readonly quantity: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
        ]
      >
    >;
    readonly loadout: Schema.Struct<{
      readonly heldItem: Schema.optionalKey<
        Schema.Struct<{
          readonly instanceId: Schema.brand<
            Schema.Trimmed,
            "OwnedItemInstanceId"
          >;
          readonly hand: Schema.Literals<readonly ["left", "right"]>;
        }>
      >;
      readonly armor: Schema.optionalKey<
        Schema.brand<
          Schema.refine<
            `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`,
            Schema.String
          >,
          "CharacterEquipmentItemId"
        >
      >;
      readonly shield: Schema.optionalKey<
        Schema.brand<
          Schema.refine<
            `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
            Schema.String
          >,
          "CharacterEquipmentItemId"
        >
      >;
      readonly weapon: Schema.optionalKey<
        Schema.Struct<{
          readonly itemId: Schema.brand<
            Schema.refine<
              `main:${import("./types.ts").CharacterEquipmentItemUnitId}`,
              Schema.String
            >,
            "CharacterEquipmentItemId"
          >;
          readonly grip: Schema.Literals<readonly ["one_handed", "two_handed"]>;
        }>
      >;
      readonly offHandWeapon: Schema.optionalKey<
        Schema.Struct<{
          readonly itemId: Schema.brand<
            Schema.refine<
              `off:${import("./types.ts").CharacterEquipmentItemUnitId}`,
              Schema.String
            >,
            "CharacterEquipmentItemId"
          >;
        }>
      >;
    }>;
    readonly startingEquipmentCurrencyRemainderCp: Schema.brand<
      Schema.brand<Schema.Number, "NonNegativeInteger">,
      "CopperPieceAmount"
    >;
  }>;
}>;
export type CharacterBuildFact = Schema.Schema.Type<
  typeof CharacterBuildFactSchema
>;
export declare const CreationBatchRejectionFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"illegalFill">;
      readonly holeId: Schema.brand<
        Schema.refine<CreationHoleIdText, Schema.String>,
        "CreationHoleId"
      >;
      readonly fillIndex: Schema.brand<
        Schema.brand<Schema.Number, "Index">,
        "FillIndex"
      >;
      readonly code: Schema.Literals<
        readonly [
          "unknownHole",
          "duplicateFill",
          "wrongFillKind",
          "invalidChoice",
          "invalidAbilityScores",
          "invalidClassReference",
          "unsupportedClassPath",
          "rolledHitDieResultAboveHitDie",
          "tooFewChoices",
          "tooManyChoices",
          "unsupportedChoice",
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"illegalBatch">;
      readonly code: Schema.Literals<readonly ["staleRevision"]>;
    }>,
  ]
>;
export type CreationBatchRejectionFact = Schema.Schema.Type<
  typeof CreationBatchRejectionFactSchema
>;
export declare const CreationFinalizationIssueSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"illegalFinalization">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"draftIncomplete">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"conflictingSpeciesChoiceSources">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingDraconicAncestrySource">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidDraconicAncestrySelection">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multipleSpeciesLineageSources">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidSpeciesLineageSelection">;
            readonly traitUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multipleSpellcastingSlotPools">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multiplePactMagicSlotPools">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"characterBuildProjection">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingStartingClassFacts">;
            readonly projection: Schema.Literals<
              readonly [
                "characterBuild",
                "hitPoints",
                "proficiencies",
                "armorTraining",
              ]
            >;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingHitPointMaximumGrantSourceUnit">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"rolledHitDieResultAboveHitDie">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly hitDieResult: Schema.Number;
            readonly hitDieSize: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"constitutionModifierAtGainAboveCurrent">;
            readonly characterLevel: Schema.Number;
            readonly constitutionModifierAtGain: Schema.Number;
            readonly constitutionModifier: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"constitutionModifierAtGainBelowEarlier">;
            readonly characterLevel: Schema.Number;
            readonly constitutionModifierAtGain: Schema.Number;
            readonly earlierCharacterLevel: Schema.Number;
            readonly earlierConstitutionModifierAtGain: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedHitPointMaximumGrant">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedClassFeatureLanguage">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly languageId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateClassFeatureLanguage">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly language: Schema.Literals<
              readonly [
                "Common",
                "Common Sign Language",
                "Draconic",
                "Dwarvish",
                "Elvish",
                "Giant",
                "Gnomish",
                "Goblin",
                "Halfling",
                "Orc",
                "Abyssal",
                "Celestial",
                "Deep Speech",
                "Druidic",
                "Infernal",
                "Primordial",
                "Sylvan",
                "Thieves' Cant",
                "Undercommon",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classFeatureLanguageChoiceCountMismatch">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly mismatch: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"missing">;
                  readonly receivedCount: Schema.brand<
                    Schema.Number,
                    "NonNegativeInteger"
                  >;
                  readonly missingCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"extra">;
                  readonly expectedCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                  readonly extraCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly optionId: Schema.brand<
              Schema.String,
              "CreationChoiceOptionId"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly language: Schema.Literals<
              readonly [
                "Common",
                "Common Sign Language",
                "Draconic",
                "Dwarvish",
                "Elvish",
                "Giant",
                "Gnomish",
                "Goblin",
                "Halfling",
                "Orc",
                "Abyssal",
                "Celestial",
                "Deep Speech",
                "Druidic",
                "Infernal",
                "Primordial",
                "Sylvan",
                "Thieves' Cant",
                "Undercommon",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unprojectableAbilityCheckBonus">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly optionId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentUnitId">;
            readonly equipmentUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentCost">;
            readonly equipmentUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly costGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedStartingCurrency">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"currencySumOutsideCopperPieceAmountRange">;
            readonly source: Schema.Literals<
              readonly ["startingEquipmentGrants", "selectedEquipmentPurchases"]
            >;
            readonly components: Schema.$Array<
              Schema.brand<
                Schema.brand<Schema.Number, "NonNegativeInteger">,
                "CopperPieceAmount"
              >
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"startingCurrencyInsufficientForEquipmentPurchases">;
            readonly availableCp: Schema.brand<
              Schema.brand<Schema.Number, "NonNegativeInteger">,
              "CopperPieceAmount"
            >;
            readonly purchaseCostCp: Schema.brand<
              Schema.brand<Schema.Number, "NonNegativeInteger">,
              "CopperPieceAmount"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unreadableUnit">;
            readonly role: Schema.Literals<
              readonly ["class", "background", "species"]
            >;
            readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly issues: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly code: Schema.Literal<"unsupportedUnitKind">;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unknownUnit">;
            readonly role: Schema.Literals<
              readonly ["class", "background", "species", "feat"]
            >;
            readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
            readonly source: Schema.Literal<"background">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly excess: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
            readonly source: Schema.Literal<"classFeature">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly maximum: Schema.brand<Schema.Number, "AbilityScore">;
            readonly excess: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedToolProficiency">;
            readonly source: Schema.Literals<
              readonly ["background", "surfaceGrant"]
            >;
            readonly toolId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidChoiceOption">;
            readonly optionId: Schema.String;
            readonly reason: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedAbility">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"duplicateAbilities">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                  readonly field: Schema.Literal<"increase">;
                  readonly reason: Schema.Literals<
                    readonly ["nonPositive", "unsafeInteger"]
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                  readonly field: Schema.Literal<"maximum">;
                  readonly reason: Schema.Literals<
                    readonly [
                      "nonPositive",
                      "unsafeInteger",
                      "maximumOutOfRange",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseEncoding">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedWeaponCategory">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedArmorCategory">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedToolProficiencyId">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidProficiencyEncoding">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedCharacterBuildToolProficiencyId">;
                }>,
              ]
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"unsupportedFinalization">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedBackground">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedSpecies">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"speciesSizeMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"draconicAncestryMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedProgression">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedAbilityScoreGeneration">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedBackgroundAbilityScoreIncrease">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"manifestLanguagesMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"manifestAlignmentMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedChoices">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"selectedFeatPrerequisitesNotMet">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateMagicInitiateSpellList">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingSpellcastingFacts">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"preparedSpellSelectionMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateWizardSpellbookSelection">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentSelection">;
          }>,
        ]
      >;
    }>,
  ]
>;
export declare const CreationFinalizationRejectionFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"illegalFinalization">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"draftIncomplete">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"conflictingSpeciesChoiceSources">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingDraconicAncestrySource">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidDraconicAncestrySelection">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multipleSpeciesLineageSources">;
            readonly speciesUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidSpeciesLineageSelection">;
            readonly traitUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multipleSpellcastingSlotPools">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"multiplePactMagicSlotPools">;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"characterBuildProjection">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingStartingClassFacts">;
            readonly projection: Schema.Literals<
              readonly [
                "characterBuild",
                "hitPoints",
                "proficiencies",
                "armorTraining",
              ]
            >;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingHitPointMaximumGrantSourceUnit">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"rolledHitDieResultAboveHitDie">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly hitDieResult: Schema.Number;
            readonly hitDieSize: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"constitutionModifierAtGainAboveCurrent">;
            readonly characterLevel: Schema.Number;
            readonly constitutionModifierAtGain: Schema.Number;
            readonly constitutionModifier: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"constitutionModifierAtGainBelowEarlier">;
            readonly characterLevel: Schema.Number;
            readonly constitutionModifierAtGain: Schema.Number;
            readonly earlierCharacterLevel: Schema.Number;
            readonly earlierConstitutionModifierAtGain: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedHitPointMaximumGrant">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedClassFeatureLanguage">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly languageId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateClassFeatureLanguage">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly language: Schema.Literals<
              readonly [
                "Common",
                "Common Sign Language",
                "Draconic",
                "Dwarvish",
                "Elvish",
                "Giant",
                "Gnomish",
                "Goblin",
                "Halfling",
                "Orc",
                "Abyssal",
                "Celestial",
                "Deep Speech",
                "Druidic",
                "Infernal",
                "Primordial",
                "Sylvan",
                "Thieves' Cant",
                "Undercommon",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classFeatureLanguageChoiceCountMismatch">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly mismatch: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"missing">;
                  readonly receivedCount: Schema.brand<
                    Schema.Number,
                    "NonNegativeInteger"
                  >;
                  readonly missingCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"extra">;
                  readonly expectedCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                  readonly extraCount: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly optionId: Schema.brand<
              Schema.String,
              "CreationChoiceOptionId"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateClassFeatureLanguageChoice">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly language: Schema.Literals<
              readonly [
                "Common",
                "Common Sign Language",
                "Draconic",
                "Dwarvish",
                "Elvish",
                "Giant",
                "Gnomish",
                "Goblin",
                "Halfling",
                "Orc",
                "Abyssal",
                "Celestial",
                "Deep Speech",
                "Druidic",
                "Infernal",
                "Primordial",
                "Sylvan",
                "Thieves' Cant",
                "Undercommon",
              ]
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unprojectableAbilityCheckBonus">;
            readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly optionId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentUnitId">;
            readonly equipmentUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentCost">;
            readonly equipmentUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly costGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedStartingCurrency">;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly coinsGp: Schema.Number;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"currencySumOutsideCopperPieceAmountRange">;
            readonly source: Schema.Literals<
              readonly ["startingEquipmentGrants", "selectedEquipmentPurchases"]
            >;
            readonly components: Schema.$Array<
              Schema.brand<
                Schema.brand<Schema.Number, "NonNegativeInteger">,
                "CopperPieceAmount"
              >
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"startingCurrencyInsufficientForEquipmentPurchases">;
            readonly availableCp: Schema.brand<
              Schema.brand<Schema.Number, "NonNegativeInteger">,
              "CopperPieceAmount"
            >;
            readonly purchaseCostCp: Schema.brand<
              Schema.brand<Schema.Number, "NonNegativeInteger">,
              "CopperPieceAmount"
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unreadableUnit">;
            readonly role: Schema.Literals<
              readonly ["class", "background", "species"]
            >;
            readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly issues: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly code: Schema.Literal<"unsupportedUnitKind">;
              }>
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unknownUnit">;
            readonly role: Schema.Literals<
              readonly ["class", "background", "species", "feat"]
            >;
            readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
            readonly source: Schema.Literal<"background">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly excess: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
            readonly source: Schema.Literal<"classFeature">;
            readonly ability: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly maximum: Schema.brand<Schema.Number, "AbilityScore">;
            readonly excess: Schema.brand<Schema.Number, "PositiveInteger">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedToolProficiency">;
            readonly source: Schema.Literals<
              readonly ["background", "surfaceGrant"]
            >;
            readonly toolId: Schema.String;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalidChoiceOption">;
            readonly optionId: Schema.String;
            readonly reason: Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedAbility">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"duplicateAbilities">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                  readonly field: Schema.Literal<"increase">;
                  readonly reason: Schema.Literals<
                    readonly ["nonPositive", "unsafeInteger"]
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                  readonly field: Schema.Literal<"maximum">;
                  readonly reason: Schema.Literals<
                    readonly [
                      "nonPositive",
                      "unsafeInteger",
                      "maximumOutOfRange",
                    ]
                  >;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseEncoding">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedWeaponCategory">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedArmorCategory">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedToolProficiencyId">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"invalidProficiencyEncoding">;
                }>,
                Schema.Struct<{
                  readonly tag: Schema.Literal<"unsupportedCharacterBuildToolProficiencyId">;
                }>,
              ]
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"unsupportedFinalization">;
      readonly cause: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedBackground">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedSpecies">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"speciesSizeMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"draconicAncestryMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedProgression">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedAbilityScoreGeneration">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedBackgroundAbilityScoreIncrease">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"manifestLanguagesMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"manifestAlignmentMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedChoices">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"selectedFeatPrerequisitesNotMet">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateMagicInitiateSpellList">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"missingSpellcastingFacts">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"preparedSpellSelectionMismatch">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"duplicateWizardSpellbookSelection">;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"unsupportedEquipmentSelection">;
          }>,
        ]
      >;
    }>,
  ]
>;
export type CreationFinalizationRejectionFact = Schema.Schema.Type<
  typeof CreationFinalizationRejectionFactSchema
>;
export declare const CreationFinalizationFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"ready">;
      readonly build: Schema.Struct<{
        readonly progression: Schema.Struct<{
          readonly startingClass: Schema.brand<
            Schema.brand<Schema.Trimmed, "UnitId">,
            "ClassUnitId"
          >;
          readonly advancements: Schema.$Array<
            Schema.Struct<{
              readonly classUnitId: Schema.brand<
                Schema.brand<Schema.Trimmed, "UnitId">,
                "ClassUnitId"
              >;
              readonly hitPointRule: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"fixedHigherLevelGain">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"rolledHigherLevelGain">;
                    readonly hitDieResult: Schema.brand<
                      Schema.brand<Schema.Number, "PositiveInteger">,
                      "DieRollResult"
                    >;
                  }>,
                ]
              >;
              readonly constitutionModifierAtGain: Schema.Number;
            }>
          >;
        }>;
        readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
        readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
        readonly speciesSize: Schema.optionalKey<
          Schema.Literals<readonly ["medium", "small"]>
        >;
        readonly speciesChoiceFacts: Schema.optionalKey<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly draconicAncestry: Schema.Struct<{
                  readonly kind: Schema.Literal<"draconicAncestry">;
                  readonly ancestorId: Schema.brand<
                    Schema.String,
                    "CharacterDraconicAncestrySelection"
                  >;
                }>;
              }>,
              Schema.Struct<{
                readonly speciesLineage: Schema.Struct<{
                  readonly kind: Schema.Literal<"speciesLineage">;
                  readonly lineageId: Schema.Literals<
                    readonly [
                      "forest_gnome",
                      "rock_gnome",
                      "drow",
                      "high_elf",
                      "wood_elf",
                      "abyssal",
                      "chthonic",
                      "infernal",
                    ]
                  >;
                  readonly spellcastingAbility: Schema.Literals<
                    readonly ["int", "wis", "cha"]
                  >;
                }>;
              }>,
            ]
          >
        >;
        readonly originLanguages: Schema.refine<
          import("@dnd/shared/game-facts").CharacterStartingLanguages,
          Schema.Tuple<
            readonly [
              Schema.Literal<"Common">,
              Schema.Literals<
                readonly [
                  "Common",
                  "Common Sign Language",
                  "Draconic",
                  "Dwarvish",
                  "Elvish",
                  "Giant",
                  "Gnomish",
                  "Goblin",
                  "Halfling",
                  "Orc",
                ]
              >,
              Schema.Literals<
                readonly [
                  "Common",
                  "Common Sign Language",
                  "Draconic",
                  "Dwarvish",
                  "Elvish",
                  "Giant",
                  "Gnomish",
                  "Goblin",
                  "Halfling",
                  "Orc",
                ]
              >,
            ]
          >
        >;
        readonly classFeatureLanguages: Schema.$Array<
          Schema.Struct<{
            readonly kind: Schema.Literals<
              readonly [
                "classFeatureLanguageGrant",
                "classFeatureLanguageChoice",
              ]
            >;
            readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly language: Schema.Literals<
              readonly [
                "Common",
                "Common Sign Language",
                "Draconic",
                "Dwarvish",
                "Elvish",
                "Giant",
                "Gnomish",
                "Goblin",
                "Halfling",
                "Orc",
                "Abyssal",
                "Celestial",
                "Deep Speech",
                "Druidic",
                "Infernal",
                "Primordial",
                "Sylvan",
                "Thieves' Cant",
                "Undercommon",
              ]
            >;
          }>
        >;
        readonly alignment: Schema.Struct<{
          readonly order: Schema.Literals<
            readonly ["lawful", "neutral", "chaotic"]
          >;
          readonly morality: Schema.Literals<
            readonly ["good", "neutral", "evil"]
          >;
        }>;
        readonly abilityScores: Schema.Struct<{
          readonly str: Schema.brand<Schema.Number, "AbilityScore">;
          readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
          readonly con: Schema.brand<Schema.Number, "AbilityScore">;
          readonly int: Schema.brand<Schema.Number, "AbilityScore">;
          readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
          readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
        }>;
        readonly proficiencyChoices: Schema.$Array<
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
                readonly kind: Schema.Literal<"skill_expertise">;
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
                readonly toolId: Schema.brand<
                  Schema.String,
                  "ToolProficiencyId"
                >;
              }>,
            ]
          >
        >;
        readonly features: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"selectedPreparedSpellAccess">;
                readonly selectedFromUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly spellIds: Schema.Tuple<
                  readonly [
                    Schema.brand<Schema.Trimmed, "UnitId">,
                    Schema.brand<Schema.Trimmed, "UnitId">,
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selectedClassChoice">;
                readonly selectedFromGrantLevel: Schema.optionalKey<
                  Schema.brand<Schema.Finite, "CharacterClassLevel">
                >;
                readonly selectedFromUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly selectedOption: Schema.optionalKey<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"huntersPrey">;
                        readonly selection: Schema.Literals<
                          readonly [
                            "woundedTargetWeaponDamage",
                            "nearbyDifferentTargetSameWeaponAttack",
                          ]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"attackRollDefense">;
                        readonly selection: Schema.Literals<
                          readonly [
                            "opportunityAttackDisadvantage",
                            "repeatAttackerAfterHitDisadvantage",
                          ]
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"classFeatureOption">;
                        readonly optionId: Schema.brand<
                          Schema.String,
                          "CreationChoiceOptionId"
                        >;
                      }>,
                    ]
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selectedEldritchInvocation">;
                readonly selectedFromUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly selection: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"nonRepeatable">;
                      readonly invocationId: Schema.brand<
                        Schema.String,
                        "EldritchInvocationId"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"repeatable">;
                      readonly invocationId: Schema.brand<
                        Schema.String,
                        "EldritchInvocationId"
                      >;
                      readonly repeatableChoice: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"knownWarlockCantrip">;
                            readonly cantripId: Schema.brand<
                              Schema.Trimmed,
                              "UnitId"
                            >;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"originFeat">;
                            readonly featUnitId: Schema.brand<
                              Schema.Trimmed,
                              "UnitId"
                            >;
                          }>,
                        ]
                      >;
                    }>,
                  ]
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"selectedSorcererMetamagicOption">;
                readonly selectedFromUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly optionId: Schema.brand<
                  Schema.String,
                  "SorcererMetamagicOptionId"
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"abilityCheckBonus">;
                readonly selectedFromUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly ability: Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >;
                readonly skills: Schema.$Array<
                  Schema.Literals<
                    import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                      import("@dnd/shared/game-facts").SurfaceSkill
                    >
                  >
                >;
                readonly bonus: Schema.Struct<{
                  readonly kind: Schema.Literal<"abilityModifier">;
                  readonly ability: Schema.Literals<
                    readonly ["str", "dex", "con", "int", "wis", "cha"]
                  >;
                  readonly minimum: Schema.Number;
                }>;
              }>,
            ]
          >
        >;
        readonly spellcasting: Schema.optionalKey<
          Schema.Struct<{
            readonly sources: Schema.NonEmptyArray<
              Schema.Struct<{
                readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly spellcastingAbility: Schema.Literals<
                  readonly ["str", "dex", "con", "int", "wis", "cha"]
                >;
                readonly cantrips: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly spellbook: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly preparedSpells: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly spellcastingFocuses: Schema.$Array<
                  Schema.Literals<
                    readonly [
                      "arcane_focus",
                      "druidic_focus",
                      "holy_symbol",
                      "musical_instrument",
                      "book_of_shadows",
                      "spellbook",
                    ]
                  >
                >;
                readonly bookOfShadows: Schema.optionalKey<
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"bookOfShadows">;
                    readonly cantrips: Schema.Tuple<
                      readonly [
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        Schema.brand<Schema.Trimmed, "UnitId">,
                      ]
                    >;
                    readonly ritualSpells: Schema.Tuple<
                      readonly [
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        Schema.brand<Schema.Trimmed, "UnitId">,
                      ]
                    >;
                    readonly spellcastingFocus: Schema.Literal<"book_of_shadows">;
                  }>
                >;
              }>
            >;
            readonly slotPools: Schema.Struct<{
              readonly spellcasting: Schema.optionalKey<
                Schema.Struct<{
                  readonly kind: Schema.Literal<"spellcasting">;
                  readonly slots: Schema.$Array<
                    Schema.Struct<{
                      readonly spellLevel: Schema.Number;
                      readonly count: Schema.Number;
                    }>
                  >;
                }>
              >;
              readonly pactMagic: Schema.optionalKey<
                Schema.Struct<{
                  readonly kind: Schema.Literal<"pactMagic">;
                  readonly slotLevel: Schema.Number;
                  readonly count: Schema.Number;
                }>
              >;
            }>;
          }>
        >;
        readonly magicInitiateSpellAccesses: Schema.$Array<
          Schema.Struct<{
            readonly featUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly spellcastingAbility: Schema.Literals<
              readonly ["int", "wis", "cha"]
            >;
            readonly cantrips: Schema.Tuple<
              readonly [
                Schema.brand<Schema.Trimmed, "UnitId">,
                Schema.brand<Schema.Trimmed, "UnitId">,
              ]
            >;
            readonly levelOneSpell: Schema.brand<Schema.Trimmed, "UnitId">;
          }>
        >;
        readonly equipment: Schema.Struct<{
          readonly owned: Schema.$Array<
            Schema.Union<
              readonly [
                Schema.Struct<{
                  readonly kind: Schema.Literal<"itemInstance">;
                  readonly instanceId: Schema.brand<
                    Schema.Trimmed,
                    "OwnedItemInstanceId"
                  >;
                  readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly remaining: Schema.brand<
                    Schema.Number,
                    "ResourceCount"
                  >;
                  readonly dawnRecharge: Schema.optionalKey<
                    Schema.Struct<{
                      readonly poolId: Schema.brand<
                        Schema.Trimmed,
                        "ItemChargePoolId"
                      >;
                      readonly consumedOccurrenceIds: Schema.NonEmptyArray<
                        Schema.brand<Schema.Trimmed, "DawnOccurrenceId">
                      >;
                    }>
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"catalogItem">;
                  readonly itemId: Schema.brand<
                    Schema.refine<
                      | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                      Schema.String
                    >,
                    "CharacterEquipmentItemId"
                  >;
                  readonly quantity: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"authoredCatalogItem">;
                  readonly itemId: Schema.brand<
                    Schema.refine<
                      | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                      Schema.String
                    >,
                    "CharacterEquipmentItemId"
                  >;
                  readonly authoredItemId: Schema.NonEmptyString;
                  readonly spellcastingFocusKind: Schema.Literals<
                    readonly ["arcane"]
                  >;
                  readonly quantity: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"authoredStartingItem">;
                  readonly itemName: Schema.NonEmptyString;
                  readonly quantity: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
                Schema.Struct<{
                  readonly kind: Schema.Literal<"selectedToolItem">;
                  readonly toolProficiencyId: Schema.brand<
                    Schema.Literals<
                      readonly [
                        "alchemists_supplies",
                        "brewers_supplies",
                        "calligraphers_supplies",
                        "carpenters_tools",
                        "cartographers_tools",
                        "cobblers_tools",
                        "cooks_utensils",
                        "glassblowers_tools",
                        "jewelers_tools",
                        "leatherworkers_tools",
                        "masons_tools",
                        "painters_supplies",
                        "potters_tools",
                        "smiths_tools",
                        "tinkers_tools",
                        "weavers_tools",
                        "woodcarvers_tools",
                        "tool_dice_set",
                        "tool_dragonchess_set",
                        "tool_playing_card_set",
                        "tool_three_dragon_ante_set",
                        "tool_bagpipes",
                        "tool_drum",
                        "tool_dulcimer",
                        "tool_flute",
                        "tool_horn",
                        "tool_lute",
                        "tool_lyre",
                        "tool_pan_flute",
                        "tool_shawm",
                        "tool_viol",
                        "disguise_kit",
                        "forgery_kit",
                        "herbalism_kit",
                        "navigators_tools",
                        "poisoners_kit",
                        "thieves_tools",
                      ]
                    >,
                    "ToolProficiencyId"
                  >;
                  readonly quantity: Schema.brand<
                    Schema.Number,
                    "PositiveInteger"
                  >;
                }>,
              ]
            >
          >;
          readonly loadout: Schema.Struct<{
            readonly heldItem: Schema.optionalKey<
              Schema.Struct<{
                readonly instanceId: Schema.brand<
                  Schema.Trimmed,
                  "OwnedItemInstanceId"
                >;
                readonly hand: Schema.Literals<readonly ["left", "right"]>;
              }>
            >;
            readonly armor: Schema.optionalKey<
              Schema.brand<
                Schema.refine<
                  `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                  Schema.String
                >,
                "CharacterEquipmentItemId"
              >
            >;
            readonly shield: Schema.optionalKey<
              Schema.brand<
                Schema.refine<
                  `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                  Schema.String
                >,
                "CharacterEquipmentItemId"
              >
            >;
            readonly weapon: Schema.optionalKey<
              Schema.Struct<{
                readonly itemId: Schema.brand<
                  Schema.refine<
                    `main:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                    Schema.String
                  >,
                  "CharacterEquipmentItemId"
                >;
                readonly grip: Schema.Literals<
                  readonly ["one_handed", "two_handed"]
                >;
              }>
            >;
            readonly offHandWeapon: Schema.optionalKey<
              Schema.Struct<{
                readonly itemId: Schema.brand<
                  Schema.refine<
                    `off:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                    Schema.String
                  >,
                  "CharacterEquipmentItemId"
                >;
              }>
            >;
          }>;
          readonly startingEquipmentCurrencyRemainderCp: Schema.brand<
            Schema.brand<Schema.Number, "NonNegativeInteger">,
            "CopperPieceAmount"
          >;
        }>;
      }>;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"incomplete">;
      readonly blockingHoles: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly kind: Schema.Literal<"choice">;
              readonly holeId: Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >;
              readonly source: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"draft">;
                    readonly path: Schema.Literals<
                      readonly [
                        "draft.background",
                        "draft.species",
                        "draft.speciesSize",
                        "draft.draconicAncestry",
                        "draft.languages",
                        "draft.alignment",
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unitChoice">;
                    readonly unitId: Schema.brand<
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      "UnitChoiceSourceUnitId"
                    >;
                    readonly choiceKey: Schema.Literals<
                      readonly [
                        "background_ability_score_increase",
                        "background_tool_choice",
                        "class_equipment_choice",
                        "background_equipment_choice",
                        "equipment_purchase",
                        "class_skill_proficiency_choice",
                        "class_tool_proficiency_choice",
                        "class_subclass_choice",
                        "class_feature_feat_choice",
                        "class_feature_ability_score_increase_choice",
                        "class_feature_proficiency_choice",
                        "class_feature_language_choice",
                        "chosen_prepared_spell_access",
                        "origin_feat_proficiency_choice",
                        "origin_feat_magic_initiate_cantrip_choice",
                        "origin_feat_magic_initiate_level_one_spell_choice",
                        "origin_feat_magic_initiate_spellcasting_ability_choice",
                        "species_trait_proficiency_choice",
                        "gnome_lineage",
                        "elven_lineage",
                        "fiendish_legacy",
                        "species_lineage_spellcasting_ability",
                        "species_origin_feat_choice",
                        "species_origin_feat_proficiency_choice",
                        "divine_order",
                        "primal_order",
                        "blessed_strikes",
                        "elemental_fury",
                        "elemental_affinity",
                        "paladin_fighting_style",
                        "ranger_fighting_style",
                        "hunters_prey",
                        "attack_roll_defense_choice",
                        "bard_multiclass_skill_proficiency",
                        "bard_multiclass_musical_instrument_proficiency",
                        "ranger_multiclass_skill_proficiency",
                        "rogue_multiclass_skill_proficiency",
                        "eldritch_invocations",
                        "sorcerer_metamagic_options",
                        "weapon_mastery_options",
                        "class_cantrip_choices",
                        "class_prepared_spell_choices",
                        "wizard_cantrip_choices",
                        "wizard_spellbook_choices",
                        "wizard_prepared_spell_choices",
                      ]
                    >;
                    readonly grantLevel: Schema.optionalKey<
                      Schema.brand<Schema.Finite, "CharacterClassLevel">
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"loadout">;
                    readonly equipmentUnitId: Schema.brand<
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      "LoadoutEquipmentUnitId"
                    >;
                    readonly slot: Schema.Literals<
                      readonly ["armor", "shield", "weapon"]
                    >;
                  }>,
                ]
              >;
              readonly cardinality: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"exactly">;
                    readonly count: Schema.brand<Schema.Number, "ChoiceCount">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"between">;
                    readonly min: Schema.brand<
                      Schema.brand<Schema.Number, "NonNegativeInteger">,
                      "ChoiceMinimumCount"
                    >;
                    readonly max: Schema.brand<Schema.Number, "ChoiceCount">;
                  }>,
                ]
              >;
              readonly options: Schema.$Array<
                Schema.Struct<{
                  readonly optionId: Schema.brand<
                    Schema.String,
                    "CreationChoiceOptionId"
                  >;
                  readonly unitRef: Schema.optionalKey<
                    Schema.Struct<{
                      readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                      readonly selectedOption: Schema.optionalKey<
                        Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"huntersPrey">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "woundedTargetWeaponDamage",
                                  "nearbyDifferentTargetSameWeaponAttack",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"attackRollDefense">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "opportunityAttackDisadvantage",
                                  "repeatAttackerAfterHitDisadvantage",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"classFeatureOption">;
                              readonly optionId: Schema.brand<
                                Schema.String,
                                "CreationChoiceOptionId"
                              >;
                            }>,
                          ]
                        >
                      >;
                    }>
                  >;
                }>
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"abilityScores">;
              readonly holeId: Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >;
              readonly source: Schema.Struct<{
                readonly tag: Schema.Literal<"draft">;
                readonly path: Schema.Literal<"draft.abilityScoreGeneration">;
              }>;
              readonly methods: Schema.$Array<
                Schema.Literals<
                  readonly ["standardArray", "pointBuy", "randomGeneration"]
                >
              >;
            }>,
            Schema.Struct<{
              readonly kind: Schema.Literal<"progression">;
              readonly holeId: Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >;
              readonly source: Schema.Struct<{
                readonly tag: Schema.Literal<"draft">;
                readonly path: Schema.Literal<"draft.progression.initial">;
              }>;
              readonly capabilities: Schema.Struct<{
                readonly singleClassLevelFrontiers: Schema.$Array<
                  Schema.Struct<{
                    readonly classUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly throughClassLevel: Schema.brand<
                      Schema.Finite,
                      "CharacterClassLevel"
                    >;
                  }>
                >;
                readonly firstMulticlassLevelGains: Schema.$Array<
                  Schema.Struct<{
                    readonly startingClassUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly gainedClassUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
              }>;
              readonly classes: Schema.$Array<
                Schema.Struct<{
                  readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly hitPointDie: Schema.Int;
                }>
              >;
            }>,
          ]
        >
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"invalid">;
      readonly issues: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"illegalFinalization">;
              readonly cause: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"draftIncomplete">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"conflictingSpeciesChoiceSources">;
                    readonly speciesUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"missingDraconicAncestrySource">;
                    readonly speciesUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"invalidDraconicAncestrySelection">;
                    readonly speciesUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"multipleSpeciesLineageSources">;
                    readonly speciesUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"invalidSpeciesLineageSelection">;
                    readonly traitUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"multipleSpellcastingSlotPools">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"multiplePactMagicSlotPools">;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"characterBuildProjection">;
              readonly cause: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"missingStartingClassFacts">;
                    readonly projection: Schema.Literals<
                      readonly [
                        "characterBuild",
                        "hitPoints",
                        "proficiencies",
                        "armorTraining",
                      ]
                    >;
                    readonly classUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"missingHitPointMaximumGrantSourceUnit">;
                    readonly sourceUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"rolledHitDieResultAboveHitDie">;
                    readonly classUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly hitDieResult: Schema.Number;
                    readonly hitDieSize: Schema.Number;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"constitutionModifierAtGainAboveCurrent">;
                    readonly characterLevel: Schema.Number;
                    readonly constitutionModifierAtGain: Schema.Number;
                    readonly constitutionModifier: Schema.Number;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"constitutionModifierAtGainBelowEarlier">;
                    readonly characterLevel: Schema.Number;
                    readonly constitutionModifierAtGain: Schema.Number;
                    readonly earlierCharacterLevel: Schema.Number;
                    readonly earlierConstitutionModifierAtGain: Schema.Number;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedHitPointMaximumGrant">;
                    readonly sourceUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedClassFeatureLanguage">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly languageId: Schema.String;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"duplicateClassFeatureLanguage">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly language: Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                        "Abyssal",
                        "Celestial",
                        "Deep Speech",
                        "Druidic",
                        "Infernal",
                        "Primordial",
                        "Sylvan",
                        "Thieves' Cant",
                        "Undercommon",
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"missingClassFeatureLanguageChoice">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"classFeatureLanguageChoiceCountMismatch">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly mismatch: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missing">;
                          readonly receivedCount: Schema.brand<
                            Schema.Number,
                            "NonNegativeInteger"
                          >;
                          readonly missingCount: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"extra">;
                          readonly expectedCount: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                          readonly extraCount: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedClassFeatureLanguageChoice">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly optionId: Schema.brand<
                      Schema.String,
                      "CreationChoiceOptionId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"duplicateClassFeatureLanguageChoice">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly language: Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                        "Abyssal",
                        "Celestial",
                        "Deep Speech",
                        "Druidic",
                        "Infernal",
                        "Primordial",
                        "Sylvan",
                        "Thieves' Cant",
                        "Undercommon",
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unprojectableAbilityCheckBonus">;
                    readonly featureUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly optionId: Schema.String;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedEquipmentUnitId">;
                    readonly equipmentUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedEquipmentCost">;
                    readonly equipmentUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly costGp: Schema.Number;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedStartingCurrency">;
                    readonly sourceUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly coinsGp: Schema.Number;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"currencySumOutsideCopperPieceAmountRange">;
                    readonly source: Schema.Literals<
                      readonly [
                        "startingEquipmentGrants",
                        "selectedEquipmentPurchases",
                      ]
                    >;
                    readonly components: Schema.$Array<
                      Schema.brand<
                        Schema.brand<Schema.Number, "NonNegativeInteger">,
                        "CopperPieceAmount"
                      >
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"startingCurrencyInsufficientForEquipmentPurchases">;
                    readonly availableCp: Schema.brand<
                      Schema.brand<Schema.Number, "NonNegativeInteger">,
                      "CopperPieceAmount"
                    >;
                    readonly purchaseCostCp: Schema.brand<
                      Schema.brand<Schema.Number, "NonNegativeInteger">,
                      "CopperPieceAmount"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unreadableUnit">;
                    readonly role: Schema.Literals<
                      readonly ["class", "background", "species"]
                    >;
                    readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                    readonly issues: Schema.NonEmptyArray<
                      Schema.Struct<{
                        readonly code: Schema.Literal<"unsupportedUnitKind">;
                      }>
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unknownUnit">;
                    readonly role: Schema.Literals<
                      readonly ["class", "background", "species", "feat"]
                    >;
                    readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                    readonly source: Schema.Literal<"background">;
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly excess: Schema.brand<
                      Schema.Number,
                      "PositiveInteger"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                    readonly source: Schema.Literal<"classFeature">;
                    readonly ability: Schema.Literals<
                      readonly ["str", "dex", "con", "int", "wis", "cha"]
                    >;
                    readonly maximum: Schema.brand<
                      Schema.Number,
                      "AbilityScore"
                    >;
                    readonly excess: Schema.brand<
                      Schema.Number,
                      "PositiveInteger"
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedToolProficiency">;
                    readonly source: Schema.Literals<
                      readonly ["background", "surfaceGrant"]
                    >;
                    readonly toolId: Schema.String;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"invalidChoiceOption">;
                    readonly optionId: Schema.String;
                    readonly reason: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedAbility">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateAbilities">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                          readonly field: Schema.Literal<"increase">;
                          readonly reason: Schema.Literals<
                            readonly ["nonPositive", "unsafeInteger"]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                          readonly field: Schema.Literal<"maximum">;
                          readonly reason: Schema.Literals<
                            readonly [
                              "nonPositive",
                              "unsafeInteger",
                              "maximumOutOfRange",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseEncoding">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedWeaponCategory">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedArmorCategory">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedToolProficiencyId">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidProficiencyEncoding">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedCharacterBuildToolProficiencyId">;
                        }>,
                      ]
                    >;
                  }>,
                ]
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"unsupportedFinalization">;
              readonly cause: Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedBackground">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedSpecies">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"speciesSizeMismatch">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"draconicAncestryMismatch">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedProgression">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedAbilityScoreGeneration">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedBackgroundAbilityScoreIncrease">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"manifestLanguagesMismatch">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"manifestAlignmentMismatch">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedChoices">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"selectedFeatPrerequisitesNotMet">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"duplicateMagicInitiateSpellList">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"missingSpellcastingFacts">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"preparedSpellSelectionMismatch">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"duplicateWizardSpellbookSelection">;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedEquipmentSelection">;
                  }>,
                ]
              >;
            }>,
          ]
        >
      >;
    }>,
  ]
>;
export type CreationFinalizationFact = Schema.Schema.Type<
  typeof CreationFinalizationFactSchema
>;
export declare const CharacterCreationBatchFactSchema: Schema.Union<
  readonly [
    Schema.Struct<{
      readonly tag: Schema.Literal<"accepted">;
      readonly frontier: Schema.Struct<{
        readonly holes: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"choice">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"draft">;
                      readonly path: Schema.Literals<
                        readonly [
                          "draft.background",
                          "draft.species",
                          "draft.speciesSize",
                          "draft.draconicAncestry",
                          "draft.languages",
                          "draft.alignment",
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"unitChoice">;
                      readonly unitId: Schema.brand<
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        "UnitChoiceSourceUnitId"
                      >;
                      readonly choiceKey: Schema.Literals<
                        readonly [
                          "background_ability_score_increase",
                          "background_tool_choice",
                          "class_equipment_choice",
                          "background_equipment_choice",
                          "equipment_purchase",
                          "class_skill_proficiency_choice",
                          "class_tool_proficiency_choice",
                          "class_subclass_choice",
                          "class_feature_feat_choice",
                          "class_feature_ability_score_increase_choice",
                          "class_feature_proficiency_choice",
                          "class_feature_language_choice",
                          "chosen_prepared_spell_access",
                          "origin_feat_proficiency_choice",
                          "origin_feat_magic_initiate_cantrip_choice",
                          "origin_feat_magic_initiate_level_one_spell_choice",
                          "origin_feat_magic_initiate_spellcasting_ability_choice",
                          "species_trait_proficiency_choice",
                          "gnome_lineage",
                          "elven_lineage",
                          "fiendish_legacy",
                          "species_lineage_spellcasting_ability",
                          "species_origin_feat_choice",
                          "species_origin_feat_proficiency_choice",
                          "divine_order",
                          "primal_order",
                          "blessed_strikes",
                          "elemental_fury",
                          "elemental_affinity",
                          "paladin_fighting_style",
                          "ranger_fighting_style",
                          "hunters_prey",
                          "attack_roll_defense_choice",
                          "bard_multiclass_skill_proficiency",
                          "bard_multiclass_musical_instrument_proficiency",
                          "ranger_multiclass_skill_proficiency",
                          "rogue_multiclass_skill_proficiency",
                          "eldritch_invocations",
                          "sorcerer_metamagic_options",
                          "weapon_mastery_options",
                          "class_cantrip_choices",
                          "class_prepared_spell_choices",
                          "wizard_cantrip_choices",
                          "wizard_spellbook_choices",
                          "wizard_prepared_spell_choices",
                        ]
                      >;
                      readonly grantLevel: Schema.optionalKey<
                        Schema.brand<Schema.Finite, "CharacterClassLevel">
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"loadout">;
                      readonly equipmentUnitId: Schema.brand<
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        "LoadoutEquipmentUnitId"
                      >;
                      readonly slot: Schema.Literals<
                        readonly ["armor", "shield", "weapon"]
                      >;
                    }>,
                  ]
                >;
                readonly cardinality: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"exactly">;
                      readonly count: Schema.brand<
                        Schema.Number,
                        "ChoiceCount"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"between">;
                      readonly min: Schema.brand<
                        Schema.brand<Schema.Number, "NonNegativeInteger">,
                        "ChoiceMinimumCount"
                      >;
                      readonly max: Schema.brand<Schema.Number, "ChoiceCount">;
                    }>,
                  ]
                >;
                readonly options: Schema.$Array<
                  Schema.Struct<{
                    readonly optionId: Schema.brand<
                      Schema.String,
                      "CreationChoiceOptionId"
                    >;
                    readonly unitRef: Schema.optionalKey<
                      Schema.Struct<{
                        readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                        readonly selectedOption: Schema.optionalKey<
                          Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"huntersPrey">;
                                readonly selection: Schema.Literals<
                                  readonly [
                                    "woundedTargetWeaponDamage",
                                    "nearbyDifferentTargetSameWeaponAttack",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"attackRollDefense">;
                                readonly selection: Schema.Literals<
                                  readonly [
                                    "opportunityAttackDisadvantage",
                                    "repeatAttackerAfterHitDisadvantage",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"classFeatureOption">;
                                readonly optionId: Schema.brand<
                                  Schema.String,
                                  "CreationChoiceOptionId"
                                >;
                              }>,
                            ]
                          >
                        >;
                      }>
                    >;
                  }>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"abilityScores">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Struct<{
                  readonly tag: Schema.Literal<"draft">;
                  readonly path: Schema.Literal<"draft.abilityScoreGeneration">;
                }>;
                readonly methods: Schema.$Array<
                  Schema.Literals<
                    readonly ["standardArray", "pointBuy", "randomGeneration"]
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"progression">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Struct<{
                  readonly tag: Schema.Literal<"draft">;
                  readonly path: Schema.Literal<"draft.progression.initial">;
                }>;
                readonly capabilities: Schema.Struct<{
                  readonly singleClassLevelFrontiers: Schema.$Array<
                    Schema.Struct<{
                      readonly classUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly throughClassLevel: Schema.brand<
                        Schema.Finite,
                        "CharacterClassLevel"
                      >;
                    }>
                  >;
                  readonly firstMulticlassLevelGains: Schema.$Array<
                    Schema.Struct<{
                      readonly startingClassUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly gainedClassUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                    }>
                  >;
                }>;
                readonly classes: Schema.$Array<
                  Schema.Struct<{
                    readonly classUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly hitPointDie: Schema.Int;
                  }>
                >;
              }>,
            ]
          >
        >;
      }>;
      readonly finalization: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"ready">;
            readonly build: Schema.Struct<{
              readonly progression: Schema.Struct<{
                readonly startingClass: Schema.brand<
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  "ClassUnitId"
                >;
                readonly advancements: Schema.$Array<
                  Schema.Struct<{
                    readonly classUnitId: Schema.brand<
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      "ClassUnitId"
                    >;
                    readonly hitPointRule: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"fixedHigherLevelGain">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"rolledHigherLevelGain">;
                          readonly hitDieResult: Schema.brand<
                            Schema.brand<Schema.Number, "PositiveInteger">,
                            "DieRollResult"
                          >;
                        }>,
                      ]
                    >;
                    readonly constitutionModifierAtGain: Schema.Number;
                  }>
                >;
              }>;
              readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly speciesSize: Schema.optionalKey<
                Schema.Literals<readonly ["medium", "small"]>
              >;
              readonly speciesChoiceFacts: Schema.optionalKey<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly draconicAncestry: Schema.Struct<{
                        readonly kind: Schema.Literal<"draconicAncestry">;
                        readonly ancestorId: Schema.brand<
                          Schema.String,
                          "CharacterDraconicAncestrySelection"
                        >;
                      }>;
                    }>,
                    Schema.Struct<{
                      readonly speciesLineage: Schema.Struct<{
                        readonly kind: Schema.Literal<"speciesLineage">;
                        readonly lineageId: Schema.Literals<
                          readonly [
                            "forest_gnome",
                            "rock_gnome",
                            "drow",
                            "high_elf",
                            "wood_elf",
                            "abyssal",
                            "chthonic",
                            "infernal",
                          ]
                        >;
                        readonly spellcastingAbility: Schema.Literals<
                          readonly ["int", "wis", "cha"]
                        >;
                      }>;
                    }>,
                  ]
                >
              >;
              readonly originLanguages: Schema.refine<
                import("@dnd/shared/game-facts").CharacterStartingLanguages,
                Schema.Tuple<
                  readonly [
                    Schema.Literal<"Common">,
                    Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                      ]
                    >,
                    Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                      ]
                    >,
                  ]
                >
              >;
              readonly classFeatureLanguages: Schema.$Array<
                Schema.Struct<{
                  readonly kind: Schema.Literals<
                    readonly [
                      "classFeatureLanguageGrant",
                      "classFeatureLanguageChoice",
                    ]
                  >;
                  readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly language: Schema.Literals<
                    readonly [
                      "Common",
                      "Common Sign Language",
                      "Draconic",
                      "Dwarvish",
                      "Elvish",
                      "Giant",
                      "Gnomish",
                      "Goblin",
                      "Halfling",
                      "Orc",
                      "Abyssal",
                      "Celestial",
                      "Deep Speech",
                      "Druidic",
                      "Infernal",
                      "Primordial",
                      "Sylvan",
                      "Thieves' Cant",
                      "Undercommon",
                    ]
                  >;
                }>
              >;
              readonly alignment: Schema.Struct<{
                readonly order: Schema.Literals<
                  readonly ["lawful", "neutral", "chaotic"]
                >;
                readonly morality: Schema.Literals<
                  readonly ["good", "neutral", "evil"]
                >;
              }>;
              readonly abilityScores: Schema.Struct<{
                readonly str: Schema.brand<Schema.Number, "AbilityScore">;
                readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
                readonly con: Schema.brand<Schema.Number, "AbilityScore">;
                readonly int: Schema.brand<Schema.Number, "AbilityScore">;
                readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
                readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
              }>;
              readonly proficiencyChoices: Schema.$Array<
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
                      readonly kind: Schema.Literal<"skill_expertise">;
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
                      readonly toolId: Schema.brand<
                        Schema.String,
                        "ToolProficiencyId"
                      >;
                    }>,
                  ]
                >
              >;
              readonly features: Schema.$Array<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedPreparedSpellAccess">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.Tuple<
                        readonly [
                          Schema.brand<Schema.Trimmed, "UnitId">,
                          Schema.brand<Schema.Trimmed, "UnitId">,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedClassChoice">;
                      readonly selectedFromGrantLevel: Schema.optionalKey<
                        Schema.brand<Schema.Finite, "CharacterClassLevel">
                      >;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                      readonly selectedOption: Schema.optionalKey<
                        Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"huntersPrey">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "woundedTargetWeaponDamage",
                                  "nearbyDifferentTargetSameWeaponAttack",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"attackRollDefense">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "opportunityAttackDisadvantage",
                                  "repeatAttackerAfterHitDisadvantage",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"classFeatureOption">;
                              readonly optionId: Schema.brand<
                                Schema.String,
                                "CreationChoiceOptionId"
                              >;
                            }>,
                          ]
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedEldritchInvocation">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly selection: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"nonRepeatable">;
                            readonly invocationId: Schema.brand<
                              Schema.String,
                              "EldritchInvocationId"
                            >;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"repeatable">;
                            readonly invocationId: Schema.brand<
                              Schema.String,
                              "EldritchInvocationId"
                            >;
                            readonly repeatableChoice: Schema.Union<
                              readonly [
                                Schema.Struct<{
                                  readonly kind: Schema.Literal<"knownWarlockCantrip">;
                                  readonly cantripId: Schema.brand<
                                    Schema.Trimmed,
                                    "UnitId"
                                  >;
                                }>,
                                Schema.Struct<{
                                  readonly kind: Schema.Literal<"originFeat">;
                                  readonly featUnitId: Schema.brand<
                                    Schema.Trimmed,
                                    "UnitId"
                                  >;
                                }>,
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedSorcererMetamagicOption">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly optionId: Schema.brand<
                        Schema.String,
                        "SorcererMetamagicOptionId"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheckBonus">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly skills: Schema.$Array<
                        Schema.Literals<
                          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/shared/game-facts").SurfaceSkill
                          >
                        >
                      >;
                      readonly bonus: Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityModifier">;
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly minimum: Schema.Number;
                      }>;
                    }>,
                  ]
                >
              >;
              readonly spellcasting: Schema.optionalKey<
                Schema.Struct<{
                  readonly sources: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly sourceUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellcastingAbility: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly cantrips: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly spellbook: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly preparedSpells: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly spellcastingFocuses: Schema.$Array<
                        Schema.Literals<
                          readonly [
                            "arcane_focus",
                            "druidic_focus",
                            "holy_symbol",
                            "musical_instrument",
                            "book_of_shadows",
                            "spellbook",
                          ]
                        >
                      >;
                      readonly bookOfShadows: Schema.optionalKey<
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"bookOfShadows">;
                          readonly cantrips: Schema.Tuple<
                            readonly [
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                            ]
                          >;
                          readonly ritualSpells: Schema.Tuple<
                            readonly [
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                            ]
                          >;
                          readonly spellcastingFocus: Schema.Literal<"book_of_shadows">;
                        }>
                      >;
                    }>
                  >;
                  readonly slotPools: Schema.Struct<{
                    readonly spellcasting: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"spellcasting">;
                        readonly slots: Schema.$Array<
                          Schema.Struct<{
                            readonly spellLevel: Schema.Number;
                            readonly count: Schema.Number;
                          }>
                        >;
                      }>
                    >;
                    readonly pactMagic: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"pactMagic">;
                        readonly slotLevel: Schema.Number;
                        readonly count: Schema.Number;
                      }>
                    >;
                  }>;
                }>
              >;
              readonly magicInitiateSpellAccesses: Schema.$Array<
                Schema.Struct<{
                  readonly featUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly spellcastingAbility: Schema.Literals<
                    readonly ["int", "wis", "cha"]
                  >;
                  readonly cantrips: Schema.Tuple<
                    readonly [
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      Schema.brand<Schema.Trimmed, "UnitId">,
                    ]
                  >;
                  readonly levelOneSpell: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
              readonly equipment: Schema.Struct<{
                readonly owned: Schema.$Array<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"itemInstance">;
                        readonly instanceId: Schema.brand<
                          Schema.Trimmed,
                          "OwnedItemInstanceId"
                        >;
                        readonly definitionId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly remaining: Schema.brand<
                          Schema.Number,
                          "ResourceCount"
                        >;
                        readonly dawnRecharge: Schema.optionalKey<
                          Schema.Struct<{
                            readonly poolId: Schema.brand<
                              Schema.Trimmed,
                              "ItemChargePoolId"
                            >;
                            readonly consumedOccurrenceIds: Schema.NonEmptyArray<
                              Schema.brand<Schema.Trimmed, "DawnOccurrenceId">
                            >;
                          }>
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"catalogItem">;
                        readonly itemId: Schema.brand<
                          Schema.refine<
                            | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                            Schema.String
                          >,
                          "CharacterEquipmentItemId"
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"authoredCatalogItem">;
                        readonly itemId: Schema.brand<
                          Schema.refine<
                            | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                            Schema.String
                          >,
                          "CharacterEquipmentItemId"
                        >;
                        readonly authoredItemId: Schema.NonEmptyString;
                        readonly spellcastingFocusKind: Schema.Literals<
                          readonly ["arcane"]
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"authoredStartingItem">;
                        readonly itemName: Schema.NonEmptyString;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"selectedToolItem">;
                        readonly toolProficiencyId: Schema.brand<
                          Schema.Literals<
                            readonly [
                              "alchemists_supplies",
                              "brewers_supplies",
                              "calligraphers_supplies",
                              "carpenters_tools",
                              "cartographers_tools",
                              "cobblers_tools",
                              "cooks_utensils",
                              "glassblowers_tools",
                              "jewelers_tools",
                              "leatherworkers_tools",
                              "masons_tools",
                              "painters_supplies",
                              "potters_tools",
                              "smiths_tools",
                              "tinkers_tools",
                              "weavers_tools",
                              "woodcarvers_tools",
                              "tool_dice_set",
                              "tool_dragonchess_set",
                              "tool_playing_card_set",
                              "tool_three_dragon_ante_set",
                              "tool_bagpipes",
                              "tool_drum",
                              "tool_dulcimer",
                              "tool_flute",
                              "tool_horn",
                              "tool_lute",
                              "tool_lyre",
                              "tool_pan_flute",
                              "tool_shawm",
                              "tool_viol",
                              "disguise_kit",
                              "forgery_kit",
                              "herbalism_kit",
                              "navigators_tools",
                              "poisoners_kit",
                              "thieves_tools",
                            ]
                          >,
                          "ToolProficiencyId"
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                    ]
                  >
                >;
                readonly loadout: Schema.Struct<{
                  readonly heldItem: Schema.optionalKey<
                    Schema.Struct<{
                      readonly instanceId: Schema.brand<
                        Schema.Trimmed,
                        "OwnedItemInstanceId"
                      >;
                      readonly hand: Schema.Literals<
                        readonly ["left", "right"]
                      >;
                    }>
                  >;
                  readonly armor: Schema.optionalKey<
                    Schema.brand<
                      Schema.refine<
                        `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                        Schema.String
                      >,
                      "CharacterEquipmentItemId"
                    >
                  >;
                  readonly shield: Schema.optionalKey<
                    Schema.brand<
                      Schema.refine<
                        `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                        Schema.String
                      >,
                      "CharacterEquipmentItemId"
                    >
                  >;
                  readonly weapon: Schema.optionalKey<
                    Schema.Struct<{
                      readonly itemId: Schema.brand<
                        Schema.refine<
                          `main:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                          Schema.String
                        >,
                        "CharacterEquipmentItemId"
                      >;
                      readonly grip: Schema.Literals<
                        readonly ["one_handed", "two_handed"]
                      >;
                    }>
                  >;
                  readonly offHandWeapon: Schema.optionalKey<
                    Schema.Struct<{
                      readonly itemId: Schema.brand<
                        Schema.refine<
                          `off:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                          Schema.String
                        >,
                        "CharacterEquipmentItemId"
                      >;
                    }>
                  >;
                }>;
                readonly startingEquipmentCurrencyRemainderCp: Schema.brand<
                  Schema.brand<Schema.Number, "NonNegativeInteger">,
                  "CopperPieceAmount"
                >;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"incomplete">;
            readonly blockingHoleIds: Schema.NonEmptyArray<
              Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalid">;
            readonly issues: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"illegalFinalization">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"draftIncomplete">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"conflictingSpeciesChoiceSources">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingDraconicAncestrySource">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidDraconicAncestrySelection">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multipleSpeciesLineageSources">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidSpeciesLineageSelection">;
                          readonly traitUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multipleSpellcastingSlotPools">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multiplePactMagicSlotPools">;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"characterBuildProjection">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingStartingClassFacts">;
                          readonly projection: Schema.Literals<
                            readonly [
                              "characterBuild",
                              "hitPoints",
                              "proficiencies",
                              "armorTraining",
                            ]
                          >;
                          readonly classUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingHitPointMaximumGrantSourceUnit">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"rolledHitDieResultAboveHitDie">;
                          readonly classUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly hitDieResult: Schema.Number;
                          readonly hitDieSize: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"constitutionModifierAtGainAboveCurrent">;
                          readonly characterLevel: Schema.Number;
                          readonly constitutionModifierAtGain: Schema.Number;
                          readonly constitutionModifier: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"constitutionModifierAtGainBelowEarlier">;
                          readonly characterLevel: Schema.Number;
                          readonly constitutionModifierAtGain: Schema.Number;
                          readonly earlierCharacterLevel: Schema.Number;
                          readonly earlierConstitutionModifierAtGain: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedHitPointMaximumGrant">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedClassFeatureLanguage">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly languageId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateClassFeatureLanguage">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly language: Schema.Literals<
                            readonly [
                              "Common",
                              "Common Sign Language",
                              "Draconic",
                              "Dwarvish",
                              "Elvish",
                              "Giant",
                              "Gnomish",
                              "Goblin",
                              "Halfling",
                              "Orc",
                              "Abyssal",
                              "Celestial",
                              "Deep Speech",
                              "Druidic",
                              "Infernal",
                              "Primordial",
                              "Sylvan",
                              "Thieves' Cant",
                              "Undercommon",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"classFeatureLanguageChoiceCountMismatch">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly mismatch: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"missing">;
                                readonly receivedCount: Schema.brand<
                                  Schema.Number,
                                  "NonNegativeInteger"
                                >;
                                readonly missingCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"extra">;
                                readonly expectedCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                                readonly extraCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                              }>,
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly optionId: Schema.brand<
                            Schema.String,
                            "CreationChoiceOptionId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly language: Schema.Literals<
                            readonly [
                              "Common",
                              "Common Sign Language",
                              "Draconic",
                              "Dwarvish",
                              "Elvish",
                              "Giant",
                              "Gnomish",
                              "Goblin",
                              "Halfling",
                              "Orc",
                              "Abyssal",
                              "Celestial",
                              "Deep Speech",
                              "Druidic",
                              "Infernal",
                              "Primordial",
                              "Sylvan",
                              "Thieves' Cant",
                              "Undercommon",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unprojectableAbilityCheckBonus">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly optionId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentUnitId">;
                          readonly equipmentUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentCost">;
                          readonly equipmentUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly costGp: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedStartingCurrency">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly coinsGp: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"currencySumOutsideCopperPieceAmountRange">;
                          readonly source: Schema.Literals<
                            readonly [
                              "startingEquipmentGrants",
                              "selectedEquipmentPurchases",
                            ]
                          >;
                          readonly components: Schema.$Array<
                            Schema.brand<
                              Schema.brand<Schema.Number, "NonNegativeInteger">,
                              "CopperPieceAmount"
                            >
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"startingCurrencyInsufficientForEquipmentPurchases">;
                          readonly availableCp: Schema.brand<
                            Schema.brand<Schema.Number, "NonNegativeInteger">,
                            "CopperPieceAmount"
                          >;
                          readonly purchaseCostCp: Schema.brand<
                            Schema.brand<Schema.Number, "NonNegativeInteger">,
                            "CopperPieceAmount"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unreadableUnit">;
                          readonly role: Schema.Literals<
                            readonly ["class", "background", "species"]
                          >;
                          readonly unitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly issues: Schema.NonEmptyArray<
                            Schema.Struct<{
                              readonly code: Schema.Literal<"unsupportedUnitKind">;
                            }>
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unknownUnit">;
                          readonly role: Schema.Literals<
                            readonly ["class", "background", "species", "feat"]
                          >;
                          readonly unitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                          readonly source: Schema.Literal<"background">;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                          readonly excess: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                          readonly source: Schema.Literal<"classFeature">;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                          readonly maximum: Schema.brand<
                            Schema.Number,
                            "AbilityScore"
                          >;
                          readonly excess: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedToolProficiency">;
                          readonly source: Schema.Literals<
                            readonly ["background", "surfaceGrant"]
                          >;
                          readonly toolId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidChoiceOption">;
                          readonly optionId: Schema.String;
                          readonly reason: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedAbility">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"duplicateAbilities">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                                readonly field: Schema.Literal<"increase">;
                                readonly reason: Schema.Literals<
                                  readonly ["nonPositive", "unsafeInteger"]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                                readonly field: Schema.Literal<"maximum">;
                                readonly reason: Schema.Literals<
                                  readonly [
                                    "nonPositive",
                                    "unsafeInteger",
                                    "maximumOutOfRange",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseEncoding">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedWeaponCategory">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedArmorCategory">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedToolProficiencyId">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidProficiencyEncoding">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedCharacterBuildToolProficiencyId">;
                              }>,
                            ]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedFinalization">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedBackground">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedSpecies">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"speciesSizeMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"draconicAncestryMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedProgression">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedAbilityScoreGeneration">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedBackgroundAbilityScoreIncrease">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"manifestLanguagesMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"manifestAlignmentMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedChoices">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"selectedFeatPrerequisitesNotMet">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateMagicInitiateSpellList">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingSpellcastingFacts">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"preparedSpellSelectionMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateWizardSpellbookSelection">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentSelection">;
                        }>,
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
    Schema.Struct<{
      readonly tag: Schema.Literal<"rejected">;
      readonly frontier: Schema.Struct<{
        readonly holes: Schema.$Array<
          Schema.Union<
            readonly [
              Schema.Struct<{
                readonly kind: Schema.Literal<"choice">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"draft">;
                      readonly path: Schema.Literals<
                        readonly [
                          "draft.background",
                          "draft.species",
                          "draft.speciesSize",
                          "draft.draconicAncestry",
                          "draft.languages",
                          "draft.alignment",
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"unitChoice">;
                      readonly unitId: Schema.brand<
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        "UnitChoiceSourceUnitId"
                      >;
                      readonly choiceKey: Schema.Literals<
                        readonly [
                          "background_ability_score_increase",
                          "background_tool_choice",
                          "class_equipment_choice",
                          "background_equipment_choice",
                          "equipment_purchase",
                          "class_skill_proficiency_choice",
                          "class_tool_proficiency_choice",
                          "class_subclass_choice",
                          "class_feature_feat_choice",
                          "class_feature_ability_score_increase_choice",
                          "class_feature_proficiency_choice",
                          "class_feature_language_choice",
                          "chosen_prepared_spell_access",
                          "origin_feat_proficiency_choice",
                          "origin_feat_magic_initiate_cantrip_choice",
                          "origin_feat_magic_initiate_level_one_spell_choice",
                          "origin_feat_magic_initiate_spellcasting_ability_choice",
                          "species_trait_proficiency_choice",
                          "gnome_lineage",
                          "elven_lineage",
                          "fiendish_legacy",
                          "species_lineage_spellcasting_ability",
                          "species_origin_feat_choice",
                          "species_origin_feat_proficiency_choice",
                          "divine_order",
                          "primal_order",
                          "blessed_strikes",
                          "elemental_fury",
                          "elemental_affinity",
                          "paladin_fighting_style",
                          "ranger_fighting_style",
                          "hunters_prey",
                          "attack_roll_defense_choice",
                          "bard_multiclass_skill_proficiency",
                          "bard_multiclass_musical_instrument_proficiency",
                          "ranger_multiclass_skill_proficiency",
                          "rogue_multiclass_skill_proficiency",
                          "eldritch_invocations",
                          "sorcerer_metamagic_options",
                          "weapon_mastery_options",
                          "class_cantrip_choices",
                          "class_prepared_spell_choices",
                          "wizard_cantrip_choices",
                          "wizard_spellbook_choices",
                          "wizard_prepared_spell_choices",
                        ]
                      >;
                      readonly grantLevel: Schema.optionalKey<
                        Schema.brand<Schema.Finite, "CharacterClassLevel">
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"loadout">;
                      readonly equipmentUnitId: Schema.brand<
                        Schema.brand<Schema.Trimmed, "UnitId">,
                        "LoadoutEquipmentUnitId"
                      >;
                      readonly slot: Schema.Literals<
                        readonly ["armor", "shield", "weapon"]
                      >;
                    }>,
                  ]
                >;
                readonly cardinality: Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"exactly">;
                      readonly count: Schema.brand<
                        Schema.Number,
                        "ChoiceCount"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly tag: Schema.Literal<"between">;
                      readonly min: Schema.brand<
                        Schema.brand<Schema.Number, "NonNegativeInteger">,
                        "ChoiceMinimumCount"
                      >;
                      readonly max: Schema.brand<Schema.Number, "ChoiceCount">;
                    }>,
                  ]
                >;
                readonly options: Schema.$Array<
                  Schema.Struct<{
                    readonly optionId: Schema.brand<
                      Schema.String,
                      "CreationChoiceOptionId"
                    >;
                    readonly unitRef: Schema.optionalKey<
                      Schema.Struct<{
                        readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                        readonly selectedOption: Schema.optionalKey<
                          Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"huntersPrey">;
                                readonly selection: Schema.Literals<
                                  readonly [
                                    "woundedTargetWeaponDamage",
                                    "nearbyDifferentTargetSameWeaponAttack",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"attackRollDefense">;
                                readonly selection: Schema.Literals<
                                  readonly [
                                    "opportunityAttackDisadvantage",
                                    "repeatAttackerAfterHitDisadvantage",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly kind: Schema.Literal<"classFeatureOption">;
                                readonly optionId: Schema.brand<
                                  Schema.String,
                                  "CreationChoiceOptionId"
                                >;
                              }>,
                            ]
                          >
                        >;
                      }>
                    >;
                  }>
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"abilityScores">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Struct<{
                  readonly tag: Schema.Literal<"draft">;
                  readonly path: Schema.Literal<"draft.abilityScoreGeneration">;
                }>;
                readonly methods: Schema.$Array<
                  Schema.Literals<
                    readonly ["standardArray", "pointBuy", "randomGeneration"]
                  >
                >;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"progression">;
                readonly holeId: Schema.brand<
                  Schema.refine<CreationHoleIdText, Schema.String>,
                  "CreationHoleId"
                >;
                readonly source: Schema.Struct<{
                  readonly tag: Schema.Literal<"draft">;
                  readonly path: Schema.Literal<"draft.progression.initial">;
                }>;
                readonly capabilities: Schema.Struct<{
                  readonly singleClassLevelFrontiers: Schema.$Array<
                    Schema.Struct<{
                      readonly classUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly throughClassLevel: Schema.brand<
                        Schema.Finite,
                        "CharacterClassLevel"
                      >;
                    }>
                  >;
                  readonly firstMulticlassLevelGains: Schema.$Array<
                    Schema.Struct<{
                      readonly startingClassUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly gainedClassUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                    }>
                  >;
                }>;
                readonly classes: Schema.$Array<
                  Schema.Struct<{
                    readonly classUnitId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly hitPointDie: Schema.Int;
                  }>
                >;
              }>,
            ]
          >
        >;
      }>;
      readonly issues: Schema.NonEmptyArray<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"illegalFill">;
              readonly holeId: Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >;
              readonly fillIndex: Schema.brand<
                Schema.brand<Schema.Number, "Index">,
                "FillIndex"
              >;
              readonly code: Schema.Literals<
                readonly [
                  "unknownHole",
                  "duplicateFill",
                  "wrongFillKind",
                  "invalidChoice",
                  "invalidAbilityScores",
                  "invalidClassReference",
                  "unsupportedClassPath",
                  "rolledHitDieResultAboveHitDie",
                  "tooFewChoices",
                  "tooManyChoices",
                  "unsupportedChoice",
                ]
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"illegalBatch">;
              readonly code: Schema.Literals<readonly ["staleRevision"]>;
            }>,
          ]
        >
      >;
      readonly finalization: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"ready">;
            readonly build: Schema.Struct<{
              readonly progression: Schema.Struct<{
                readonly startingClass: Schema.brand<
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  "ClassUnitId"
                >;
                readonly advancements: Schema.$Array<
                  Schema.Struct<{
                    readonly classUnitId: Schema.brand<
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      "ClassUnitId"
                    >;
                    readonly hitPointRule: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"fixedHigherLevelGain">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"rolledHigherLevelGain">;
                          readonly hitDieResult: Schema.brand<
                            Schema.brand<Schema.Number, "PositiveInteger">,
                            "DieRollResult"
                          >;
                        }>,
                      ]
                    >;
                    readonly constitutionModifierAtGain: Schema.Number;
                  }>
                >;
              }>;
              readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly speciesSize: Schema.optionalKey<
                Schema.Literals<readonly ["medium", "small"]>
              >;
              readonly speciesChoiceFacts: Schema.optionalKey<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly draconicAncestry: Schema.Struct<{
                        readonly kind: Schema.Literal<"draconicAncestry">;
                        readonly ancestorId: Schema.brand<
                          Schema.String,
                          "CharacterDraconicAncestrySelection"
                        >;
                      }>;
                    }>,
                    Schema.Struct<{
                      readonly speciesLineage: Schema.Struct<{
                        readonly kind: Schema.Literal<"speciesLineage">;
                        readonly lineageId: Schema.Literals<
                          readonly [
                            "forest_gnome",
                            "rock_gnome",
                            "drow",
                            "high_elf",
                            "wood_elf",
                            "abyssal",
                            "chthonic",
                            "infernal",
                          ]
                        >;
                        readonly spellcastingAbility: Schema.Literals<
                          readonly ["int", "wis", "cha"]
                        >;
                      }>;
                    }>,
                  ]
                >
              >;
              readonly originLanguages: Schema.refine<
                import("@dnd/shared/game-facts").CharacterStartingLanguages,
                Schema.Tuple<
                  readonly [
                    Schema.Literal<"Common">,
                    Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                      ]
                    >,
                    Schema.Literals<
                      readonly [
                        "Common",
                        "Common Sign Language",
                        "Draconic",
                        "Dwarvish",
                        "Elvish",
                        "Giant",
                        "Gnomish",
                        "Goblin",
                        "Halfling",
                        "Orc",
                      ]
                    >,
                  ]
                >
              >;
              readonly classFeatureLanguages: Schema.$Array<
                Schema.Struct<{
                  readonly kind: Schema.Literals<
                    readonly [
                      "classFeatureLanguageGrant",
                      "classFeatureLanguageChoice",
                    ]
                  >;
                  readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly language: Schema.Literals<
                    readonly [
                      "Common",
                      "Common Sign Language",
                      "Draconic",
                      "Dwarvish",
                      "Elvish",
                      "Giant",
                      "Gnomish",
                      "Goblin",
                      "Halfling",
                      "Orc",
                      "Abyssal",
                      "Celestial",
                      "Deep Speech",
                      "Druidic",
                      "Infernal",
                      "Primordial",
                      "Sylvan",
                      "Thieves' Cant",
                      "Undercommon",
                    ]
                  >;
                }>
              >;
              readonly alignment: Schema.Struct<{
                readonly order: Schema.Literals<
                  readonly ["lawful", "neutral", "chaotic"]
                >;
                readonly morality: Schema.Literals<
                  readonly ["good", "neutral", "evil"]
                >;
              }>;
              readonly abilityScores: Schema.Struct<{
                readonly str: Schema.brand<Schema.Number, "AbilityScore">;
                readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
                readonly con: Schema.brand<Schema.Number, "AbilityScore">;
                readonly int: Schema.brand<Schema.Number, "AbilityScore">;
                readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
                readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
              }>;
              readonly proficiencyChoices: Schema.$Array<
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
                      readonly kind: Schema.Literal<"skill_expertise">;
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
                      readonly toolId: Schema.brand<
                        Schema.String,
                        "ToolProficiencyId"
                      >;
                    }>,
                  ]
                >
              >;
              readonly features: Schema.$Array<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedPreparedSpellAccess">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.Tuple<
                        readonly [
                          Schema.brand<Schema.Trimmed, "UnitId">,
                          Schema.brand<Schema.Trimmed, "UnitId">,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedClassChoice">;
                      readonly selectedFromGrantLevel: Schema.optionalKey<
                        Schema.brand<Schema.Finite, "CharacterClassLevel">
                      >;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly unitId: Schema.brand<Schema.Trimmed, "UnitId">;
                      readonly selectedOption: Schema.optionalKey<
                        Schema.Union<
                          readonly [
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"huntersPrey">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "woundedTargetWeaponDamage",
                                  "nearbyDifferentTargetSameWeaponAttack",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"attackRollDefense">;
                              readonly selection: Schema.Literals<
                                readonly [
                                  "opportunityAttackDisadvantage",
                                  "repeatAttackerAfterHitDisadvantage",
                                ]
                              >;
                            }>,
                            Schema.Struct<{
                              readonly kind: Schema.Literal<"classFeatureOption">;
                              readonly optionId: Schema.brand<
                                Schema.String,
                                "CreationChoiceOptionId"
                              >;
                            }>,
                          ]
                        >
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedEldritchInvocation">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly selection: Schema.Union<
                        readonly [
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"nonRepeatable">;
                            readonly invocationId: Schema.brand<
                              Schema.String,
                              "EldritchInvocationId"
                            >;
                          }>,
                          Schema.Struct<{
                            readonly kind: Schema.Literal<"repeatable">;
                            readonly invocationId: Schema.brand<
                              Schema.String,
                              "EldritchInvocationId"
                            >;
                            readonly repeatableChoice: Schema.Union<
                              readonly [
                                Schema.Struct<{
                                  readonly kind: Schema.Literal<"knownWarlockCantrip">;
                                  readonly cantripId: Schema.brand<
                                    Schema.Trimmed,
                                    "UnitId"
                                  >;
                                }>,
                                Schema.Struct<{
                                  readonly kind: Schema.Literal<"originFeat">;
                                  readonly featUnitId: Schema.brand<
                                    Schema.Trimmed,
                                    "UnitId"
                                  >;
                                }>,
                              ]
                            >;
                          }>,
                        ]
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"selectedSorcererMetamagicOption">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly optionId: Schema.brand<
                        Schema.String,
                        "SorcererMetamagicOptionId"
                      >;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"abilityCheckBonus">;
                      readonly selectedFromUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly ability: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly skills: Schema.$Array<
                        Schema.Literals<
                          import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
                            import("@dnd/shared/game-facts").SurfaceSkill
                          >
                        >
                      >;
                      readonly bonus: Schema.Struct<{
                        readonly kind: Schema.Literal<"abilityModifier">;
                        readonly ability: Schema.Literals<
                          readonly ["str", "dex", "con", "int", "wis", "cha"]
                        >;
                        readonly minimum: Schema.Number;
                      }>;
                    }>,
                  ]
                >
              >;
              readonly spellcasting: Schema.optionalKey<
                Schema.Struct<{
                  readonly sources: Schema.NonEmptyArray<
                    Schema.Struct<{
                      readonly sourceUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellcastingAbility: Schema.Literals<
                        readonly ["str", "dex", "con", "int", "wis", "cha"]
                      >;
                      readonly cantrips: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly spellbook: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly preparedSpells: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                      readonly spellcastingFocuses: Schema.$Array<
                        Schema.Literals<
                          readonly [
                            "arcane_focus",
                            "druidic_focus",
                            "holy_symbol",
                            "musical_instrument",
                            "book_of_shadows",
                            "spellbook",
                          ]
                        >
                      >;
                      readonly bookOfShadows: Schema.optionalKey<
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"bookOfShadows">;
                          readonly cantrips: Schema.Tuple<
                            readonly [
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                            ]
                          >;
                          readonly ritualSpells: Schema.Tuple<
                            readonly [
                              Schema.brand<Schema.Trimmed, "UnitId">,
                              Schema.brand<Schema.Trimmed, "UnitId">,
                            ]
                          >;
                          readonly spellcastingFocus: Schema.Literal<"book_of_shadows">;
                        }>
                      >;
                    }>
                  >;
                  readonly slotPools: Schema.Struct<{
                    readonly spellcasting: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"spellcasting">;
                        readonly slots: Schema.$Array<
                          Schema.Struct<{
                            readonly spellLevel: Schema.Number;
                            readonly count: Schema.Number;
                          }>
                        >;
                      }>
                    >;
                    readonly pactMagic: Schema.optionalKey<
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"pactMagic">;
                        readonly slotLevel: Schema.Number;
                        readonly count: Schema.Number;
                      }>
                    >;
                  }>;
                }>
              >;
              readonly magicInitiateSpellAccesses: Schema.$Array<
                Schema.Struct<{
                  readonly featUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                  readonly spellcastingAbility: Schema.Literals<
                    readonly ["int", "wis", "cha"]
                  >;
                  readonly cantrips: Schema.Tuple<
                    readonly [
                      Schema.brand<Schema.Trimmed, "UnitId">,
                      Schema.brand<Schema.Trimmed, "UnitId">,
                    ]
                  >;
                  readonly levelOneSpell: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
              readonly equipment: Schema.Struct<{
                readonly owned: Schema.$Array<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"itemInstance">;
                        readonly instanceId: Schema.brand<
                          Schema.Trimmed,
                          "OwnedItemInstanceId"
                        >;
                        readonly definitionId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly remaining: Schema.brand<
                          Schema.Number,
                          "ResourceCount"
                        >;
                        readonly dawnRecharge: Schema.optionalKey<
                          Schema.Struct<{
                            readonly poolId: Schema.brand<
                              Schema.Trimmed,
                              "ItemChargePoolId"
                            >;
                            readonly consumedOccurrenceIds: Schema.NonEmptyArray<
                              Schema.brand<Schema.Trimmed, "DawnOccurrenceId">
                            >;
                          }>
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"catalogItem">;
                        readonly itemId: Schema.brand<
                          Schema.refine<
                            | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                            Schema.String
                          >,
                          "CharacterEquipmentItemId"
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"authoredCatalogItem">;
                        readonly itemId: Schema.brand<
                          Schema.refine<
                            | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                            | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                            Schema.String
                          >,
                          "CharacterEquipmentItemId"
                        >;
                        readonly authoredItemId: Schema.NonEmptyString;
                        readonly spellcastingFocusKind: Schema.Literals<
                          readonly ["arcane"]
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"authoredStartingItem">;
                        readonly itemName: Schema.NonEmptyString;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"selectedToolItem">;
                        readonly toolProficiencyId: Schema.brand<
                          Schema.Literals<
                            readonly [
                              "alchemists_supplies",
                              "brewers_supplies",
                              "calligraphers_supplies",
                              "carpenters_tools",
                              "cartographers_tools",
                              "cobblers_tools",
                              "cooks_utensils",
                              "glassblowers_tools",
                              "jewelers_tools",
                              "leatherworkers_tools",
                              "masons_tools",
                              "painters_supplies",
                              "potters_tools",
                              "smiths_tools",
                              "tinkers_tools",
                              "weavers_tools",
                              "woodcarvers_tools",
                              "tool_dice_set",
                              "tool_dragonchess_set",
                              "tool_playing_card_set",
                              "tool_three_dragon_ante_set",
                              "tool_bagpipes",
                              "tool_drum",
                              "tool_dulcimer",
                              "tool_flute",
                              "tool_horn",
                              "tool_lute",
                              "tool_lyre",
                              "tool_pan_flute",
                              "tool_shawm",
                              "tool_viol",
                              "disguise_kit",
                              "forgery_kit",
                              "herbalism_kit",
                              "navigators_tools",
                              "poisoners_kit",
                              "thieves_tools",
                            ]
                          >,
                          "ToolProficiencyId"
                        >;
                        readonly quantity: Schema.brand<
                          Schema.Number,
                          "PositiveInteger"
                        >;
                      }>,
                    ]
                  >
                >;
                readonly loadout: Schema.Struct<{
                  readonly heldItem: Schema.optionalKey<
                    Schema.Struct<{
                      readonly instanceId: Schema.brand<
                        Schema.Trimmed,
                        "OwnedItemInstanceId"
                      >;
                      readonly hand: Schema.Literals<
                        readonly ["left", "right"]
                      >;
                    }>
                  >;
                  readonly armor: Schema.optionalKey<
                    Schema.brand<
                      Schema.refine<
                        `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                        Schema.String
                      >,
                      "CharacterEquipmentItemId"
                    >
                  >;
                  readonly shield: Schema.optionalKey<
                    Schema.brand<
                      Schema.refine<
                        `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                        Schema.String
                      >,
                      "CharacterEquipmentItemId"
                    >
                  >;
                  readonly weapon: Schema.optionalKey<
                    Schema.Struct<{
                      readonly itemId: Schema.brand<
                        Schema.refine<
                          `main:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                          Schema.String
                        >,
                        "CharacterEquipmentItemId"
                      >;
                      readonly grip: Schema.Literals<
                        readonly ["one_handed", "two_handed"]
                      >;
                    }>
                  >;
                  readonly offHandWeapon: Schema.optionalKey<
                    Schema.Struct<{
                      readonly itemId: Schema.brand<
                        Schema.refine<
                          `off:${import("./types.ts").CharacterEquipmentItemUnitId}`,
                          Schema.String
                        >,
                        "CharacterEquipmentItemId"
                      >;
                    }>
                  >;
                }>;
                readonly startingEquipmentCurrencyRemainderCp: Schema.brand<
                  Schema.brand<Schema.Number, "NonNegativeInteger">,
                  "CopperPieceAmount"
                >;
              }>;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"incomplete">;
            readonly blockingHoleIds: Schema.NonEmptyArray<
              Schema.brand<
                Schema.refine<CreationHoleIdText, Schema.String>,
                "CreationHoleId"
              >
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"invalid">;
            readonly issues: Schema.NonEmptyArray<
              Schema.Union<
                readonly [
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"illegalFinalization">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"draftIncomplete">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"conflictingSpeciesChoiceSources">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingDraconicAncestrySource">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidDraconicAncestrySelection">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multipleSpeciesLineageSources">;
                          readonly speciesUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidSpeciesLineageSelection">;
                          readonly traitUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multipleSpellcastingSlotPools">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"multiplePactMagicSlotPools">;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"characterBuildProjection">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingStartingClassFacts">;
                          readonly projection: Schema.Literals<
                            readonly [
                              "characterBuild",
                              "hitPoints",
                              "proficiencies",
                              "armorTraining",
                            ]
                          >;
                          readonly classUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingHitPointMaximumGrantSourceUnit">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"rolledHitDieResultAboveHitDie">;
                          readonly classUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly hitDieResult: Schema.Number;
                          readonly hitDieSize: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"constitutionModifierAtGainAboveCurrent">;
                          readonly characterLevel: Schema.Number;
                          readonly constitutionModifierAtGain: Schema.Number;
                          readonly constitutionModifier: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"constitutionModifierAtGainBelowEarlier">;
                          readonly characterLevel: Schema.Number;
                          readonly constitutionModifierAtGain: Schema.Number;
                          readonly earlierCharacterLevel: Schema.Number;
                          readonly earlierConstitutionModifierAtGain: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedHitPointMaximumGrant">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedClassFeatureLanguage">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly languageId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateClassFeatureLanguage">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly language: Schema.Literals<
                            readonly [
                              "Common",
                              "Common Sign Language",
                              "Draconic",
                              "Dwarvish",
                              "Elvish",
                              "Giant",
                              "Gnomish",
                              "Goblin",
                              "Halfling",
                              "Orc",
                              "Abyssal",
                              "Celestial",
                              "Deep Speech",
                              "Druidic",
                              "Infernal",
                              "Primordial",
                              "Sylvan",
                              "Thieves' Cant",
                              "Undercommon",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"classFeatureLanguageChoiceCountMismatch">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly mismatch: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"missing">;
                                readonly receivedCount: Schema.brand<
                                  Schema.Number,
                                  "NonNegativeInteger"
                                >;
                                readonly missingCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"extra">;
                                readonly expectedCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                                readonly extraCount: Schema.brand<
                                  Schema.Number,
                                  "PositiveInteger"
                                >;
                              }>,
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly optionId: Schema.brand<
                            Schema.String,
                            "CreationChoiceOptionId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateClassFeatureLanguageChoice">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly language: Schema.Literals<
                            readonly [
                              "Common",
                              "Common Sign Language",
                              "Draconic",
                              "Dwarvish",
                              "Elvish",
                              "Giant",
                              "Gnomish",
                              "Goblin",
                              "Halfling",
                              "Orc",
                              "Abyssal",
                              "Celestial",
                              "Deep Speech",
                              "Druidic",
                              "Infernal",
                              "Primordial",
                              "Sylvan",
                              "Thieves' Cant",
                              "Undercommon",
                            ]
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unprojectableAbilityCheckBonus">;
                          readonly featureUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly optionId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentUnitId">;
                          readonly equipmentUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentCost">;
                          readonly equipmentUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly costGp: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedStartingCurrency">;
                          readonly sourceUnitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly coinsGp: Schema.Number;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"currencySumOutsideCopperPieceAmountRange">;
                          readonly source: Schema.Literals<
                            readonly [
                              "startingEquipmentGrants",
                              "selectedEquipmentPurchases",
                            ]
                          >;
                          readonly components: Schema.$Array<
                            Schema.brand<
                              Schema.brand<Schema.Number, "NonNegativeInteger">,
                              "CopperPieceAmount"
                            >
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"startingCurrencyInsufficientForEquipmentPurchases">;
                          readonly availableCp: Schema.brand<
                            Schema.brand<Schema.Number, "NonNegativeInteger">,
                            "CopperPieceAmount"
                          >;
                          readonly purchaseCostCp: Schema.brand<
                            Schema.brand<Schema.Number, "NonNegativeInteger">,
                            "CopperPieceAmount"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unreadableUnit">;
                          readonly role: Schema.Literals<
                            readonly ["class", "background", "species"]
                          >;
                          readonly unitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                          readonly issues: Schema.NonEmptyArray<
                            Schema.Struct<{
                              readonly code: Schema.Literal<"unsupportedUnitKind">;
                            }>
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unknownUnit">;
                          readonly role: Schema.Literals<
                            readonly ["class", "background", "species", "feat"]
                          >;
                          readonly unitId: Schema.brand<
                            Schema.Trimmed,
                            "UnitId"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                          readonly source: Schema.Literal<"background">;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                          readonly excess: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"abilityScoreCapExceeded">;
                          readonly source: Schema.Literal<"classFeature">;
                          readonly ability: Schema.Literals<
                            readonly ["str", "dex", "con", "int", "wis", "cha"]
                          >;
                          readonly maximum: Schema.brand<
                            Schema.Number,
                            "AbilityScore"
                          >;
                          readonly excess: Schema.brand<
                            Schema.Number,
                            "PositiveInteger"
                          >;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedToolProficiency">;
                          readonly source: Schema.Literals<
                            readonly ["background", "surfaceGrant"]
                          >;
                          readonly toolId: Schema.String;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"invalidChoiceOption">;
                          readonly optionId: Schema.String;
                          readonly reason: Schema.Union<
                            readonly [
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedAbility">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"duplicateAbilities">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                                readonly field: Schema.Literal<"increase">;
                                readonly reason: Schema.Literals<
                                  readonly ["nonPositive", "unsafeInteger"]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseValue">;
                                readonly field: Schema.Literal<"maximum">;
                                readonly reason: Schema.Literals<
                                  readonly [
                                    "nonPositive",
                                    "unsafeInteger",
                                    "maximumOutOfRange",
                                  ]
                                >;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidAbilityScoreIncreaseEncoding">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedWeaponCategory">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedArmorCategory">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedToolProficiencyId">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"invalidProficiencyEncoding">;
                              }>,
                              Schema.Struct<{
                                readonly tag: Schema.Literal<"unsupportedCharacterBuildToolProficiencyId">;
                              }>,
                            ]
                          >;
                        }>,
                      ]
                    >;
                  }>,
                  Schema.Struct<{
                    readonly tag: Schema.Literal<"unsupportedFinalization">;
                    readonly cause: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedBackground">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedSpecies">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"speciesSizeMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"draconicAncestryMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedProgression">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedAbilityScoreGeneration">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedBackgroundAbilityScoreIncrease">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"manifestLanguagesMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"manifestAlignmentMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedChoices">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"selectedFeatPrerequisitesNotMet">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateMagicInitiateSpellList">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"missingSpellcastingFacts">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"preparedSpellSelectionMismatch">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"duplicateWizardSpellbookSelection">;
                        }>,
                        Schema.Struct<{
                          readonly tag: Schema.Literal<"unsupportedEquipmentSelection">;
                        }>,
                      ]
                    >;
                  }>,
                ]
              >
            >;
          }>,
        ]
      >;
    }>,
  ]
>;
export type CharacterCreationBatchFact = Schema.Schema.Type<
  typeof CharacterCreationBatchFactSchema
>;
export declare const decodeCharacterBuildSpeciesChoiceFacts: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly draconicAncestry: {
        readonly kind: "draconicAncestry";
        readonly ancestorId: string &
          import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
      };
    }
  | {
      readonly speciesLineage: {
        readonly kind: "speciesLineage";
        readonly lineageId:
          | "abyssal"
          | "chthonic"
          | "drow"
          | "forest_gnome"
          | "high_elf"
          | "infernal"
          | "rock_gnome"
          | "wood_elf";
        readonly spellcastingAbility: "cha" | "int" | "wis";
      };
    },
  Schema.SchemaError
>;
export declare const decodeCreationHoleFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly kind: "choice";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly source:
        | {
            readonly tag: "draft";
            readonly path:
              | "draft.alignment"
              | "draft.background"
              | "draft.draconicAncestry"
              | "draft.languages"
              | "draft.species"
              | "draft.speciesSize";
          }
        | {
            readonly tag: "unitChoice";
            readonly unitId: string &
              import("effect/Brand").Brand<"UnitId"> &
              import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
            readonly choiceKey:
              | "attack_roll_defense_choice"
              | "background_ability_score_increase"
              | "background_equipment_choice"
              | "background_tool_choice"
              | "bard_multiclass_musical_instrument_proficiency"
              | "bard_multiclass_skill_proficiency"
              | "blessed_strikes"
              | "chosen_prepared_spell_access"
              | "class_cantrip_choices"
              | "class_equipment_choice"
              | "class_feature_ability_score_increase_choice"
              | "class_feature_feat_choice"
              | "class_feature_language_choice"
              | "class_feature_proficiency_choice"
              | "class_prepared_spell_choices"
              | "class_skill_proficiency_choice"
              | "class_subclass_choice"
              | "class_tool_proficiency_choice"
              | "divine_order"
              | "eldritch_invocations"
              | "elemental_affinity"
              | "elemental_fury"
              | "elven_lineage"
              | "equipment_purchase"
              | "fiendish_legacy"
              | "gnome_lineage"
              | "hunters_prey"
              | "origin_feat_magic_initiate_cantrip_choice"
              | "origin_feat_magic_initiate_level_one_spell_choice"
              | "origin_feat_magic_initiate_spellcasting_ability_choice"
              | "origin_feat_proficiency_choice"
              | "paladin_fighting_style"
              | "primal_order"
              | "ranger_fighting_style"
              | "ranger_multiclass_skill_proficiency"
              | "rogue_multiclass_skill_proficiency"
              | "sorcerer_metamagic_options"
              | "species_lineage_spellcasting_ability"
              | "species_origin_feat_choice"
              | "species_origin_feat_proficiency_choice"
              | "species_trait_proficiency_choice"
              | "weapon_mastery_options"
              | "wizard_cantrip_choices"
              | "wizard_prepared_spell_choices"
              | "wizard_spellbook_choices";
            readonly grantLevel?: number &
              import("effect/Brand").Brand<"CharacterClassLevel">;
          }
        | {
            readonly tag: "loadout";
            readonly equipmentUnitId: string &
              import("effect/Brand").Brand<"UnitId"> &
              import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
            readonly slot: "armor" | "shield" | "weapon";
          };
      readonly cardinality:
        | {
            readonly tag: "between";
            readonly min: number &
              import("effect/Brand").Brand<"NonNegativeInteger"> &
              import("effect/Brand").Brand<"ChoiceMinimumCount">;
            readonly max: number & import("effect/Brand").Brand<"ChoiceCount">;
          }
        | {
            readonly tag: "exactly";
            readonly count: number &
              import("effect/Brand").Brand<"ChoiceCount">;
          };
      readonly options: readonly {
        readonly optionId: string &
          import("effect/Brand").Brand<"CreationChoiceOptionId">;
        readonly unitRef?: {
          readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
          readonly selectedOption?:
            | {
                readonly kind: "huntersPrey";
                readonly selection:
                  | "nearbyDifferentTargetSameWeaponAttack"
                  | "woundedTargetWeaponDamage";
              }
            | {
                readonly kind: "attackRollDefense";
                readonly selection:
                  | "opportunityAttackDisadvantage"
                  | "repeatAttackerAfterHitDisadvantage";
              }
            | {
                readonly kind: "classFeatureOption";
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
              };
        };
      }[];
    }
  | {
      readonly kind: "abilityScores";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly source: {
        readonly tag: "draft";
        readonly path: "draft.abilityScoreGeneration";
      };
      readonly methods: readonly (
        | "pointBuy"
        | "randomGeneration"
        | "standardArray"
      )[];
    }
  | {
      readonly kind: "progression";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly source: {
        readonly tag: "draft";
        readonly path: "draft.progression.initial";
      };
      readonly capabilities: {
        readonly singleClassLevelFrontiers: readonly {
          readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
          readonly throughClassLevel: number &
            import("effect/Brand").Brand<"CharacterClassLevel">;
        }[];
        readonly firstMulticlassLevelGains: readonly {
          readonly startingClassUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly gainedClassUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
        }[];
      };
      readonly classes: readonly {
        readonly classUnitId: string & import("effect/Brand").Brand<"UnitId">;
        readonly hitPointDie: number;
      }[];
    },
  Schema.SchemaError
>;
export declare const decodeCreationFrontierFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  {
    readonly holes: readonly (
      | {
          readonly kind: "choice";
          readonly holeId: CreationHoleIdText &
            import("effect/Brand").Brand<"CreationHoleId">;
          readonly source:
            | {
                readonly tag: "draft";
                readonly path:
                  | "draft.alignment"
                  | "draft.background"
                  | "draft.draconicAncestry"
                  | "draft.languages"
                  | "draft.species"
                  | "draft.speciesSize";
              }
            | {
                readonly tag: "unitChoice";
                readonly unitId: string &
                  import("effect/Brand").Brand<"UnitId"> &
                  import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
                readonly choiceKey:
                  | "attack_roll_defense_choice"
                  | "background_ability_score_increase"
                  | "background_equipment_choice"
                  | "background_tool_choice"
                  | "bard_multiclass_musical_instrument_proficiency"
                  | "bard_multiclass_skill_proficiency"
                  | "blessed_strikes"
                  | "chosen_prepared_spell_access"
                  | "class_cantrip_choices"
                  | "class_equipment_choice"
                  | "class_feature_ability_score_increase_choice"
                  | "class_feature_feat_choice"
                  | "class_feature_language_choice"
                  | "class_feature_proficiency_choice"
                  | "class_prepared_spell_choices"
                  | "class_skill_proficiency_choice"
                  | "class_subclass_choice"
                  | "class_tool_proficiency_choice"
                  | "divine_order"
                  | "eldritch_invocations"
                  | "elemental_affinity"
                  | "elemental_fury"
                  | "elven_lineage"
                  | "equipment_purchase"
                  | "fiendish_legacy"
                  | "gnome_lineage"
                  | "hunters_prey"
                  | "origin_feat_magic_initiate_cantrip_choice"
                  | "origin_feat_magic_initiate_level_one_spell_choice"
                  | "origin_feat_magic_initiate_spellcasting_ability_choice"
                  | "origin_feat_proficiency_choice"
                  | "paladin_fighting_style"
                  | "primal_order"
                  | "ranger_fighting_style"
                  | "ranger_multiclass_skill_proficiency"
                  | "rogue_multiclass_skill_proficiency"
                  | "sorcerer_metamagic_options"
                  | "species_lineage_spellcasting_ability"
                  | "species_origin_feat_choice"
                  | "species_origin_feat_proficiency_choice"
                  | "species_trait_proficiency_choice"
                  | "weapon_mastery_options"
                  | "wizard_cantrip_choices"
                  | "wizard_prepared_spell_choices"
                  | "wizard_spellbook_choices";
                readonly grantLevel?: number &
                  import("effect/Brand").Brand<"CharacterClassLevel">;
              }
            | {
                readonly tag: "loadout";
                readonly equipmentUnitId: string &
                  import("effect/Brand").Brand<"UnitId"> &
                  import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                readonly slot: "armor" | "shield" | "weapon";
              };
          readonly cardinality:
            | {
                readonly tag: "between";
                readonly min: number &
                  import("effect/Brand").Brand<"NonNegativeInteger"> &
                  import("effect/Brand").Brand<"ChoiceMinimumCount">;
                readonly max: number &
                  import("effect/Brand").Brand<"ChoiceCount">;
              }
            | {
                readonly tag: "exactly";
                readonly count: number &
                  import("effect/Brand").Brand<"ChoiceCount">;
              };
          readonly options: readonly {
            readonly optionId: string &
              import("effect/Brand").Brand<"CreationChoiceOptionId">;
            readonly unitRef?: {
              readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
              readonly selectedOption?:
                | {
                    readonly kind: "huntersPrey";
                    readonly selection:
                      | "nearbyDifferentTargetSameWeaponAttack"
                      | "woundedTargetWeaponDamage";
                  }
                | {
                    readonly kind: "attackRollDefense";
                    readonly selection:
                      | "opportunityAttackDisadvantage"
                      | "repeatAttackerAfterHitDisadvantage";
                  }
                | {
                    readonly kind: "classFeatureOption";
                    readonly optionId: string &
                      import("effect/Brand").Brand<"CreationChoiceOptionId">;
                  };
            };
          }[];
        }
      | {
          readonly kind: "abilityScores";
          readonly holeId: CreationHoleIdText &
            import("effect/Brand").Brand<"CreationHoleId">;
          readonly source: {
            readonly tag: "draft";
            readonly path: "draft.abilityScoreGeneration";
          };
          readonly methods: readonly (
            | "pointBuy"
            | "randomGeneration"
            | "standardArray"
          )[];
        }
      | {
          readonly kind: "progression";
          readonly holeId: CreationHoleIdText &
            import("effect/Brand").Brand<"CreationHoleId">;
          readonly source: {
            readonly tag: "draft";
            readonly path: "draft.progression.initial";
          };
          readonly capabilities: {
            readonly singleClassLevelFrontiers: readonly {
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly throughClassLevel: number &
                import("effect/Brand").Brand<"CharacterClassLevel">;
            }[];
            readonly firstMulticlassLevelGains: readonly {
              readonly startingClassUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly gainedClassUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
            }[];
          };
          readonly classes: readonly {
            readonly classUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly hitPointDie: number;
          }[];
        }
    )[];
  },
  Schema.SchemaError
>;
export declare const decodeCreationFillFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly kind: "choice";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly optionIds: readonly (string &
        import("effect/Brand").Brand<"CreationChoiceOptionId">)[];
    }
  | {
      readonly kind: "abilityScores";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly method: "pointBuy" | "randomGeneration" | "standardArray";
      readonly value: {
        readonly str: number & import("effect/Brand").Brand<"AbilityScore">;
        readonly dex: number & import("effect/Brand").Brand<"AbilityScore">;
        readonly con: number & import("effect/Brand").Brand<"AbilityScore">;
        readonly int: number & import("effect/Brand").Brand<"AbilityScore">;
        readonly wis: number & import("effect/Brand").Brand<"AbilityScore">;
        readonly cha: number & import("effect/Brand").Brand<"AbilityScore">;
      };
    }
  | {
      readonly kind: "progression";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly classPath: readonly [
        string & import("effect/Brand").Brand<"UnitId">,
        ...(
          | {
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly hitPointRule: {
                readonly tag: "rolledHigherLevelGain";
                readonly hitDieResult: number &
                  import("effect/Brand").Brand<"PositiveInteger"> &
                  import("effect/Brand").Brand<"DieRollResult">;
              };
            }
          | (string & import("effect/Brand").Brand<"UnitId">)
        )[],
      ];
    },
  Schema.SchemaError
>;
export declare const decodeCharacterBuildFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  {
    readonly progression: {
      readonly startingClass: string &
        import("effect/Brand").Brand<"UnitId"> &
        import("effect/Brand").Brand<"ClassUnitId">;
      readonly advancements: readonly {
        readonly classUnitId: string &
          import("effect/Brand").Brand<"UnitId"> &
          import("effect/Brand").Brand<"ClassUnitId">;
        readonly hitPointRule:
          | {
              readonly tag: "fixedHigherLevelGain";
            }
          | {
              readonly tag: "rolledHigherLevelGain";
              readonly hitDieResult: number &
                import("effect/Brand").Brand<"PositiveInteger"> &
                import("effect/Brand").Brand<"DieRollResult">;
            };
        readonly constitutionModifierAtGain: number;
      }[];
    };
    readonly background: string & import("effect/Brand").Brand<"UnitId">;
    readonly species: string & import("effect/Brand").Brand<"UnitId">;
    readonly speciesSize?: "medium" | "small";
    readonly speciesChoiceFacts?:
      | {
          readonly draconicAncestry: {
            readonly kind: "draconicAncestry";
            readonly ancestorId: string &
              import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
          };
        }
      | {
          readonly speciesLineage: {
            readonly kind: "speciesLineage";
            readonly lineageId:
              | "abyssal"
              | "chthonic"
              | "drow"
              | "forest_gnome"
              | "high_elf"
              | "infernal"
              | "rock_gnome"
              | "wood_elf";
            readonly spellcastingAbility: "cha" | "int" | "wis";
          };
        };
    readonly originLanguages: import("@dnd/shared/game-facts").CharacterStartingLanguages;
    readonly classFeatureLanguages: readonly {
      readonly kind: "classFeatureLanguageChoice" | "classFeatureLanguageGrant";
      readonly sourceUnitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly language:
        | "Abyssal"
        | "Celestial"
        | "Common"
        | "Common Sign Language"
        | "Deep Speech"
        | "Draconic"
        | "Druidic"
        | "Dwarvish"
        | "Elvish"
        | "Giant"
        | "Gnomish"
        | "Goblin"
        | "Halfling"
        | "Infernal"
        | "Orc"
        | "Primordial"
        | "Sylvan"
        | "Thieves' Cant"
        | "Undercommon";
    }[];
    readonly alignment: {
      readonly order: "chaotic" | "lawful" | "neutral";
      readonly morality: "evil" | "good" | "neutral";
    };
    readonly abilityScores: {
      readonly str: number & import("effect/Brand").Brand<"AbilityScore">;
      readonly dex: number & import("effect/Brand").Brand<"AbilityScore">;
      readonly con: number & import("effect/Brand").Brand<"AbilityScore">;
      readonly int: number & import("effect/Brand").Brand<"AbilityScore">;
      readonly wis: number & import("effect/Brand").Brand<"AbilityScore">;
      readonly cha: number & import("effect/Brand").Brand<"AbilityScore">;
    };
    readonly proficiencyChoices: readonly (
      | {
          readonly kind: "skill";
          readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
        }
      | {
          readonly kind: "skill_expertise";
          readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
        }
      | {
          readonly kind: "weapon_category";
          readonly category: "martial" | "simple";
        }
      | {
          readonly kind: "armor_category";
          readonly category: "heavy" | "light" | "medium" | "shield";
        }
      | {
          readonly kind: "tool";
          readonly toolId: string &
            import("effect/Brand").Brand<"ToolProficiencyId">;
        }
    )[];
    readonly features: readonly (
      | {
          readonly kind: "selectedPreparedSpellAccess";
          readonly selectedFromUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly spellIds: readonly [
            string & import("effect/Brand").Brand<"UnitId">,
            string & import("effect/Brand").Brand<"UnitId">,
          ];
        }
      | {
          readonly kind: "selectedClassChoice";
          readonly selectedFromGrantLevel?: number &
            import("effect/Brand").Brand<"CharacterClassLevel">;
          readonly selectedFromUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
          readonly selectedOption?:
            | {
                readonly kind: "huntersPrey";
                readonly selection:
                  | "nearbyDifferentTargetSameWeaponAttack"
                  | "woundedTargetWeaponDamage";
              }
            | {
                readonly kind: "attackRollDefense";
                readonly selection:
                  | "opportunityAttackDisadvantage"
                  | "repeatAttackerAfterHitDisadvantage";
              }
            | {
                readonly kind: "classFeatureOption";
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
              };
        }
      | {
          readonly kind: "selectedEldritchInvocation";
          readonly selectedFromUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly selection:
            | {
                readonly kind: "nonRepeatable";
                readonly invocationId: string &
                  import("effect/Brand").Brand<"EldritchInvocationId">;
              }
            | {
                readonly kind: "repeatable";
                readonly invocationId: string &
                  import("effect/Brand").Brand<"EldritchInvocationId">;
                readonly repeatableChoice:
                  | {
                      readonly kind: "knownWarlockCantrip";
                      readonly cantripId: string &
                        import("effect/Brand").Brand<"UnitId">;
                    }
                  | {
                      readonly kind: "originFeat";
                      readonly featUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                    };
              };
        }
      | {
          readonly kind: "selectedSorcererMetamagicOption";
          readonly selectedFromUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly optionId: string &
            import("effect/Brand").Brand<"SorcererMetamagicOptionId">;
        }
      | {
          readonly kind: "abilityCheckBonus";
          readonly selectedFromUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
          readonly skills: readonly import("@dnd/shared/game-facts").SurfaceSkill[];
          readonly bonus: {
            readonly kind: "abilityModifier";
            readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            readonly minimum: number;
          };
        }
    )[];
    readonly spellcasting?: {
      readonly sources: readonly [
        {
          readonly sourceUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly spellcastingAbility:
            | "cha"
            | "con"
            | "dex"
            | "int"
            | "str"
            | "wis";
          readonly cantrips: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly spellbook: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly preparedSpells: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly spellcastingFocuses: readonly (
            | "arcane_focus"
            | "book_of_shadows"
            | "druidic_focus"
            | "holy_symbol"
            | "musical_instrument"
            | "spellbook"
          )[];
          readonly bookOfShadows?: {
            readonly tag: "bookOfShadows";
            readonly cantrips: readonly [
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
            ];
            readonly ritualSpells: readonly [
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
            ];
            readonly spellcastingFocus: "book_of_shadows";
          };
        },
        ...{
          readonly sourceUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly spellcastingAbility:
            | "cha"
            | "con"
            | "dex"
            | "int"
            | "str"
            | "wis";
          readonly cantrips: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly spellbook: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly preparedSpells: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
          readonly spellcastingFocuses: readonly (
            | "arcane_focus"
            | "book_of_shadows"
            | "druidic_focus"
            | "holy_symbol"
            | "musical_instrument"
            | "spellbook"
          )[];
          readonly bookOfShadows?: {
            readonly tag: "bookOfShadows";
            readonly cantrips: readonly [
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
            ];
            readonly ritualSpells: readonly [
              string & import("effect/Brand").Brand<"UnitId">,
              string & import("effect/Brand").Brand<"UnitId">,
            ];
            readonly spellcastingFocus: "book_of_shadows";
          };
        }[],
      ];
      readonly slotPools: {
        readonly spellcasting?: {
          readonly kind: "spellcasting";
          readonly slots: readonly {
            readonly spellLevel: number;
            readonly count: number;
          }[];
        };
        readonly pactMagic?: {
          readonly kind: "pactMagic";
          readonly slotLevel: number;
          readonly count: number;
        };
      };
    };
    readonly magicInitiateSpellAccesses: readonly {
      readonly featUnitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly spellcastingAbility: "cha" | "int" | "wis";
      readonly cantrips: readonly [
        string & import("effect/Brand").Brand<"UnitId">,
        string & import("effect/Brand").Brand<"UnitId">,
      ];
      readonly levelOneSpell: string & import("effect/Brand").Brand<"UnitId">;
    }[];
    readonly equipment: {
      readonly owned: readonly (
        | {
            readonly kind: "itemInstance";
            readonly instanceId: string &
              import("effect/Brand").Brand<"OwnedItemInstanceId">;
            readonly definitionId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly remaining: number &
              import("effect/Brand").Brand<"ResourceCount">;
            readonly dawnRecharge?: {
              readonly poolId: string &
                import("effect/Brand").Brand<"ItemChargePoolId">;
              readonly consumedOccurrenceIds: readonly [
                string & import("effect/Brand").Brand<"DawnOccurrenceId">,
                ...(string &
                  import("effect/Brand").Brand<"DawnOccurrenceId">)[],
              ];
            };
          }
        | {
            readonly kind: "catalogItem";
            readonly itemId: (
              | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
            ) &
              import("effect/Brand").Brand<"CharacterEquipmentItemId">;
            readonly quantity: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
        | {
            readonly kind: "authoredCatalogItem";
            readonly itemId: (
              | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
              | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
            ) &
              import("effect/Brand").Brand<"CharacterEquipmentItemId">;
            readonly authoredItemId: string;
            readonly spellcastingFocusKind: "arcane";
            readonly quantity: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
        | {
            readonly kind: "authoredStartingItem";
            readonly itemName: string;
            readonly quantity: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
        | {
            readonly kind: "selectedToolItem";
            readonly toolProficiencyId: (
              | "alchemists_supplies"
              | "brewers_supplies"
              | "calligraphers_supplies"
              | "carpenters_tools"
              | "cartographers_tools"
              | "cobblers_tools"
              | "cooks_utensils"
              | "disguise_kit"
              | "forgery_kit"
              | "glassblowers_tools"
              | "herbalism_kit"
              | "jewelers_tools"
              | "leatherworkers_tools"
              | "masons_tools"
              | "navigators_tools"
              | "painters_supplies"
              | "poisoners_kit"
              | "potters_tools"
              | "smiths_tools"
              | "thieves_tools"
              | "tinkers_tools"
              | "tool_bagpipes"
              | "tool_dice_set"
              | "tool_dragonchess_set"
              | "tool_drum"
              | "tool_dulcimer"
              | "tool_flute"
              | "tool_horn"
              | "tool_lute"
              | "tool_lyre"
              | "tool_pan_flute"
              | "tool_playing_card_set"
              | "tool_shawm"
              | "tool_three_dragon_ante_set"
              | "tool_viol"
              | "weavers_tools"
              | "woodcarvers_tools"
            ) &
              import("effect/Brand").Brand<"ToolProficiencyId">;
            readonly quantity: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
      )[];
      readonly loadout: {
        readonly heldItem?: {
          readonly instanceId: string &
            import("effect/Brand").Brand<"OwnedItemInstanceId">;
          readonly hand: "left" | "right";
        };
        readonly armor?: `armor:${import("./types.ts").CharacterEquipmentItemUnitId}` &
          import("effect/Brand").Brand<"CharacterEquipmentItemId">;
        readonly shield?: `shield:${import("./types.ts").CharacterEquipmentItemUnitId}` &
          import("effect/Brand").Brand<"CharacterEquipmentItemId">;
        readonly weapon?: {
          readonly itemId: `main:${import("./types.ts").CharacterEquipmentItemUnitId}` &
            import("effect/Brand").Brand<"CharacterEquipmentItemId">;
          readonly grip: "one_handed" | "two_handed";
        };
        readonly offHandWeapon?: {
          readonly itemId: `off:${import("./types.ts").CharacterEquipmentItemUnitId}` &
            import("effect/Brand").Brand<"CharacterEquipmentItemId">;
        };
      };
      readonly startingEquipmentCurrencyRemainderCp: number &
        import("effect/Brand").Brand<"NonNegativeInteger"> &
        import("effect/Brand").Brand<"CopperPieceAmount">;
    };
  },
  Schema.SchemaError
>;
export declare const decodeCreationBatchRejectionFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly tag: "illegalFill";
      readonly holeId: CreationHoleIdText &
        import("effect/Brand").Brand<"CreationHoleId">;
      readonly fillIndex: number &
        import("effect/Brand").Brand<"Index"> &
        import("effect/Brand").Brand<"FillIndex">;
      readonly code:
        | "duplicateFill"
        | "invalidAbilityScores"
        | "invalidChoice"
        | "invalidClassReference"
        | "rolledHitDieResultAboveHitDie"
        | "tooFewChoices"
        | "tooManyChoices"
        | "unknownHole"
        | "unsupportedChoice"
        | "unsupportedClassPath"
        | "wrongFillKind";
    }
  | {
      readonly tag: "illegalBatch";
      readonly code: "staleRevision";
    },
  Schema.SchemaError
>;
export declare const decodeCreationFinalizationRejectionFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly tag: "illegalFinalization";
      readonly cause:
        | {
            readonly tag: "draftIncomplete";
          }
        | {
            readonly tag: "conflictingSpeciesChoiceSources";
            readonly speciesUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "missingDraconicAncestrySource";
            readonly speciesUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "invalidDraconicAncestrySelection";
            readonly speciesUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "multipleSpeciesLineageSources";
            readonly speciesUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "invalidSpeciesLineageSelection";
            readonly traitUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "multipleSpellcastingSlotPools";
          }
        | {
            readonly tag: "multiplePactMagicSlotPools";
          };
    }
  | {
      readonly tag: "characterBuildProjection";
      readonly cause:
        | {
            readonly tag: "missingStartingClassFacts";
            readonly projection:
              | "armorTraining"
              | "characterBuild"
              | "hitPoints"
              | "proficiencies";
            readonly classUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "missingHitPointMaximumGrantSourceUnit";
            readonly sourceUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "rolledHitDieResultAboveHitDie";
            readonly classUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly hitDieResult: number;
            readonly hitDieSize: number;
          }
        | {
            readonly tag: "constitutionModifierAtGainAboveCurrent";
            readonly characterLevel: number;
            readonly constitutionModifierAtGain: number;
            readonly constitutionModifier: number;
          }
        | {
            readonly tag: "constitutionModifierAtGainBelowEarlier";
            readonly characterLevel: number;
            readonly constitutionModifierAtGain: number;
            readonly earlierCharacterLevel: number;
            readonly earlierConstitutionModifierAtGain: number;
          }
        | {
            readonly tag: "unsupportedHitPointMaximumGrant";
            readonly sourceUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "unsupportedClassFeatureLanguage";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly languageId: string;
          }
        | {
            readonly tag: "duplicateClassFeatureLanguage";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly language:
              | "Abyssal"
              | "Celestial"
              | "Common"
              | "Common Sign Language"
              | "Deep Speech"
              | "Draconic"
              | "Druidic"
              | "Dwarvish"
              | "Elvish"
              | "Giant"
              | "Gnomish"
              | "Goblin"
              | "Halfling"
              | "Infernal"
              | "Orc"
              | "Primordial"
              | "Sylvan"
              | "Thieves' Cant"
              | "Undercommon";
          }
        | {
            readonly tag: "missingClassFeatureLanguageChoice";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "classFeatureLanguageChoiceCountMismatch";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly mismatch:
              | {
                  readonly tag: "missing";
                  readonly receivedCount: number &
                    import("effect/Brand").Brand<"NonNegativeInteger">;
                  readonly missingCount: number &
                    import("effect/Brand").Brand<"PositiveInteger">;
                }
              | {
                  readonly tag: "extra";
                  readonly expectedCount: number &
                    import("effect/Brand").Brand<"PositiveInteger">;
                  readonly extraCount: number &
                    import("effect/Brand").Brand<"PositiveInteger">;
                };
          }
        | {
            readonly tag: "unsupportedClassFeatureLanguageChoice";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly optionId: string &
              import("effect/Brand").Brand<"CreationChoiceOptionId">;
          }
        | {
            readonly tag: "duplicateClassFeatureLanguageChoice";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly language:
              | "Abyssal"
              | "Celestial"
              | "Common"
              | "Common Sign Language"
              | "Deep Speech"
              | "Draconic"
              | "Druidic"
              | "Dwarvish"
              | "Elvish"
              | "Giant"
              | "Gnomish"
              | "Goblin"
              | "Halfling"
              | "Infernal"
              | "Orc"
              | "Primordial"
              | "Sylvan"
              | "Thieves' Cant"
              | "Undercommon";
          }
        | {
            readonly tag: "unprojectableAbilityCheckBonus";
            readonly featureUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly optionId: string;
          }
        | {
            readonly tag: "unsupportedEquipmentUnitId";
            readonly equipmentUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "unsupportedEquipmentCost";
            readonly equipmentUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly costGp: number;
          }
        | {
            readonly tag: "unsupportedStartingCurrency";
            readonly sourceUnitId: string &
              import("effect/Brand").Brand<"UnitId">;
            readonly coinsGp: number;
          }
        | {
            readonly tag: "currencySumOutsideCopperPieceAmountRange";
            readonly source:
              | "selectedEquipmentPurchases"
              | "startingEquipmentGrants";
            readonly components: readonly (number &
              import("effect/Brand").Brand<"NonNegativeInteger"> &
              import("effect/Brand").Brand<"CopperPieceAmount">)[];
          }
        | {
            readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
            readonly availableCp: number &
              import("effect/Brand").Brand<"NonNegativeInteger"> &
              import("effect/Brand").Brand<"CopperPieceAmount">;
            readonly purchaseCostCp: number &
              import("effect/Brand").Brand<"NonNegativeInteger"> &
              import("effect/Brand").Brand<"CopperPieceAmount">;
          }
        | {
            readonly tag: "unreadableUnit";
            readonly role: "background" | "class" | "species";
            readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
            readonly issues: readonly [
              {
                readonly code: "unsupportedUnitKind";
              },
              ...{
                readonly code: "unsupportedUnitKind";
              }[],
            ];
          }
        | {
            readonly tag: "unknownUnit";
            readonly role: "background" | "class" | "feat" | "species";
            readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
          }
        | {
            readonly tag: "abilityScoreCapExceeded";
            readonly source: "background";
            readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            readonly excess: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
        | {
            readonly tag: "abilityScoreCapExceeded";
            readonly source: "classFeature";
            readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
            readonly maximum: number &
              import("effect/Brand").Brand<"AbilityScore">;
            readonly excess: number &
              import("effect/Brand").Brand<"PositiveInteger">;
          }
        | {
            readonly tag: "unsupportedToolProficiency";
            readonly source: "background" | "surfaceGrant";
            readonly toolId: string;
          }
        | {
            readonly tag: "invalidChoiceOption";
            readonly optionId: string;
            readonly reason:
              | {
                  readonly tag: "unsupportedAbility";
                }
              | {
                  readonly tag: "duplicateAbilities";
                }
              | {
                  readonly tag: "invalidAbilityScoreIncreaseValue";
                  readonly field: "increase";
                  readonly reason: "nonPositive" | "unsafeInteger";
                }
              | {
                  readonly tag: "invalidAbilityScoreIncreaseValue";
                  readonly field: "maximum";
                  readonly reason:
                    | "maximumOutOfRange"
                    | "nonPositive"
                    | "unsafeInteger";
                }
              | {
                  readonly tag: "invalidAbilityScoreIncreaseEncoding";
                }
              | {
                  readonly tag: "unsupportedWeaponCategory";
                }
              | {
                  readonly tag: "unsupportedArmorCategory";
                }
              | {
                  readonly tag: "unsupportedToolProficiencyId";
                }
              | {
                  readonly tag: "invalidProficiencyEncoding";
                }
              | {
                  readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                };
          };
    }
  | {
      readonly tag: "unsupportedFinalization";
      readonly cause:
        | {
            readonly tag: "unsupportedBackground";
          }
        | {
            readonly tag: "unsupportedSpecies";
          }
        | {
            readonly tag: "speciesSizeMismatch";
          }
        | {
            readonly tag: "draconicAncestryMismatch";
          }
        | {
            readonly tag: "unsupportedProgression";
          }
        | {
            readonly tag: "unsupportedAbilityScoreGeneration";
          }
        | {
            readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
          }
        | {
            readonly tag: "manifestLanguagesMismatch";
          }
        | {
            readonly tag: "manifestAlignmentMismatch";
          }
        | {
            readonly tag: "unsupportedChoices";
          }
        | {
            readonly tag: "selectedFeatPrerequisitesNotMet";
          }
        | {
            readonly tag: "duplicateMagicInitiateSpellList";
          }
        | {
            readonly tag: "missingSpellcastingFacts";
          }
        | {
            readonly tag: "preparedSpellSelectionMismatch";
          }
        | {
            readonly tag: "duplicateWizardSpellbookSelection";
          }
        | {
            readonly tag: "unsupportedEquipmentSelection";
          };
    },
  Schema.SchemaError
>;
export declare const decodeCreationFinalizationFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly tag: "ready";
      readonly build: {
        readonly progression: {
          readonly startingClass: string &
            import("effect/Brand").Brand<"UnitId"> &
            import("effect/Brand").Brand<"ClassUnitId">;
          readonly advancements: readonly {
            readonly classUnitId: string &
              import("effect/Brand").Brand<"UnitId"> &
              import("effect/Brand").Brand<"ClassUnitId">;
            readonly hitPointRule:
              | {
                  readonly tag: "fixedHigherLevelGain";
                }
              | {
                  readonly tag: "rolledHigherLevelGain";
                  readonly hitDieResult: number &
                    import("effect/Brand").Brand<"PositiveInteger"> &
                    import("effect/Brand").Brand<"DieRollResult">;
                };
            readonly constitutionModifierAtGain: number;
          }[];
        };
        readonly background: string & import("effect/Brand").Brand<"UnitId">;
        readonly species: string & import("effect/Brand").Brand<"UnitId">;
        readonly speciesSize?: "medium" | "small";
        readonly speciesChoiceFacts?:
          | {
              readonly draconicAncestry: {
                readonly kind: "draconicAncestry";
                readonly ancestorId: string &
                  import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
              };
            }
          | {
              readonly speciesLineage: {
                readonly kind: "speciesLineage";
                readonly lineageId:
                  | "abyssal"
                  | "chthonic"
                  | "drow"
                  | "forest_gnome"
                  | "high_elf"
                  | "infernal"
                  | "rock_gnome"
                  | "wood_elf";
                readonly spellcastingAbility: "cha" | "int" | "wis";
              };
            };
        readonly originLanguages: import("@dnd/shared/game-facts").CharacterStartingLanguages;
        readonly classFeatureLanguages: readonly {
          readonly kind:
            | "classFeatureLanguageChoice"
            | "classFeatureLanguageGrant";
          readonly sourceUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly language:
            | "Abyssal"
            | "Celestial"
            | "Common"
            | "Common Sign Language"
            | "Deep Speech"
            | "Draconic"
            | "Druidic"
            | "Dwarvish"
            | "Elvish"
            | "Giant"
            | "Gnomish"
            | "Goblin"
            | "Halfling"
            | "Infernal"
            | "Orc"
            | "Primordial"
            | "Sylvan"
            | "Thieves' Cant"
            | "Undercommon";
        }[];
        readonly alignment: {
          readonly order: "chaotic" | "lawful" | "neutral";
          readonly morality: "evil" | "good" | "neutral";
        };
        readonly abilityScores: {
          readonly str: number & import("effect/Brand").Brand<"AbilityScore">;
          readonly dex: number & import("effect/Brand").Brand<"AbilityScore">;
          readonly con: number & import("effect/Brand").Brand<"AbilityScore">;
          readonly int: number & import("effect/Brand").Brand<"AbilityScore">;
          readonly wis: number & import("effect/Brand").Brand<"AbilityScore">;
          readonly cha: number & import("effect/Brand").Brand<"AbilityScore">;
        };
        readonly proficiencyChoices: readonly (
          | {
              readonly kind: "skill";
              readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
            }
          | {
              readonly kind: "skill_expertise";
              readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
            }
          | {
              readonly kind: "weapon_category";
              readonly category: "martial" | "simple";
            }
          | {
              readonly kind: "armor_category";
              readonly category: "heavy" | "light" | "medium" | "shield";
            }
          | {
              readonly kind: "tool";
              readonly toolId: string &
                import("effect/Brand").Brand<"ToolProficiencyId">;
            }
        )[];
        readonly features: readonly (
          | {
              readonly kind: "selectedPreparedSpellAccess";
              readonly selectedFromUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly spellIds: readonly [
                string & import("effect/Brand").Brand<"UnitId">,
                string & import("effect/Brand").Brand<"UnitId">,
              ];
            }
          | {
              readonly kind: "selectedClassChoice";
              readonly selectedFromGrantLevel?: number &
                import("effect/Brand").Brand<"CharacterClassLevel">;
              readonly selectedFromUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly unitId: string & import("effect/Brand").Brand<"UnitId">;
              readonly selectedOption?:
                | {
                    readonly kind: "huntersPrey";
                    readonly selection:
                      | "nearbyDifferentTargetSameWeaponAttack"
                      | "woundedTargetWeaponDamage";
                  }
                | {
                    readonly kind: "attackRollDefense";
                    readonly selection:
                      | "opportunityAttackDisadvantage"
                      | "repeatAttackerAfterHitDisadvantage";
                  }
                | {
                    readonly kind: "classFeatureOption";
                    readonly optionId: string &
                      import("effect/Brand").Brand<"CreationChoiceOptionId">;
                  };
            }
          | {
              readonly kind: "selectedEldritchInvocation";
              readonly selectedFromUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly selection:
                | {
                    readonly kind: "nonRepeatable";
                    readonly invocationId: string &
                      import("effect/Brand").Brand<"EldritchInvocationId">;
                  }
                | {
                    readonly kind: "repeatable";
                    readonly invocationId: string &
                      import("effect/Brand").Brand<"EldritchInvocationId">;
                    readonly repeatableChoice:
                      | {
                          readonly kind: "knownWarlockCantrip";
                          readonly cantripId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly kind: "originFeat";
                          readonly featUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        };
                  };
            }
          | {
              readonly kind: "selectedSorcererMetamagicOption";
              readonly selectedFromUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly optionId: string &
                import("effect/Brand").Brand<"SorcererMetamagicOptionId">;
            }
          | {
              readonly kind: "abilityCheckBonus";
              readonly selectedFromUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
              readonly skills: readonly import("@dnd/shared/game-facts").SurfaceSkill[];
              readonly bonus: {
                readonly kind: "abilityModifier";
                readonly ability: "cha" | "con" | "dex" | "int" | "str" | "wis";
                readonly minimum: number;
              };
            }
        )[];
        readonly spellcasting?: {
          readonly sources: readonly [
            {
              readonly sourceUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly spellcastingAbility:
                | "cha"
                | "con"
                | "dex"
                | "int"
                | "str"
                | "wis";
              readonly cantrips: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly spellbook: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly preparedSpells: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly spellcastingFocuses: readonly (
                | "arcane_focus"
                | "book_of_shadows"
                | "druidic_focus"
                | "holy_symbol"
                | "musical_instrument"
                | "spellbook"
              )[];
              readonly bookOfShadows?: {
                readonly tag: "bookOfShadows";
                readonly cantrips: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly ritualSpells: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly spellcastingFocus: "book_of_shadows";
              };
            },
            ...{
              readonly sourceUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly spellcastingAbility:
                | "cha"
                | "con"
                | "dex"
                | "int"
                | "str"
                | "wis";
              readonly cantrips: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly spellbook: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly preparedSpells: readonly (string &
                import("effect/Brand").Brand<"UnitId">)[];
              readonly spellcastingFocuses: readonly (
                | "arcane_focus"
                | "book_of_shadows"
                | "druidic_focus"
                | "holy_symbol"
                | "musical_instrument"
                | "spellbook"
              )[];
              readonly bookOfShadows?: {
                readonly tag: "bookOfShadows";
                readonly cantrips: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly ritualSpells: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly spellcastingFocus: "book_of_shadows";
              };
            }[],
          ];
          readonly slotPools: {
            readonly spellcasting?: {
              readonly kind: "spellcasting";
              readonly slots: readonly {
                readonly spellLevel: number;
                readonly count: number;
              }[];
            };
            readonly pactMagic?: {
              readonly kind: "pactMagic";
              readonly slotLevel: number;
              readonly count: number;
            };
          };
        };
        readonly magicInitiateSpellAccesses: readonly {
          readonly featUnitId: string & import("effect/Brand").Brand<"UnitId">;
          readonly spellcastingAbility: "cha" | "int" | "wis";
          readonly cantrips: readonly [
            string & import("effect/Brand").Brand<"UnitId">,
            string & import("effect/Brand").Brand<"UnitId">,
          ];
          readonly levelOneSpell: string &
            import("effect/Brand").Brand<"UnitId">;
        }[];
        readonly equipment: {
          readonly owned: readonly (
            | {
                readonly kind: "itemInstance";
                readonly instanceId: string &
                  import("effect/Brand").Brand<"OwnedItemInstanceId">;
                readonly definitionId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly remaining: number &
                  import("effect/Brand").Brand<"ResourceCount">;
                readonly dawnRecharge?: {
                  readonly poolId: string &
                    import("effect/Brand").Brand<"ItemChargePoolId">;
                  readonly consumedOccurrenceIds: readonly [
                    string & import("effect/Brand").Brand<"DawnOccurrenceId">,
                    ...(string &
                      import("effect/Brand").Brand<"DawnOccurrenceId">)[],
                  ];
                };
              }
            | {
                readonly kind: "catalogItem";
                readonly itemId: (
                  | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                ) &
                  import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                readonly quantity: number &
                  import("effect/Brand").Brand<"PositiveInteger">;
              }
            | {
                readonly kind: "authoredCatalogItem";
                readonly itemId: (
                  | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                  | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                ) &
                  import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                readonly authoredItemId: string;
                readonly spellcastingFocusKind: "arcane";
                readonly quantity: number &
                  import("effect/Brand").Brand<"PositiveInteger">;
              }
            | {
                readonly kind: "authoredStartingItem";
                readonly itemName: string;
                readonly quantity: number &
                  import("effect/Brand").Brand<"PositiveInteger">;
              }
            | {
                readonly kind: "selectedToolItem";
                readonly toolProficiencyId: (
                  | "alchemists_supplies"
                  | "brewers_supplies"
                  | "calligraphers_supplies"
                  | "carpenters_tools"
                  | "cartographers_tools"
                  | "cobblers_tools"
                  | "cooks_utensils"
                  | "disguise_kit"
                  | "forgery_kit"
                  | "glassblowers_tools"
                  | "herbalism_kit"
                  | "jewelers_tools"
                  | "leatherworkers_tools"
                  | "masons_tools"
                  | "navigators_tools"
                  | "painters_supplies"
                  | "poisoners_kit"
                  | "potters_tools"
                  | "smiths_tools"
                  | "thieves_tools"
                  | "tinkers_tools"
                  | "tool_bagpipes"
                  | "tool_dice_set"
                  | "tool_dragonchess_set"
                  | "tool_drum"
                  | "tool_dulcimer"
                  | "tool_flute"
                  | "tool_horn"
                  | "tool_lute"
                  | "tool_lyre"
                  | "tool_pan_flute"
                  | "tool_playing_card_set"
                  | "tool_shawm"
                  | "tool_three_dragon_ante_set"
                  | "tool_viol"
                  | "weavers_tools"
                  | "woodcarvers_tools"
                ) &
                  import("effect/Brand").Brand<"ToolProficiencyId">;
                readonly quantity: number &
                  import("effect/Brand").Brand<"PositiveInteger">;
              }
          )[];
          readonly loadout: {
            readonly heldItem?: {
              readonly instanceId: string &
                import("effect/Brand").Brand<"OwnedItemInstanceId">;
              readonly hand: "left" | "right";
            };
            readonly armor?: `armor:${import("./types.ts").CharacterEquipmentItemUnitId}` &
              import("effect/Brand").Brand<"CharacterEquipmentItemId">;
            readonly shield?: `shield:${import("./types.ts").CharacterEquipmentItemUnitId}` &
              import("effect/Brand").Brand<"CharacterEquipmentItemId">;
            readonly weapon?: {
              readonly itemId: `main:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                import("effect/Brand").Brand<"CharacterEquipmentItemId">;
              readonly grip: "one_handed" | "two_handed";
            };
            readonly offHandWeapon?: {
              readonly itemId: `off:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                import("effect/Brand").Brand<"CharacterEquipmentItemId">;
            };
          };
          readonly startingEquipmentCurrencyRemainderCp: number &
            import("effect/Brand").Brand<"NonNegativeInteger"> &
            import("effect/Brand").Brand<"CopperPieceAmount">;
        };
      };
    }
  | {
      readonly tag: "incomplete";
      readonly blockingHoles: readonly [
        (
          | {
              readonly kind: "choice";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source:
                | {
                    readonly tag: "draft";
                    readonly path:
                      | "draft.alignment"
                      | "draft.background"
                      | "draft.draconicAncestry"
                      | "draft.languages"
                      | "draft.species"
                      | "draft.speciesSize";
                  }
                | {
                    readonly tag: "unitChoice";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
                    readonly choiceKey:
                      | "attack_roll_defense_choice"
                      | "background_ability_score_increase"
                      | "background_equipment_choice"
                      | "background_tool_choice"
                      | "bard_multiclass_musical_instrument_proficiency"
                      | "bard_multiclass_skill_proficiency"
                      | "blessed_strikes"
                      | "chosen_prepared_spell_access"
                      | "class_cantrip_choices"
                      | "class_equipment_choice"
                      | "class_feature_ability_score_increase_choice"
                      | "class_feature_feat_choice"
                      | "class_feature_language_choice"
                      | "class_feature_proficiency_choice"
                      | "class_prepared_spell_choices"
                      | "class_skill_proficiency_choice"
                      | "class_subclass_choice"
                      | "class_tool_proficiency_choice"
                      | "divine_order"
                      | "eldritch_invocations"
                      | "elemental_affinity"
                      | "elemental_fury"
                      | "elven_lineage"
                      | "equipment_purchase"
                      | "fiendish_legacy"
                      | "gnome_lineage"
                      | "hunters_prey"
                      | "origin_feat_magic_initiate_cantrip_choice"
                      | "origin_feat_magic_initiate_level_one_spell_choice"
                      | "origin_feat_magic_initiate_spellcasting_ability_choice"
                      | "origin_feat_proficiency_choice"
                      | "paladin_fighting_style"
                      | "primal_order"
                      | "ranger_fighting_style"
                      | "ranger_multiclass_skill_proficiency"
                      | "rogue_multiclass_skill_proficiency"
                      | "sorcerer_metamagic_options"
                      | "species_lineage_spellcasting_ability"
                      | "species_origin_feat_choice"
                      | "species_origin_feat_proficiency_choice"
                      | "species_trait_proficiency_choice"
                      | "weapon_mastery_options"
                      | "wizard_cantrip_choices"
                      | "wizard_prepared_spell_choices"
                      | "wizard_spellbook_choices";
                    readonly grantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                  }
                | {
                    readonly tag: "loadout";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                    readonly slot: "armor" | "shield" | "weapon";
                  };
              readonly cardinality:
                | {
                    readonly tag: "between";
                    readonly min: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"ChoiceMinimumCount">;
                    readonly max: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  }
                | {
                    readonly tag: "exactly";
                    readonly count: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  };
              readonly options: readonly {
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
                readonly unitRef?: {
                  readonly unitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedOption?:
                    | {
                        readonly kind: "huntersPrey";
                        readonly selection:
                          | "nearbyDifferentTargetSameWeaponAttack"
                          | "woundedTargetWeaponDamage";
                      }
                    | {
                        readonly kind: "attackRollDefense";
                        readonly selection:
                          | "opportunityAttackDisadvantage"
                          | "repeatAttackerAfterHitDisadvantage";
                      }
                    | {
                        readonly kind: "classFeatureOption";
                        readonly optionId: string &
                          import("effect/Brand").Brand<"CreationChoiceOptionId">;
                      };
                };
              }[];
            }
          | {
              readonly kind: "abilityScores";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.abilityScoreGeneration";
              };
              readonly methods: readonly (
                | "pointBuy"
                | "randomGeneration"
                | "standardArray"
              )[];
            }
          | {
              readonly kind: "progression";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.progression.initial";
              };
              readonly capabilities: {
                readonly singleClassLevelFrontiers: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly throughClassLevel: number &
                    import("effect/Brand").Brand<"CharacterClassLevel">;
                }[];
                readonly firstMulticlassLevelGains: readonly {
                  readonly startingClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly gainedClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                }[];
              };
              readonly classes: readonly {
                readonly classUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly hitPointDie: number;
              }[];
            }
        ),
        ...(
          | {
              readonly kind: "choice";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source:
                | {
                    readonly tag: "draft";
                    readonly path:
                      | "draft.alignment"
                      | "draft.background"
                      | "draft.draconicAncestry"
                      | "draft.languages"
                      | "draft.species"
                      | "draft.speciesSize";
                  }
                | {
                    readonly tag: "unitChoice";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
                    readonly choiceKey:
                      | "attack_roll_defense_choice"
                      | "background_ability_score_increase"
                      | "background_equipment_choice"
                      | "background_tool_choice"
                      | "bard_multiclass_musical_instrument_proficiency"
                      | "bard_multiclass_skill_proficiency"
                      | "blessed_strikes"
                      | "chosen_prepared_spell_access"
                      | "class_cantrip_choices"
                      | "class_equipment_choice"
                      | "class_feature_ability_score_increase_choice"
                      | "class_feature_feat_choice"
                      | "class_feature_language_choice"
                      | "class_feature_proficiency_choice"
                      | "class_prepared_spell_choices"
                      | "class_skill_proficiency_choice"
                      | "class_subclass_choice"
                      | "class_tool_proficiency_choice"
                      | "divine_order"
                      | "eldritch_invocations"
                      | "elemental_affinity"
                      | "elemental_fury"
                      | "elven_lineage"
                      | "equipment_purchase"
                      | "fiendish_legacy"
                      | "gnome_lineage"
                      | "hunters_prey"
                      | "origin_feat_magic_initiate_cantrip_choice"
                      | "origin_feat_magic_initiate_level_one_spell_choice"
                      | "origin_feat_magic_initiate_spellcasting_ability_choice"
                      | "origin_feat_proficiency_choice"
                      | "paladin_fighting_style"
                      | "primal_order"
                      | "ranger_fighting_style"
                      | "ranger_multiclass_skill_proficiency"
                      | "rogue_multiclass_skill_proficiency"
                      | "sorcerer_metamagic_options"
                      | "species_lineage_spellcasting_ability"
                      | "species_origin_feat_choice"
                      | "species_origin_feat_proficiency_choice"
                      | "species_trait_proficiency_choice"
                      | "weapon_mastery_options"
                      | "wizard_cantrip_choices"
                      | "wizard_prepared_spell_choices"
                      | "wizard_spellbook_choices";
                    readonly grantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                  }
                | {
                    readonly tag: "loadout";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                    readonly slot: "armor" | "shield" | "weapon";
                  };
              readonly cardinality:
                | {
                    readonly tag: "between";
                    readonly min: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"ChoiceMinimumCount">;
                    readonly max: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  }
                | {
                    readonly tag: "exactly";
                    readonly count: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  };
              readonly options: readonly {
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
                readonly unitRef?: {
                  readonly unitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedOption?:
                    | {
                        readonly kind: "huntersPrey";
                        readonly selection:
                          | "nearbyDifferentTargetSameWeaponAttack"
                          | "woundedTargetWeaponDamage";
                      }
                    | {
                        readonly kind: "attackRollDefense";
                        readonly selection:
                          | "opportunityAttackDisadvantage"
                          | "repeatAttackerAfterHitDisadvantage";
                      }
                    | {
                        readonly kind: "classFeatureOption";
                        readonly optionId: string &
                          import("effect/Brand").Brand<"CreationChoiceOptionId">;
                      };
                };
              }[];
            }
          | {
              readonly kind: "abilityScores";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.abilityScoreGeneration";
              };
              readonly methods: readonly (
                | "pointBuy"
                | "randomGeneration"
                | "standardArray"
              )[];
            }
          | {
              readonly kind: "progression";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.progression.initial";
              };
              readonly capabilities: {
                readonly singleClassLevelFrontiers: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly throughClassLevel: number &
                    import("effect/Brand").Brand<"CharacterClassLevel">;
                }[];
                readonly firstMulticlassLevelGains: readonly {
                  readonly startingClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly gainedClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                }[];
              };
              readonly classes: readonly {
                readonly classUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly hitPointDie: number;
              }[];
            }
        )[],
      ];
    }
  | {
      readonly tag: "invalid";
      readonly issues: readonly [
        (
          | {
              readonly tag: "illegalFinalization";
              readonly cause:
                | {
                    readonly tag: "draftIncomplete";
                  }
                | {
                    readonly tag: "conflictingSpeciesChoiceSources";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "missingDraconicAncestrySource";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "invalidDraconicAncestrySelection";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "multipleSpeciesLineageSources";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "invalidSpeciesLineageSelection";
                    readonly traitUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "multipleSpellcastingSlotPools";
                  }
                | {
                    readonly tag: "multiplePactMagicSlotPools";
                  };
            }
          | {
              readonly tag: "characterBuildProjection";
              readonly cause:
                | {
                    readonly tag: "missingStartingClassFacts";
                    readonly projection:
                      | "armorTraining"
                      | "characterBuild"
                      | "hitPoints"
                      | "proficiencies";
                    readonly classUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "missingHitPointMaximumGrantSourceUnit";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "rolledHitDieResultAboveHitDie";
                    readonly classUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly hitDieResult: number;
                    readonly hitDieSize: number;
                  }
                | {
                    readonly tag: "constitutionModifierAtGainAboveCurrent";
                    readonly characterLevel: number;
                    readonly constitutionModifierAtGain: number;
                    readonly constitutionModifier: number;
                  }
                | {
                    readonly tag: "constitutionModifierAtGainBelowEarlier";
                    readonly characterLevel: number;
                    readonly constitutionModifierAtGain: number;
                    readonly earlierCharacterLevel: number;
                    readonly earlierConstitutionModifierAtGain: number;
                  }
                | {
                    readonly tag: "unsupportedHitPointMaximumGrant";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "unsupportedClassFeatureLanguage";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly languageId: string;
                  }
                | {
                    readonly tag: "duplicateClassFeatureLanguage";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly language:
                      | "Abyssal"
                      | "Celestial"
                      | "Common"
                      | "Common Sign Language"
                      | "Deep Speech"
                      | "Draconic"
                      | "Druidic"
                      | "Dwarvish"
                      | "Elvish"
                      | "Giant"
                      | "Gnomish"
                      | "Goblin"
                      | "Halfling"
                      | "Infernal"
                      | "Orc"
                      | "Primordial"
                      | "Sylvan"
                      | "Thieves' Cant"
                      | "Undercommon";
                  }
                | {
                    readonly tag: "missingClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "classFeatureLanguageChoiceCountMismatch";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly mismatch:
                      | {
                          readonly tag: "missing";
                          readonly receivedCount: number &
                            import("effect/Brand").Brand<"NonNegativeInteger">;
                          readonly missingCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "extra";
                          readonly expectedCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                          readonly extraCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        };
                  }
                | {
                    readonly tag: "unsupportedClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string &
                      import("effect/Brand").Brand<"CreationChoiceOptionId">;
                  }
                | {
                    readonly tag: "duplicateClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly language:
                      | "Abyssal"
                      | "Celestial"
                      | "Common"
                      | "Common Sign Language"
                      | "Deep Speech"
                      | "Draconic"
                      | "Druidic"
                      | "Dwarvish"
                      | "Elvish"
                      | "Giant"
                      | "Gnomish"
                      | "Goblin"
                      | "Halfling"
                      | "Infernal"
                      | "Orc"
                      | "Primordial"
                      | "Sylvan"
                      | "Thieves' Cant"
                      | "Undercommon";
                  }
                | {
                    readonly tag: "unprojectableAbilityCheckBonus";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string;
                  }
                | {
                    readonly tag: "unsupportedEquipmentUnitId";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "unsupportedEquipmentCost";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly costGp: number;
                  }
                | {
                    readonly tag: "unsupportedStartingCurrency";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly coinsGp: number;
                  }
                | {
                    readonly tag: "currencySumOutsideCopperPieceAmountRange";
                    readonly source:
                      | "selectedEquipmentPurchases"
                      | "startingEquipmentGrants";
                    readonly components: readonly (number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">)[];
                  }
                | {
                    readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                    readonly availableCp: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">;
                    readonly purchaseCostCp: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">;
                  }
                | {
                    readonly tag: "unreadableUnit";
                    readonly role: "background" | "class" | "species";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly issues: readonly [
                      {
                        readonly code: "unsupportedUnitKind";
                      },
                      ...{
                        readonly code: "unsupportedUnitKind";
                      }[],
                    ];
                  }
                | {
                    readonly tag: "unknownUnit";
                    readonly role: "background" | "class" | "feat" | "species";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "abilityScoreCapExceeded";
                    readonly source: "background";
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly excess: number &
                      import("effect/Brand").Brand<"PositiveInteger">;
                  }
                | {
                    readonly tag: "abilityScoreCapExceeded";
                    readonly source: "classFeature";
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly maximum: number &
                      import("effect/Brand").Brand<"AbilityScore">;
                    readonly excess: number &
                      import("effect/Brand").Brand<"PositiveInteger">;
                  }
                | {
                    readonly tag: "unsupportedToolProficiency";
                    readonly source: "background" | "surfaceGrant";
                    readonly toolId: string;
                  }
                | {
                    readonly tag: "invalidChoiceOption";
                    readonly optionId: string;
                    readonly reason:
                      | {
                          readonly tag: "unsupportedAbility";
                        }
                      | {
                          readonly tag: "duplicateAbilities";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseValue";
                          readonly field: "increase";
                          readonly reason: "nonPositive" | "unsafeInteger";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseValue";
                          readonly field: "maximum";
                          readonly reason:
                            | "maximumOutOfRange"
                            | "nonPositive"
                            | "unsafeInteger";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseEncoding";
                        }
                      | {
                          readonly tag: "unsupportedWeaponCategory";
                        }
                      | {
                          readonly tag: "unsupportedArmorCategory";
                        }
                      | {
                          readonly tag: "unsupportedToolProficiencyId";
                        }
                      | {
                          readonly tag: "invalidProficiencyEncoding";
                        }
                      | {
                          readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                        };
                  };
            }
          | {
              readonly tag: "unsupportedFinalization";
              readonly cause:
                | {
                    readonly tag: "unsupportedBackground";
                  }
                | {
                    readonly tag: "unsupportedSpecies";
                  }
                | {
                    readonly tag: "speciesSizeMismatch";
                  }
                | {
                    readonly tag: "draconicAncestryMismatch";
                  }
                | {
                    readonly tag: "unsupportedProgression";
                  }
                | {
                    readonly tag: "unsupportedAbilityScoreGeneration";
                  }
                | {
                    readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                  }
                | {
                    readonly tag: "manifestLanguagesMismatch";
                  }
                | {
                    readonly tag: "manifestAlignmentMismatch";
                  }
                | {
                    readonly tag: "unsupportedChoices";
                  }
                | {
                    readonly tag: "selectedFeatPrerequisitesNotMet";
                  }
                | {
                    readonly tag: "duplicateMagicInitiateSpellList";
                  }
                | {
                    readonly tag: "missingSpellcastingFacts";
                  }
                | {
                    readonly tag: "preparedSpellSelectionMismatch";
                  }
                | {
                    readonly tag: "duplicateWizardSpellbookSelection";
                  }
                | {
                    readonly tag: "unsupportedEquipmentSelection";
                  };
            }
        ),
        ...(
          | {
              readonly tag: "illegalFinalization";
              readonly cause:
                | {
                    readonly tag: "draftIncomplete";
                  }
                | {
                    readonly tag: "conflictingSpeciesChoiceSources";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "missingDraconicAncestrySource";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "invalidDraconicAncestrySelection";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "multipleSpeciesLineageSources";
                    readonly speciesUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "invalidSpeciesLineageSelection";
                    readonly traitUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "multipleSpellcastingSlotPools";
                  }
                | {
                    readonly tag: "multiplePactMagicSlotPools";
                  };
            }
          | {
              readonly tag: "characterBuildProjection";
              readonly cause:
                | {
                    readonly tag: "missingStartingClassFacts";
                    readonly projection:
                      | "armorTraining"
                      | "characterBuild"
                      | "hitPoints"
                      | "proficiencies";
                    readonly classUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "missingHitPointMaximumGrantSourceUnit";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "rolledHitDieResultAboveHitDie";
                    readonly classUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly hitDieResult: number;
                    readonly hitDieSize: number;
                  }
                | {
                    readonly tag: "constitutionModifierAtGainAboveCurrent";
                    readonly characterLevel: number;
                    readonly constitutionModifierAtGain: number;
                    readonly constitutionModifier: number;
                  }
                | {
                    readonly tag: "constitutionModifierAtGainBelowEarlier";
                    readonly characterLevel: number;
                    readonly constitutionModifierAtGain: number;
                    readonly earlierCharacterLevel: number;
                    readonly earlierConstitutionModifierAtGain: number;
                  }
                | {
                    readonly tag: "unsupportedHitPointMaximumGrant";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "unsupportedClassFeatureLanguage";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly languageId: string;
                  }
                | {
                    readonly tag: "duplicateClassFeatureLanguage";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly language:
                      | "Abyssal"
                      | "Celestial"
                      | "Common"
                      | "Common Sign Language"
                      | "Deep Speech"
                      | "Draconic"
                      | "Druidic"
                      | "Dwarvish"
                      | "Elvish"
                      | "Giant"
                      | "Gnomish"
                      | "Goblin"
                      | "Halfling"
                      | "Infernal"
                      | "Orc"
                      | "Primordial"
                      | "Sylvan"
                      | "Thieves' Cant"
                      | "Undercommon";
                  }
                | {
                    readonly tag: "missingClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "classFeatureLanguageChoiceCountMismatch";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly mismatch:
                      | {
                          readonly tag: "missing";
                          readonly receivedCount: number &
                            import("effect/Brand").Brand<"NonNegativeInteger">;
                          readonly missingCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "extra";
                          readonly expectedCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                          readonly extraCount: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        };
                  }
                | {
                    readonly tag: "unsupportedClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string &
                      import("effect/Brand").Brand<"CreationChoiceOptionId">;
                  }
                | {
                    readonly tag: "duplicateClassFeatureLanguageChoice";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly language:
                      | "Abyssal"
                      | "Celestial"
                      | "Common"
                      | "Common Sign Language"
                      | "Deep Speech"
                      | "Draconic"
                      | "Druidic"
                      | "Dwarvish"
                      | "Elvish"
                      | "Giant"
                      | "Gnomish"
                      | "Goblin"
                      | "Halfling"
                      | "Infernal"
                      | "Orc"
                      | "Primordial"
                      | "Sylvan"
                      | "Thieves' Cant"
                      | "Undercommon";
                  }
                | {
                    readonly tag: "unprojectableAbilityCheckBonus";
                    readonly featureUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string;
                  }
                | {
                    readonly tag: "unsupportedEquipmentUnitId";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "unsupportedEquipmentCost";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly costGp: number;
                  }
                | {
                    readonly tag: "unsupportedStartingCurrency";
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly coinsGp: number;
                  }
                | {
                    readonly tag: "currencySumOutsideCopperPieceAmountRange";
                    readonly source:
                      | "selectedEquipmentPurchases"
                      | "startingEquipmentGrants";
                    readonly components: readonly (number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">)[];
                  }
                | {
                    readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                    readonly availableCp: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">;
                    readonly purchaseCostCp: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"CopperPieceAmount">;
                  }
                | {
                    readonly tag: "unreadableUnit";
                    readonly role: "background" | "class" | "species";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly issues: readonly [
                      {
                        readonly code: "unsupportedUnitKind";
                      },
                      ...{
                        readonly code: "unsupportedUnitKind";
                      }[],
                    ];
                  }
                | {
                    readonly tag: "unknownUnit";
                    readonly role: "background" | "class" | "feat" | "species";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                  }
                | {
                    readonly tag: "abilityScoreCapExceeded";
                    readonly source: "background";
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly excess: number &
                      import("effect/Brand").Brand<"PositiveInteger">;
                  }
                | {
                    readonly tag: "abilityScoreCapExceeded";
                    readonly source: "classFeature";
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly maximum: number &
                      import("effect/Brand").Brand<"AbilityScore">;
                    readonly excess: number &
                      import("effect/Brand").Brand<"PositiveInteger">;
                  }
                | {
                    readonly tag: "unsupportedToolProficiency";
                    readonly source: "background" | "surfaceGrant";
                    readonly toolId: string;
                  }
                | {
                    readonly tag: "invalidChoiceOption";
                    readonly optionId: string;
                    readonly reason:
                      | {
                          readonly tag: "unsupportedAbility";
                        }
                      | {
                          readonly tag: "duplicateAbilities";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseValue";
                          readonly field: "increase";
                          readonly reason: "nonPositive" | "unsafeInteger";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseValue";
                          readonly field: "maximum";
                          readonly reason:
                            | "maximumOutOfRange"
                            | "nonPositive"
                            | "unsafeInteger";
                        }
                      | {
                          readonly tag: "invalidAbilityScoreIncreaseEncoding";
                        }
                      | {
                          readonly tag: "unsupportedWeaponCategory";
                        }
                      | {
                          readonly tag: "unsupportedArmorCategory";
                        }
                      | {
                          readonly tag: "unsupportedToolProficiencyId";
                        }
                      | {
                          readonly tag: "invalidProficiencyEncoding";
                        }
                      | {
                          readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                        };
                  };
            }
          | {
              readonly tag: "unsupportedFinalization";
              readonly cause:
                | {
                    readonly tag: "unsupportedBackground";
                  }
                | {
                    readonly tag: "unsupportedSpecies";
                  }
                | {
                    readonly tag: "speciesSizeMismatch";
                  }
                | {
                    readonly tag: "draconicAncestryMismatch";
                  }
                | {
                    readonly tag: "unsupportedProgression";
                  }
                | {
                    readonly tag: "unsupportedAbilityScoreGeneration";
                  }
                | {
                    readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                  }
                | {
                    readonly tag: "manifestLanguagesMismatch";
                  }
                | {
                    readonly tag: "manifestAlignmentMismatch";
                  }
                | {
                    readonly tag: "unsupportedChoices";
                  }
                | {
                    readonly tag: "selectedFeatPrerequisitesNotMet";
                  }
                | {
                    readonly tag: "duplicateMagicInitiateSpellList";
                  }
                | {
                    readonly tag: "missingSpellcastingFacts";
                  }
                | {
                    readonly tag: "preparedSpellSelectionMismatch";
                  }
                | {
                    readonly tag: "duplicateWizardSpellbookSelection";
                  }
                | {
                    readonly tag: "unsupportedEquipmentSelection";
                  };
            }
        )[],
      ];
    },
  Schema.SchemaError
>;
export declare const decodeCharacterCreationBatchFact: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => Result.Result<
  | {
      readonly tag: "accepted";
      readonly frontier: {
        readonly holes: readonly (
          | {
              readonly kind: "choice";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source:
                | {
                    readonly tag: "draft";
                    readonly path:
                      | "draft.alignment"
                      | "draft.background"
                      | "draft.draconicAncestry"
                      | "draft.languages"
                      | "draft.species"
                      | "draft.speciesSize";
                  }
                | {
                    readonly tag: "unitChoice";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
                    readonly choiceKey:
                      | "attack_roll_defense_choice"
                      | "background_ability_score_increase"
                      | "background_equipment_choice"
                      | "background_tool_choice"
                      | "bard_multiclass_musical_instrument_proficiency"
                      | "bard_multiclass_skill_proficiency"
                      | "blessed_strikes"
                      | "chosen_prepared_spell_access"
                      | "class_cantrip_choices"
                      | "class_equipment_choice"
                      | "class_feature_ability_score_increase_choice"
                      | "class_feature_feat_choice"
                      | "class_feature_language_choice"
                      | "class_feature_proficiency_choice"
                      | "class_prepared_spell_choices"
                      | "class_skill_proficiency_choice"
                      | "class_subclass_choice"
                      | "class_tool_proficiency_choice"
                      | "divine_order"
                      | "eldritch_invocations"
                      | "elemental_affinity"
                      | "elemental_fury"
                      | "elven_lineage"
                      | "equipment_purchase"
                      | "fiendish_legacy"
                      | "gnome_lineage"
                      | "hunters_prey"
                      | "origin_feat_magic_initiate_cantrip_choice"
                      | "origin_feat_magic_initiate_level_one_spell_choice"
                      | "origin_feat_magic_initiate_spellcasting_ability_choice"
                      | "origin_feat_proficiency_choice"
                      | "paladin_fighting_style"
                      | "primal_order"
                      | "ranger_fighting_style"
                      | "ranger_multiclass_skill_proficiency"
                      | "rogue_multiclass_skill_proficiency"
                      | "sorcerer_metamagic_options"
                      | "species_lineage_spellcasting_ability"
                      | "species_origin_feat_choice"
                      | "species_origin_feat_proficiency_choice"
                      | "species_trait_proficiency_choice"
                      | "weapon_mastery_options"
                      | "wizard_cantrip_choices"
                      | "wizard_prepared_spell_choices"
                      | "wizard_spellbook_choices";
                    readonly grantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                  }
                | {
                    readonly tag: "loadout";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                    readonly slot: "armor" | "shield" | "weapon";
                  };
              readonly cardinality:
                | {
                    readonly tag: "between";
                    readonly min: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"ChoiceMinimumCount">;
                    readonly max: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  }
                | {
                    readonly tag: "exactly";
                    readonly count: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  };
              readonly options: readonly {
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
                readonly unitRef?: {
                  readonly unitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedOption?:
                    | {
                        readonly kind: "huntersPrey";
                        readonly selection:
                          | "nearbyDifferentTargetSameWeaponAttack"
                          | "woundedTargetWeaponDamage";
                      }
                    | {
                        readonly kind: "attackRollDefense";
                        readonly selection:
                          | "opportunityAttackDisadvantage"
                          | "repeatAttackerAfterHitDisadvantage";
                      }
                    | {
                        readonly kind: "classFeatureOption";
                        readonly optionId: string &
                          import("effect/Brand").Brand<"CreationChoiceOptionId">;
                      };
                };
              }[];
            }
          | {
              readonly kind: "abilityScores";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.abilityScoreGeneration";
              };
              readonly methods: readonly (
                | "pointBuy"
                | "randomGeneration"
                | "standardArray"
              )[];
            }
          | {
              readonly kind: "progression";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.progression.initial";
              };
              readonly capabilities: {
                readonly singleClassLevelFrontiers: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly throughClassLevel: number &
                    import("effect/Brand").Brand<"CharacterClassLevel">;
                }[];
                readonly firstMulticlassLevelGains: readonly {
                  readonly startingClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly gainedClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                }[];
              };
              readonly classes: readonly {
                readonly classUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly hitPointDie: number;
              }[];
            }
        )[];
      };
      readonly finalization:
        | {
            readonly tag: "ready";
            readonly build: {
              readonly progression: {
                readonly startingClass: string &
                  import("effect/Brand").Brand<"UnitId"> &
                  import("effect/Brand").Brand<"ClassUnitId">;
                readonly advancements: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId"> &
                    import("effect/Brand").Brand<"ClassUnitId">;
                  readonly hitPointRule:
                    | {
                        readonly tag: "fixedHigherLevelGain";
                      }
                    | {
                        readonly tag: "rolledHigherLevelGain";
                        readonly hitDieResult: number &
                          import("effect/Brand").Brand<"PositiveInteger"> &
                          import("effect/Brand").Brand<"DieRollResult">;
                      };
                  readonly constitutionModifierAtGain: number;
                }[];
              };
              readonly background: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly species: string & import("effect/Brand").Brand<"UnitId">;
              readonly speciesSize?: "medium" | "small";
              readonly speciesChoiceFacts?:
                | {
                    readonly draconicAncestry: {
                      readonly kind: "draconicAncestry";
                      readonly ancestorId: string &
                        import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
                    };
                  }
                | {
                    readonly speciesLineage: {
                      readonly kind: "speciesLineage";
                      readonly lineageId:
                        | "abyssal"
                        | "chthonic"
                        | "drow"
                        | "forest_gnome"
                        | "high_elf"
                        | "infernal"
                        | "rock_gnome"
                        | "wood_elf";
                      readonly spellcastingAbility: "cha" | "int" | "wis";
                    };
                  };
              readonly originLanguages: import("@dnd/shared/game-facts").CharacterStartingLanguages;
              readonly classFeatureLanguages: readonly {
                readonly kind:
                  | "classFeatureLanguageChoice"
                  | "classFeatureLanguageGrant";
                readonly sourceUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly language:
                  | "Abyssal"
                  | "Celestial"
                  | "Common"
                  | "Common Sign Language"
                  | "Deep Speech"
                  | "Draconic"
                  | "Druidic"
                  | "Dwarvish"
                  | "Elvish"
                  | "Giant"
                  | "Gnomish"
                  | "Goblin"
                  | "Halfling"
                  | "Infernal"
                  | "Orc"
                  | "Primordial"
                  | "Sylvan"
                  | "Thieves' Cant"
                  | "Undercommon";
              }[];
              readonly alignment: {
                readonly order: "chaotic" | "lawful" | "neutral";
                readonly morality: "evil" | "good" | "neutral";
              };
              readonly abilityScores: {
                readonly str: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly dex: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly con: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly int: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly wis: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly cha: number &
                  import("effect/Brand").Brand<"AbilityScore">;
              };
              readonly proficiencyChoices: readonly (
                | {
                    readonly kind: "skill";
                    readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
                  }
                | {
                    readonly kind: "skill_expertise";
                    readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
                  }
                | {
                    readonly kind: "weapon_category";
                    readonly category: "martial" | "simple";
                  }
                | {
                    readonly kind: "armor_category";
                    readonly category: "heavy" | "light" | "medium" | "shield";
                  }
                | {
                    readonly kind: "tool";
                    readonly toolId: string &
                      import("effect/Brand").Brand<"ToolProficiencyId">;
                  }
              )[];
              readonly features: readonly (
                | {
                    readonly kind: "selectedPreparedSpellAccess";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellIds: readonly [
                      string & import("effect/Brand").Brand<"UnitId">,
                      string & import("effect/Brand").Brand<"UnitId">,
                    ];
                  }
                | {
                    readonly kind: "selectedClassChoice";
                    readonly selectedFromGrantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly selectedOption?:
                      | {
                          readonly kind: "huntersPrey";
                          readonly selection:
                            | "nearbyDifferentTargetSameWeaponAttack"
                            | "woundedTargetWeaponDamage";
                        }
                      | {
                          readonly kind: "attackRollDefense";
                          readonly selection:
                            | "opportunityAttackDisadvantage"
                            | "repeatAttackerAfterHitDisadvantage";
                        }
                      | {
                          readonly kind: "classFeatureOption";
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        };
                  }
                | {
                    readonly kind: "selectedEldritchInvocation";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly selection:
                      | {
                          readonly kind: "nonRepeatable";
                          readonly invocationId: string &
                            import("effect/Brand").Brand<"EldritchInvocationId">;
                        }
                      | {
                          readonly kind: "repeatable";
                          readonly invocationId: string &
                            import("effect/Brand").Brand<"EldritchInvocationId">;
                          readonly repeatableChoice:
                            | {
                                readonly kind: "knownWarlockCantrip";
                                readonly cantripId: string &
                                  import("effect/Brand").Brand<"UnitId">;
                              }
                            | {
                                readonly kind: "originFeat";
                                readonly featUnitId: string &
                                  import("effect/Brand").Brand<"UnitId">;
                              };
                        };
                  }
                | {
                    readonly kind: "selectedSorcererMetamagicOption";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string &
                      import("effect/Brand").Brand<"SorcererMetamagicOptionId">;
                  }
                | {
                    readonly kind: "abilityCheckBonus";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly skills: readonly import("@dnd/shared/game-facts").SurfaceSkill[];
                    readonly bonus: {
                      readonly kind: "abilityModifier";
                      readonly ability:
                        | "cha"
                        | "con"
                        | "dex"
                        | "int"
                        | "str"
                        | "wis";
                      readonly minimum: number;
                    };
                  }
              )[];
              readonly spellcasting?: {
                readonly sources: readonly [
                  {
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellcastingAbility:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly cantrips: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellbook: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly preparedSpells: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellcastingFocuses: readonly (
                      | "arcane_focus"
                      | "book_of_shadows"
                      | "druidic_focus"
                      | "holy_symbol"
                      | "musical_instrument"
                      | "spellbook"
                    )[];
                    readonly bookOfShadows?: {
                      readonly tag: "bookOfShadows";
                      readonly cantrips: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly ritualSpells: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly spellcastingFocus: "book_of_shadows";
                    };
                  },
                  ...{
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellcastingAbility:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly cantrips: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellbook: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly preparedSpells: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellcastingFocuses: readonly (
                      | "arcane_focus"
                      | "book_of_shadows"
                      | "druidic_focus"
                      | "holy_symbol"
                      | "musical_instrument"
                      | "spellbook"
                    )[];
                    readonly bookOfShadows?: {
                      readonly tag: "bookOfShadows";
                      readonly cantrips: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly ritualSpells: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly spellcastingFocus: "book_of_shadows";
                    };
                  }[],
                ];
                readonly slotPools: {
                  readonly spellcasting?: {
                    readonly kind: "spellcasting";
                    readonly slots: readonly {
                      readonly spellLevel: number;
                      readonly count: number;
                    }[];
                  };
                  readonly pactMagic?: {
                    readonly kind: "pactMagic";
                    readonly slotLevel: number;
                    readonly count: number;
                  };
                };
              };
              readonly magicInitiateSpellAccesses: readonly {
                readonly featUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly spellcastingAbility: "cha" | "int" | "wis";
                readonly cantrips: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly levelOneSpell: string &
                  import("effect/Brand").Brand<"UnitId">;
              }[];
              readonly equipment: {
                readonly owned: readonly (
                  | {
                      readonly kind: "itemInstance";
                      readonly instanceId: string &
                        import("effect/Brand").Brand<"OwnedItemInstanceId">;
                      readonly definitionId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly remaining: number &
                        import("effect/Brand").Brand<"ResourceCount">;
                      readonly dawnRecharge?: {
                        readonly poolId: string &
                          import("effect/Brand").Brand<"ItemChargePoolId">;
                        readonly consumedOccurrenceIds: readonly [
                          string &
                            import("effect/Brand").Brand<"DawnOccurrenceId">,
                          ...(string &
                            import("effect/Brand").Brand<"DawnOccurrenceId">)[],
                        ];
                      };
                    }
                  | {
                      readonly kind: "catalogItem";
                      readonly itemId: (
                        | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      ) &
                        import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "authoredCatalogItem";
                      readonly itemId: (
                        | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      ) &
                        import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                      readonly authoredItemId: string;
                      readonly spellcastingFocusKind: "arcane";
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "authoredStartingItem";
                      readonly itemName: string;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "selectedToolItem";
                      readonly toolProficiencyId: (
                        | "alchemists_supplies"
                        | "brewers_supplies"
                        | "calligraphers_supplies"
                        | "carpenters_tools"
                        | "cartographers_tools"
                        | "cobblers_tools"
                        | "cooks_utensils"
                        | "disguise_kit"
                        | "forgery_kit"
                        | "glassblowers_tools"
                        | "herbalism_kit"
                        | "jewelers_tools"
                        | "leatherworkers_tools"
                        | "masons_tools"
                        | "navigators_tools"
                        | "painters_supplies"
                        | "poisoners_kit"
                        | "potters_tools"
                        | "smiths_tools"
                        | "thieves_tools"
                        | "tinkers_tools"
                        | "tool_bagpipes"
                        | "tool_dice_set"
                        | "tool_dragonchess_set"
                        | "tool_drum"
                        | "tool_dulcimer"
                        | "tool_flute"
                        | "tool_horn"
                        | "tool_lute"
                        | "tool_lyre"
                        | "tool_pan_flute"
                        | "tool_playing_card_set"
                        | "tool_shawm"
                        | "tool_three_dragon_ante_set"
                        | "tool_viol"
                        | "weavers_tools"
                        | "woodcarvers_tools"
                      ) &
                        import("effect/Brand").Brand<"ToolProficiencyId">;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                )[];
                readonly loadout: {
                  readonly heldItem?: {
                    readonly instanceId: string &
                      import("effect/Brand").Brand<"OwnedItemInstanceId">;
                    readonly hand: "left" | "right";
                  };
                  readonly armor?: `armor:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                    import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  readonly shield?: `shield:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                    import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  readonly weapon?: {
                    readonly itemId: `main:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                      import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                    readonly grip: "one_handed" | "two_handed";
                  };
                  readonly offHandWeapon?: {
                    readonly itemId: `off:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                      import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  };
                };
                readonly startingEquipmentCurrencyRemainderCp: number &
                  import("effect/Brand").Brand<"NonNegativeInteger"> &
                  import("effect/Brand").Brand<"CopperPieceAmount">;
              };
            };
          }
        | {
            readonly tag: "incomplete";
            readonly blockingHoleIds: readonly [
              CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">,
              ...(CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">)[],
            ];
          }
        | {
            readonly tag: "invalid";
            readonly issues: readonly [
              (
                | {
                    readonly tag: "illegalFinalization";
                    readonly cause:
                      | {
                          readonly tag: "draftIncomplete";
                        }
                      | {
                          readonly tag: "conflictingSpeciesChoiceSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingDraconicAncestrySource";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidDraconicAncestrySelection";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpeciesLineageSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidSpeciesLineageSelection";
                          readonly traitUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpellcastingSlotPools";
                        }
                      | {
                          readonly tag: "multiplePactMagicSlotPools";
                        };
                  }
                | {
                    readonly tag: "characterBuildProjection";
                    readonly cause:
                      | {
                          readonly tag: "missingStartingClassFacts";
                          readonly projection:
                            | "armorTraining"
                            | "characterBuild"
                            | "hitPoints"
                            | "proficiencies";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingHitPointMaximumGrantSourceUnit";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "rolledHitDieResultAboveHitDie";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly hitDieResult: number;
                          readonly hitDieSize: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainAboveCurrent";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly constitutionModifier: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainBelowEarlier";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly earlierCharacterLevel: number;
                          readonly earlierConstitutionModifierAtGain: number;
                        }
                      | {
                          readonly tag: "unsupportedHitPointMaximumGrant";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly languageId: string;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "missingClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "classFeatureLanguageChoiceCountMismatch";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly mismatch:
                            | {
                                readonly tag: "missing";
                                readonly receivedCount: number &
                                  import("effect/Brand").Brand<"NonNegativeInteger">;
                                readonly missingCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              }
                            | {
                                readonly tag: "extra";
                                readonly expectedCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                                readonly extraCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              };
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "unprojectableAbilityCheckBonus";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentUnitId";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentCost";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly costGp: number;
                        }
                      | {
                          readonly tag: "unsupportedStartingCurrency";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly coinsGp: number;
                        }
                      | {
                          readonly tag: "currencySumOutsideCopperPieceAmountRange";
                          readonly source:
                            | "selectedEquipmentPurchases"
                            | "startingEquipmentGrants";
                          readonly components: readonly (number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">)[];
                        }
                      | {
                          readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                          readonly availableCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                          readonly purchaseCostCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                        }
                      | {
                          readonly tag: "unreadableUnit";
                          readonly role: "background" | "class" | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly issues: readonly [
                            {
                              readonly code: "unsupportedUnitKind";
                            },
                            ...{
                              readonly code: "unsupportedUnitKind";
                            }[],
                          ];
                        }
                      | {
                          readonly tag: "unknownUnit";
                          readonly role:
                            | "background"
                            | "class"
                            | "feat"
                            | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "background";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "classFeature";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly maximum: number &
                            import("effect/Brand").Brand<"AbilityScore">;
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "unsupportedToolProficiency";
                          readonly source: "background" | "surfaceGrant";
                          readonly toolId: string;
                        }
                      | {
                          readonly tag: "invalidChoiceOption";
                          readonly optionId: string;
                          readonly reason:
                            | {
                                readonly tag: "unsupportedAbility";
                              }
                            | {
                                readonly tag: "duplicateAbilities";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "increase";
                                readonly reason:
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "maximum";
                                readonly reason:
                                  | "maximumOutOfRange"
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseEncoding";
                              }
                            | {
                                readonly tag: "unsupportedWeaponCategory";
                              }
                            | {
                                readonly tag: "unsupportedArmorCategory";
                              }
                            | {
                                readonly tag: "unsupportedToolProficiencyId";
                              }
                            | {
                                readonly tag: "invalidProficiencyEncoding";
                              }
                            | {
                                readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                              };
                        };
                  }
                | {
                    readonly tag: "unsupportedFinalization";
                    readonly cause:
                      | {
                          readonly tag: "unsupportedBackground";
                        }
                      | {
                          readonly tag: "unsupportedSpecies";
                        }
                      | {
                          readonly tag: "speciesSizeMismatch";
                        }
                      | {
                          readonly tag: "draconicAncestryMismatch";
                        }
                      | {
                          readonly tag: "unsupportedProgression";
                        }
                      | {
                          readonly tag: "unsupportedAbilityScoreGeneration";
                        }
                      | {
                          readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                        }
                      | {
                          readonly tag: "manifestLanguagesMismatch";
                        }
                      | {
                          readonly tag: "manifestAlignmentMismatch";
                        }
                      | {
                          readonly tag: "unsupportedChoices";
                        }
                      | {
                          readonly tag: "selectedFeatPrerequisitesNotMet";
                        }
                      | {
                          readonly tag: "duplicateMagicInitiateSpellList";
                        }
                      | {
                          readonly tag: "missingSpellcastingFacts";
                        }
                      | {
                          readonly tag: "preparedSpellSelectionMismatch";
                        }
                      | {
                          readonly tag: "duplicateWizardSpellbookSelection";
                        }
                      | {
                          readonly tag: "unsupportedEquipmentSelection";
                        };
                  }
              ),
              ...(
                | {
                    readonly tag: "illegalFinalization";
                    readonly cause:
                      | {
                          readonly tag: "draftIncomplete";
                        }
                      | {
                          readonly tag: "conflictingSpeciesChoiceSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingDraconicAncestrySource";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidDraconicAncestrySelection";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpeciesLineageSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidSpeciesLineageSelection";
                          readonly traitUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpellcastingSlotPools";
                        }
                      | {
                          readonly tag: "multiplePactMagicSlotPools";
                        };
                  }
                | {
                    readonly tag: "characterBuildProjection";
                    readonly cause:
                      | {
                          readonly tag: "missingStartingClassFacts";
                          readonly projection:
                            | "armorTraining"
                            | "characterBuild"
                            | "hitPoints"
                            | "proficiencies";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingHitPointMaximumGrantSourceUnit";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "rolledHitDieResultAboveHitDie";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly hitDieResult: number;
                          readonly hitDieSize: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainAboveCurrent";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly constitutionModifier: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainBelowEarlier";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly earlierCharacterLevel: number;
                          readonly earlierConstitutionModifierAtGain: number;
                        }
                      | {
                          readonly tag: "unsupportedHitPointMaximumGrant";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly languageId: string;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "missingClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "classFeatureLanguageChoiceCountMismatch";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly mismatch:
                            | {
                                readonly tag: "missing";
                                readonly receivedCount: number &
                                  import("effect/Brand").Brand<"NonNegativeInteger">;
                                readonly missingCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              }
                            | {
                                readonly tag: "extra";
                                readonly expectedCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                                readonly extraCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              };
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "unprojectableAbilityCheckBonus";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentUnitId";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentCost";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly costGp: number;
                        }
                      | {
                          readonly tag: "unsupportedStartingCurrency";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly coinsGp: number;
                        }
                      | {
                          readonly tag: "currencySumOutsideCopperPieceAmountRange";
                          readonly source:
                            | "selectedEquipmentPurchases"
                            | "startingEquipmentGrants";
                          readonly components: readonly (number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">)[];
                        }
                      | {
                          readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                          readonly availableCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                          readonly purchaseCostCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                        }
                      | {
                          readonly tag: "unreadableUnit";
                          readonly role: "background" | "class" | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly issues: readonly [
                            {
                              readonly code: "unsupportedUnitKind";
                            },
                            ...{
                              readonly code: "unsupportedUnitKind";
                            }[],
                          ];
                        }
                      | {
                          readonly tag: "unknownUnit";
                          readonly role:
                            | "background"
                            | "class"
                            | "feat"
                            | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "background";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "classFeature";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly maximum: number &
                            import("effect/Brand").Brand<"AbilityScore">;
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "unsupportedToolProficiency";
                          readonly source: "background" | "surfaceGrant";
                          readonly toolId: string;
                        }
                      | {
                          readonly tag: "invalidChoiceOption";
                          readonly optionId: string;
                          readonly reason:
                            | {
                                readonly tag: "unsupportedAbility";
                              }
                            | {
                                readonly tag: "duplicateAbilities";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "increase";
                                readonly reason:
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "maximum";
                                readonly reason:
                                  | "maximumOutOfRange"
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseEncoding";
                              }
                            | {
                                readonly tag: "unsupportedWeaponCategory";
                              }
                            | {
                                readonly tag: "unsupportedArmorCategory";
                              }
                            | {
                                readonly tag: "unsupportedToolProficiencyId";
                              }
                            | {
                                readonly tag: "invalidProficiencyEncoding";
                              }
                            | {
                                readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                              };
                        };
                  }
                | {
                    readonly tag: "unsupportedFinalization";
                    readonly cause:
                      | {
                          readonly tag: "unsupportedBackground";
                        }
                      | {
                          readonly tag: "unsupportedSpecies";
                        }
                      | {
                          readonly tag: "speciesSizeMismatch";
                        }
                      | {
                          readonly tag: "draconicAncestryMismatch";
                        }
                      | {
                          readonly tag: "unsupportedProgression";
                        }
                      | {
                          readonly tag: "unsupportedAbilityScoreGeneration";
                        }
                      | {
                          readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                        }
                      | {
                          readonly tag: "manifestLanguagesMismatch";
                        }
                      | {
                          readonly tag: "manifestAlignmentMismatch";
                        }
                      | {
                          readonly tag: "unsupportedChoices";
                        }
                      | {
                          readonly tag: "selectedFeatPrerequisitesNotMet";
                        }
                      | {
                          readonly tag: "duplicateMagicInitiateSpellList";
                        }
                      | {
                          readonly tag: "missingSpellcastingFacts";
                        }
                      | {
                          readonly tag: "preparedSpellSelectionMismatch";
                        }
                      | {
                          readonly tag: "duplicateWizardSpellbookSelection";
                        }
                      | {
                          readonly tag: "unsupportedEquipmentSelection";
                        };
                  }
              )[],
            ];
          };
    }
  | {
      readonly tag: "rejected";
      readonly frontier: {
        readonly holes: readonly (
          | {
              readonly kind: "choice";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source:
                | {
                    readonly tag: "draft";
                    readonly path:
                      | "draft.alignment"
                      | "draft.background"
                      | "draft.draconicAncestry"
                      | "draft.languages"
                      | "draft.species"
                      | "draft.speciesSize";
                  }
                | {
                    readonly tag: "unitChoice";
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"UnitChoiceSourceUnitId">;
                    readonly choiceKey:
                      | "attack_roll_defense_choice"
                      | "background_ability_score_increase"
                      | "background_equipment_choice"
                      | "background_tool_choice"
                      | "bard_multiclass_musical_instrument_proficiency"
                      | "bard_multiclass_skill_proficiency"
                      | "blessed_strikes"
                      | "chosen_prepared_spell_access"
                      | "class_cantrip_choices"
                      | "class_equipment_choice"
                      | "class_feature_ability_score_increase_choice"
                      | "class_feature_feat_choice"
                      | "class_feature_language_choice"
                      | "class_feature_proficiency_choice"
                      | "class_prepared_spell_choices"
                      | "class_skill_proficiency_choice"
                      | "class_subclass_choice"
                      | "class_tool_proficiency_choice"
                      | "divine_order"
                      | "eldritch_invocations"
                      | "elemental_affinity"
                      | "elemental_fury"
                      | "elven_lineage"
                      | "equipment_purchase"
                      | "fiendish_legacy"
                      | "gnome_lineage"
                      | "hunters_prey"
                      | "origin_feat_magic_initiate_cantrip_choice"
                      | "origin_feat_magic_initiate_level_one_spell_choice"
                      | "origin_feat_magic_initiate_spellcasting_ability_choice"
                      | "origin_feat_proficiency_choice"
                      | "paladin_fighting_style"
                      | "primal_order"
                      | "ranger_fighting_style"
                      | "ranger_multiclass_skill_proficiency"
                      | "rogue_multiclass_skill_proficiency"
                      | "sorcerer_metamagic_options"
                      | "species_lineage_spellcasting_ability"
                      | "species_origin_feat_choice"
                      | "species_origin_feat_proficiency_choice"
                      | "species_trait_proficiency_choice"
                      | "weapon_mastery_options"
                      | "wizard_cantrip_choices"
                      | "wizard_prepared_spell_choices"
                      | "wizard_spellbook_choices";
                    readonly grantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                  }
                | {
                    readonly tag: "loadout";
                    readonly equipmentUnitId: string &
                      import("effect/Brand").Brand<"UnitId"> &
                      import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                    readonly slot: "armor" | "shield" | "weapon";
                  };
              readonly cardinality:
                | {
                    readonly tag: "between";
                    readonly min: number &
                      import("effect/Brand").Brand<"NonNegativeInteger"> &
                      import("effect/Brand").Brand<"ChoiceMinimumCount">;
                    readonly max: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  }
                | {
                    readonly tag: "exactly";
                    readonly count: number &
                      import("effect/Brand").Brand<"ChoiceCount">;
                  };
              readonly options: readonly {
                readonly optionId: string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">;
                readonly unitRef?: {
                  readonly unitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedOption?:
                    | {
                        readonly kind: "huntersPrey";
                        readonly selection:
                          | "nearbyDifferentTargetSameWeaponAttack"
                          | "woundedTargetWeaponDamage";
                      }
                    | {
                        readonly kind: "attackRollDefense";
                        readonly selection:
                          | "opportunityAttackDisadvantage"
                          | "repeatAttackerAfterHitDisadvantage";
                      }
                    | {
                        readonly kind: "classFeatureOption";
                        readonly optionId: string &
                          import("effect/Brand").Brand<"CreationChoiceOptionId">;
                      };
                };
              }[];
            }
          | {
              readonly kind: "abilityScores";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.abilityScoreGeneration";
              };
              readonly methods: readonly (
                | "pointBuy"
                | "randomGeneration"
                | "standardArray"
              )[];
            }
          | {
              readonly kind: "progression";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly source: {
                readonly tag: "draft";
                readonly path: "draft.progression.initial";
              };
              readonly capabilities: {
                readonly singleClassLevelFrontiers: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly throughClassLevel: number &
                    import("effect/Brand").Brand<"CharacterClassLevel">;
                }[];
                readonly firstMulticlassLevelGains: readonly {
                  readonly startingClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly gainedClassUnitId: string &
                    import("effect/Brand").Brand<"UnitId">;
                }[];
              };
              readonly classes: readonly {
                readonly classUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly hitPointDie: number;
              }[];
            }
        )[];
      };
      readonly issues: readonly [
        (
          | {
              readonly tag: "illegalFill";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly fillIndex: number &
                import("effect/Brand").Brand<"Index"> &
                import("effect/Brand").Brand<"FillIndex">;
              readonly code:
                | "duplicateFill"
                | "invalidAbilityScores"
                | "invalidChoice"
                | "invalidClassReference"
                | "rolledHitDieResultAboveHitDie"
                | "tooFewChoices"
                | "tooManyChoices"
                | "unknownHole"
                | "unsupportedChoice"
                | "unsupportedClassPath"
                | "wrongFillKind";
            }
          | {
              readonly tag: "illegalBatch";
              readonly code: "staleRevision";
            }
        ),
        ...(
          | {
              readonly tag: "illegalFill";
              readonly holeId: CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">;
              readonly fillIndex: number &
                import("effect/Brand").Brand<"Index"> &
                import("effect/Brand").Brand<"FillIndex">;
              readonly code:
                | "duplicateFill"
                | "invalidAbilityScores"
                | "invalidChoice"
                | "invalidClassReference"
                | "rolledHitDieResultAboveHitDie"
                | "tooFewChoices"
                | "tooManyChoices"
                | "unknownHole"
                | "unsupportedChoice"
                | "unsupportedClassPath"
                | "wrongFillKind";
            }
          | {
              readonly tag: "illegalBatch";
              readonly code: "staleRevision";
            }
        )[],
      ];
      readonly finalization:
        | {
            readonly tag: "ready";
            readonly build: {
              readonly progression: {
                readonly startingClass: string &
                  import("effect/Brand").Brand<"UnitId"> &
                  import("effect/Brand").Brand<"ClassUnitId">;
                readonly advancements: readonly {
                  readonly classUnitId: string &
                    import("effect/Brand").Brand<"UnitId"> &
                    import("effect/Brand").Brand<"ClassUnitId">;
                  readonly hitPointRule:
                    | {
                        readonly tag: "fixedHigherLevelGain";
                      }
                    | {
                        readonly tag: "rolledHigherLevelGain";
                        readonly hitDieResult: number &
                          import("effect/Brand").Brand<"PositiveInteger"> &
                          import("effect/Brand").Brand<"DieRollResult">;
                      };
                  readonly constitutionModifierAtGain: number;
                }[];
              };
              readonly background: string &
                import("effect/Brand").Brand<"UnitId">;
              readonly species: string & import("effect/Brand").Brand<"UnitId">;
              readonly speciesSize?: "medium" | "small";
              readonly speciesChoiceFacts?:
                | {
                    readonly draconicAncestry: {
                      readonly kind: "draconicAncestry";
                      readonly ancestorId: string &
                        import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
                    };
                  }
                | {
                    readonly speciesLineage: {
                      readonly kind: "speciesLineage";
                      readonly lineageId:
                        | "abyssal"
                        | "chthonic"
                        | "drow"
                        | "forest_gnome"
                        | "high_elf"
                        | "infernal"
                        | "rock_gnome"
                        | "wood_elf";
                      readonly spellcastingAbility: "cha" | "int" | "wis";
                    };
                  };
              readonly originLanguages: import("@dnd/shared/game-facts").CharacterStartingLanguages;
              readonly classFeatureLanguages: readonly {
                readonly kind:
                  | "classFeatureLanguageChoice"
                  | "classFeatureLanguageGrant";
                readonly sourceUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly language:
                  | "Abyssal"
                  | "Celestial"
                  | "Common"
                  | "Common Sign Language"
                  | "Deep Speech"
                  | "Draconic"
                  | "Druidic"
                  | "Dwarvish"
                  | "Elvish"
                  | "Giant"
                  | "Gnomish"
                  | "Goblin"
                  | "Halfling"
                  | "Infernal"
                  | "Orc"
                  | "Primordial"
                  | "Sylvan"
                  | "Thieves' Cant"
                  | "Undercommon";
              }[];
              readonly alignment: {
                readonly order: "chaotic" | "lawful" | "neutral";
                readonly morality: "evil" | "good" | "neutral";
              };
              readonly abilityScores: {
                readonly str: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly dex: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly con: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly int: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly wis: number &
                  import("effect/Brand").Brand<"AbilityScore">;
                readonly cha: number &
                  import("effect/Brand").Brand<"AbilityScore">;
              };
              readonly proficiencyChoices: readonly (
                | {
                    readonly kind: "skill";
                    readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
                  }
                | {
                    readonly kind: "skill_expertise";
                    readonly skill: import("@dnd/shared/game-facts").SurfaceSkill;
                  }
                | {
                    readonly kind: "weapon_category";
                    readonly category: "martial" | "simple";
                  }
                | {
                    readonly kind: "armor_category";
                    readonly category: "heavy" | "light" | "medium" | "shield";
                  }
                | {
                    readonly kind: "tool";
                    readonly toolId: string &
                      import("effect/Brand").Brand<"ToolProficiencyId">;
                  }
              )[];
              readonly features: readonly (
                | {
                    readonly kind: "selectedPreparedSpellAccess";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellIds: readonly [
                      string & import("effect/Brand").Brand<"UnitId">,
                      string & import("effect/Brand").Brand<"UnitId">,
                    ];
                  }
                | {
                    readonly kind: "selectedClassChoice";
                    readonly selectedFromGrantLevel?: number &
                      import("effect/Brand").Brand<"CharacterClassLevel">;
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly unitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly selectedOption?:
                      | {
                          readonly kind: "huntersPrey";
                          readonly selection:
                            | "nearbyDifferentTargetSameWeaponAttack"
                            | "woundedTargetWeaponDamage";
                        }
                      | {
                          readonly kind: "attackRollDefense";
                          readonly selection:
                            | "opportunityAttackDisadvantage"
                            | "repeatAttackerAfterHitDisadvantage";
                        }
                      | {
                          readonly kind: "classFeatureOption";
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        };
                  }
                | {
                    readonly kind: "selectedEldritchInvocation";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly selection:
                      | {
                          readonly kind: "nonRepeatable";
                          readonly invocationId: string &
                            import("effect/Brand").Brand<"EldritchInvocationId">;
                        }
                      | {
                          readonly kind: "repeatable";
                          readonly invocationId: string &
                            import("effect/Brand").Brand<"EldritchInvocationId">;
                          readonly repeatableChoice:
                            | {
                                readonly kind: "knownWarlockCantrip";
                                readonly cantripId: string &
                                  import("effect/Brand").Brand<"UnitId">;
                              }
                            | {
                                readonly kind: "originFeat";
                                readonly featUnitId: string &
                                  import("effect/Brand").Brand<"UnitId">;
                              };
                        };
                  }
                | {
                    readonly kind: "selectedSorcererMetamagicOption";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly optionId: string &
                      import("effect/Brand").Brand<"SorcererMetamagicOptionId">;
                  }
                | {
                    readonly kind: "abilityCheckBonus";
                    readonly selectedFromUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly ability:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly skills: readonly import("@dnd/shared/game-facts").SurfaceSkill[];
                    readonly bonus: {
                      readonly kind: "abilityModifier";
                      readonly ability:
                        | "cha"
                        | "con"
                        | "dex"
                        | "int"
                        | "str"
                        | "wis";
                      readonly minimum: number;
                    };
                  }
              )[];
              readonly spellcasting?: {
                readonly sources: readonly [
                  {
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellcastingAbility:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly cantrips: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellbook: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly preparedSpells: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellcastingFocuses: readonly (
                      | "arcane_focus"
                      | "book_of_shadows"
                      | "druidic_focus"
                      | "holy_symbol"
                      | "musical_instrument"
                      | "spellbook"
                    )[];
                    readonly bookOfShadows?: {
                      readonly tag: "bookOfShadows";
                      readonly cantrips: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly ritualSpells: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly spellcastingFocus: "book_of_shadows";
                    };
                  },
                  ...{
                    readonly sourceUnitId: string &
                      import("effect/Brand").Brand<"UnitId">;
                    readonly spellcastingAbility:
                      | "cha"
                      | "con"
                      | "dex"
                      | "int"
                      | "str"
                      | "wis";
                    readonly cantrips: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellbook: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly preparedSpells: readonly (string &
                      import("effect/Brand").Brand<"UnitId">)[];
                    readonly spellcastingFocuses: readonly (
                      | "arcane_focus"
                      | "book_of_shadows"
                      | "druidic_focus"
                      | "holy_symbol"
                      | "musical_instrument"
                      | "spellbook"
                    )[];
                    readonly bookOfShadows?: {
                      readonly tag: "bookOfShadows";
                      readonly cantrips: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly ritualSpells: readonly [
                        string & import("effect/Brand").Brand<"UnitId">,
                        string & import("effect/Brand").Brand<"UnitId">,
                      ];
                      readonly spellcastingFocus: "book_of_shadows";
                    };
                  }[],
                ];
                readonly slotPools: {
                  readonly spellcasting?: {
                    readonly kind: "spellcasting";
                    readonly slots: readonly {
                      readonly spellLevel: number;
                      readonly count: number;
                    }[];
                  };
                  readonly pactMagic?: {
                    readonly kind: "pactMagic";
                    readonly slotLevel: number;
                    readonly count: number;
                  };
                };
              };
              readonly magicInitiateSpellAccesses: readonly {
                readonly featUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly spellcastingAbility: "cha" | "int" | "wis";
                readonly cantrips: readonly [
                  string & import("effect/Brand").Brand<"UnitId">,
                  string & import("effect/Brand").Brand<"UnitId">,
                ];
                readonly levelOneSpell: string &
                  import("effect/Brand").Brand<"UnitId">;
              }[];
              readonly equipment: {
                readonly owned: readonly (
                  | {
                      readonly kind: "itemInstance";
                      readonly instanceId: string &
                        import("effect/Brand").Brand<"OwnedItemInstanceId">;
                      readonly definitionId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly remaining: number &
                        import("effect/Brand").Brand<"ResourceCount">;
                      readonly dawnRecharge?: {
                        readonly poolId: string &
                          import("effect/Brand").Brand<"ItemChargePoolId">;
                        readonly consumedOccurrenceIds: readonly [
                          string &
                            import("effect/Brand").Brand<"DawnOccurrenceId">,
                          ...(string &
                            import("effect/Brand").Brand<"DawnOccurrenceId">)[],
                        ];
                      };
                    }
                  | {
                      readonly kind: "catalogItem";
                      readonly itemId: (
                        | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      ) &
                        import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "authoredCatalogItem";
                      readonly itemId: (
                        | `armor:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `main:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `off:${import("./types.ts").CharacterEquipmentItemUnitId}`
                        | `shield:${import("./types.ts").CharacterEquipmentItemUnitId}`
                      ) &
                        import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                      readonly authoredItemId: string;
                      readonly spellcastingFocusKind: "arcane";
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "authoredStartingItem";
                      readonly itemName: string;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                  | {
                      readonly kind: "selectedToolItem";
                      readonly toolProficiencyId: (
                        | "alchemists_supplies"
                        | "brewers_supplies"
                        | "calligraphers_supplies"
                        | "carpenters_tools"
                        | "cartographers_tools"
                        | "cobblers_tools"
                        | "cooks_utensils"
                        | "disguise_kit"
                        | "forgery_kit"
                        | "glassblowers_tools"
                        | "herbalism_kit"
                        | "jewelers_tools"
                        | "leatherworkers_tools"
                        | "masons_tools"
                        | "navigators_tools"
                        | "painters_supplies"
                        | "poisoners_kit"
                        | "potters_tools"
                        | "smiths_tools"
                        | "thieves_tools"
                        | "tinkers_tools"
                        | "tool_bagpipes"
                        | "tool_dice_set"
                        | "tool_dragonchess_set"
                        | "tool_drum"
                        | "tool_dulcimer"
                        | "tool_flute"
                        | "tool_horn"
                        | "tool_lute"
                        | "tool_lyre"
                        | "tool_pan_flute"
                        | "tool_playing_card_set"
                        | "tool_shawm"
                        | "tool_three_dragon_ante_set"
                        | "tool_viol"
                        | "weavers_tools"
                        | "woodcarvers_tools"
                      ) &
                        import("effect/Brand").Brand<"ToolProficiencyId">;
                      readonly quantity: number &
                        import("effect/Brand").Brand<"PositiveInteger">;
                    }
                )[];
                readonly loadout: {
                  readonly heldItem?: {
                    readonly instanceId: string &
                      import("effect/Brand").Brand<"OwnedItemInstanceId">;
                    readonly hand: "left" | "right";
                  };
                  readonly armor?: `armor:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                    import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  readonly shield?: `shield:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                    import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  readonly weapon?: {
                    readonly itemId: `main:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                      import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                    readonly grip: "one_handed" | "two_handed";
                  };
                  readonly offHandWeapon?: {
                    readonly itemId: `off:${import("./types.ts").CharacterEquipmentItemUnitId}` &
                      import("effect/Brand").Brand<"CharacterEquipmentItemId">;
                  };
                };
                readonly startingEquipmentCurrencyRemainderCp: number &
                  import("effect/Brand").Brand<"NonNegativeInteger"> &
                  import("effect/Brand").Brand<"CopperPieceAmount">;
              };
            };
          }
        | {
            readonly tag: "incomplete";
            readonly blockingHoleIds: readonly [
              CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">,
              ...(CreationHoleIdText &
                import("effect/Brand").Brand<"CreationHoleId">)[],
            ];
          }
        | {
            readonly tag: "invalid";
            readonly issues: readonly [
              (
                | {
                    readonly tag: "illegalFinalization";
                    readonly cause:
                      | {
                          readonly tag: "draftIncomplete";
                        }
                      | {
                          readonly tag: "conflictingSpeciesChoiceSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingDraconicAncestrySource";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidDraconicAncestrySelection";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpeciesLineageSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidSpeciesLineageSelection";
                          readonly traitUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpellcastingSlotPools";
                        }
                      | {
                          readonly tag: "multiplePactMagicSlotPools";
                        };
                  }
                | {
                    readonly tag: "characterBuildProjection";
                    readonly cause:
                      | {
                          readonly tag: "missingStartingClassFacts";
                          readonly projection:
                            | "armorTraining"
                            | "characterBuild"
                            | "hitPoints"
                            | "proficiencies";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingHitPointMaximumGrantSourceUnit";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "rolledHitDieResultAboveHitDie";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly hitDieResult: number;
                          readonly hitDieSize: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainAboveCurrent";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly constitutionModifier: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainBelowEarlier";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly earlierCharacterLevel: number;
                          readonly earlierConstitutionModifierAtGain: number;
                        }
                      | {
                          readonly tag: "unsupportedHitPointMaximumGrant";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly languageId: string;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "missingClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "classFeatureLanguageChoiceCountMismatch";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly mismatch:
                            | {
                                readonly tag: "missing";
                                readonly receivedCount: number &
                                  import("effect/Brand").Brand<"NonNegativeInteger">;
                                readonly missingCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              }
                            | {
                                readonly tag: "extra";
                                readonly expectedCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                                readonly extraCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              };
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "unprojectableAbilityCheckBonus";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentUnitId";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentCost";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly costGp: number;
                        }
                      | {
                          readonly tag: "unsupportedStartingCurrency";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly coinsGp: number;
                        }
                      | {
                          readonly tag: "currencySumOutsideCopperPieceAmountRange";
                          readonly source:
                            | "selectedEquipmentPurchases"
                            | "startingEquipmentGrants";
                          readonly components: readonly (number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">)[];
                        }
                      | {
                          readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                          readonly availableCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                          readonly purchaseCostCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                        }
                      | {
                          readonly tag: "unreadableUnit";
                          readonly role: "background" | "class" | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly issues: readonly [
                            {
                              readonly code: "unsupportedUnitKind";
                            },
                            ...{
                              readonly code: "unsupportedUnitKind";
                            }[],
                          ];
                        }
                      | {
                          readonly tag: "unknownUnit";
                          readonly role:
                            | "background"
                            | "class"
                            | "feat"
                            | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "background";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "classFeature";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly maximum: number &
                            import("effect/Brand").Brand<"AbilityScore">;
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "unsupportedToolProficiency";
                          readonly source: "background" | "surfaceGrant";
                          readonly toolId: string;
                        }
                      | {
                          readonly tag: "invalidChoiceOption";
                          readonly optionId: string;
                          readonly reason:
                            | {
                                readonly tag: "unsupportedAbility";
                              }
                            | {
                                readonly tag: "duplicateAbilities";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "increase";
                                readonly reason:
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "maximum";
                                readonly reason:
                                  | "maximumOutOfRange"
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseEncoding";
                              }
                            | {
                                readonly tag: "unsupportedWeaponCategory";
                              }
                            | {
                                readonly tag: "unsupportedArmorCategory";
                              }
                            | {
                                readonly tag: "unsupportedToolProficiencyId";
                              }
                            | {
                                readonly tag: "invalidProficiencyEncoding";
                              }
                            | {
                                readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                              };
                        };
                  }
                | {
                    readonly tag: "unsupportedFinalization";
                    readonly cause:
                      | {
                          readonly tag: "unsupportedBackground";
                        }
                      | {
                          readonly tag: "unsupportedSpecies";
                        }
                      | {
                          readonly tag: "speciesSizeMismatch";
                        }
                      | {
                          readonly tag: "draconicAncestryMismatch";
                        }
                      | {
                          readonly tag: "unsupportedProgression";
                        }
                      | {
                          readonly tag: "unsupportedAbilityScoreGeneration";
                        }
                      | {
                          readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                        }
                      | {
                          readonly tag: "manifestLanguagesMismatch";
                        }
                      | {
                          readonly tag: "manifestAlignmentMismatch";
                        }
                      | {
                          readonly tag: "unsupportedChoices";
                        }
                      | {
                          readonly tag: "selectedFeatPrerequisitesNotMet";
                        }
                      | {
                          readonly tag: "duplicateMagicInitiateSpellList";
                        }
                      | {
                          readonly tag: "missingSpellcastingFacts";
                        }
                      | {
                          readonly tag: "preparedSpellSelectionMismatch";
                        }
                      | {
                          readonly tag: "duplicateWizardSpellbookSelection";
                        }
                      | {
                          readonly tag: "unsupportedEquipmentSelection";
                        };
                  }
              ),
              ...(
                | {
                    readonly tag: "illegalFinalization";
                    readonly cause:
                      | {
                          readonly tag: "draftIncomplete";
                        }
                      | {
                          readonly tag: "conflictingSpeciesChoiceSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingDraconicAncestrySource";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidDraconicAncestrySelection";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpeciesLineageSources";
                          readonly speciesUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "invalidSpeciesLineageSelection";
                          readonly traitUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "multipleSpellcastingSlotPools";
                        }
                      | {
                          readonly tag: "multiplePactMagicSlotPools";
                        };
                  }
                | {
                    readonly tag: "characterBuildProjection";
                    readonly cause:
                      | {
                          readonly tag: "missingStartingClassFacts";
                          readonly projection:
                            | "armorTraining"
                            | "characterBuild"
                            | "hitPoints"
                            | "proficiencies";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "missingHitPointMaximumGrantSourceUnit";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "rolledHitDieResultAboveHitDie";
                          readonly classUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly hitDieResult: number;
                          readonly hitDieSize: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainAboveCurrent";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly constitutionModifier: number;
                        }
                      | {
                          readonly tag: "constitutionModifierAtGainBelowEarlier";
                          readonly characterLevel: number;
                          readonly constitutionModifierAtGain: number;
                          readonly earlierCharacterLevel: number;
                          readonly earlierConstitutionModifierAtGain: number;
                        }
                      | {
                          readonly tag: "unsupportedHitPointMaximumGrant";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly languageId: string;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguage";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "missingClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "classFeatureLanguageChoiceCountMismatch";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly mismatch:
                            | {
                                readonly tag: "missing";
                                readonly receivedCount: number &
                                  import("effect/Brand").Brand<"NonNegativeInteger">;
                                readonly missingCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              }
                            | {
                                readonly tag: "extra";
                                readonly expectedCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                                readonly extraCount: number &
                                  import("effect/Brand").Brand<"PositiveInteger">;
                              };
                        }
                      | {
                          readonly tag: "unsupportedClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string &
                            import("effect/Brand").Brand<"CreationChoiceOptionId">;
                        }
                      | {
                          readonly tag: "duplicateClassFeatureLanguageChoice";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly language:
                            | "Abyssal"
                            | "Celestial"
                            | "Common"
                            | "Common Sign Language"
                            | "Deep Speech"
                            | "Draconic"
                            | "Druidic"
                            | "Dwarvish"
                            | "Elvish"
                            | "Giant"
                            | "Gnomish"
                            | "Goblin"
                            | "Halfling"
                            | "Infernal"
                            | "Orc"
                            | "Primordial"
                            | "Sylvan"
                            | "Thieves' Cant"
                            | "Undercommon";
                        }
                      | {
                          readonly tag: "unprojectableAbilityCheckBonus";
                          readonly featureUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly optionId: string;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentUnitId";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "unsupportedEquipmentCost";
                          readonly equipmentUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly costGp: number;
                        }
                      | {
                          readonly tag: "unsupportedStartingCurrency";
                          readonly sourceUnitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly coinsGp: number;
                        }
                      | {
                          readonly tag: "currencySumOutsideCopperPieceAmountRange";
                          readonly source:
                            | "selectedEquipmentPurchases"
                            | "startingEquipmentGrants";
                          readonly components: readonly (number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">)[];
                        }
                      | {
                          readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
                          readonly availableCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                          readonly purchaseCostCp: number &
                            import("effect/Brand").Brand<"NonNegativeInteger"> &
                            import("effect/Brand").Brand<"CopperPieceAmount">;
                        }
                      | {
                          readonly tag: "unreadableUnit";
                          readonly role: "background" | "class" | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                          readonly issues: readonly [
                            {
                              readonly code: "unsupportedUnitKind";
                            },
                            ...{
                              readonly code: "unsupportedUnitKind";
                            }[],
                          ];
                        }
                      | {
                          readonly tag: "unknownUnit";
                          readonly role:
                            | "background"
                            | "class"
                            | "feat"
                            | "species";
                          readonly unitId: string &
                            import("effect/Brand").Brand<"UnitId">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "background";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "abilityScoreCapExceeded";
                          readonly source: "classFeature";
                          readonly ability:
                            | "cha"
                            | "con"
                            | "dex"
                            | "int"
                            | "str"
                            | "wis";
                          readonly maximum: number &
                            import("effect/Brand").Brand<"AbilityScore">;
                          readonly excess: number &
                            import("effect/Brand").Brand<"PositiveInteger">;
                        }
                      | {
                          readonly tag: "unsupportedToolProficiency";
                          readonly source: "background" | "surfaceGrant";
                          readonly toolId: string;
                        }
                      | {
                          readonly tag: "invalidChoiceOption";
                          readonly optionId: string;
                          readonly reason:
                            | {
                                readonly tag: "unsupportedAbility";
                              }
                            | {
                                readonly tag: "duplicateAbilities";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "increase";
                                readonly reason:
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseValue";
                                readonly field: "maximum";
                                readonly reason:
                                  | "maximumOutOfRange"
                                  | "nonPositive"
                                  | "unsafeInteger";
                              }
                            | {
                                readonly tag: "invalidAbilityScoreIncreaseEncoding";
                              }
                            | {
                                readonly tag: "unsupportedWeaponCategory";
                              }
                            | {
                                readonly tag: "unsupportedArmorCategory";
                              }
                            | {
                                readonly tag: "unsupportedToolProficiencyId";
                              }
                            | {
                                readonly tag: "invalidProficiencyEncoding";
                              }
                            | {
                                readonly tag: "unsupportedCharacterBuildToolProficiencyId";
                              };
                        };
                  }
                | {
                    readonly tag: "unsupportedFinalization";
                    readonly cause:
                      | {
                          readonly tag: "unsupportedBackground";
                        }
                      | {
                          readonly tag: "unsupportedSpecies";
                        }
                      | {
                          readonly tag: "speciesSizeMismatch";
                        }
                      | {
                          readonly tag: "draconicAncestryMismatch";
                        }
                      | {
                          readonly tag: "unsupportedProgression";
                        }
                      | {
                          readonly tag: "unsupportedAbilityScoreGeneration";
                        }
                      | {
                          readonly tag: "unsupportedBackgroundAbilityScoreIncrease";
                        }
                      | {
                          readonly tag: "manifestLanguagesMismatch";
                        }
                      | {
                          readonly tag: "manifestAlignmentMismatch";
                        }
                      | {
                          readonly tag: "unsupportedChoices";
                        }
                      | {
                          readonly tag: "selectedFeatPrerequisitesNotMet";
                        }
                      | {
                          readonly tag: "duplicateMagicInitiateSpellList";
                        }
                      | {
                          readonly tag: "missingSpellcastingFacts";
                        }
                      | {
                          readonly tag: "preparedSpellSelectionMismatch";
                        }
                      | {
                          readonly tag: "duplicateWizardSpellbookSelection";
                        }
                      | {
                          readonly tag: "unsupportedEquipmentSelection";
                        };
                  }
              )[],
            ];
          };
    },
  Schema.SchemaError
>;
export declare function creationHoleFact(hole: CreationHole): CreationHoleFact;
export declare function creationFrontierFact(
  holes: readonly CreationHole[],
): CreationFrontierFact;
export declare function creationFillFact(fill: CreationFill): CreationFillFact;
export declare function characterBuildFact(
  build: CharacterBuildProjection,
): CharacterBuildFact;
export declare function creationFinalizationFact(
  result: CreationFinalizationResult,
): CreationFinalizationFact;
export declare function characterCreationBatchFact(
  result: CreationBatchFillResult,
): Result.Result<CharacterCreationBatchFact, Schema.SchemaError>;
