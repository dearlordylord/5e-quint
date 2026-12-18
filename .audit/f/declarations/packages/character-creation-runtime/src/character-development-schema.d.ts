import { Schema } from "effect";
import { type TwoAndOneBackgroundAbilityScoreIncreaseSelection } from "./types.ts";
export declare const CharacterCreationDecisionsSchema: Schema.Struct<{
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
      }>
    >;
  }>;
  readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly abilityScoreGeneration: Schema.Struct<{
    readonly method: Schema.Literals<
      readonly ["standardArray", "pointBuy", "randomGeneration"]
    >;
    readonly assignedScores: Schema.Struct<{
      readonly str: Schema.brand<Schema.Number, "AbilityScore">;
      readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
      readonly con: Schema.brand<Schema.Number, "AbilityScore">;
      readonly int: Schema.brand<Schema.Number, "AbilityScore">;
      readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
      readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
    }>;
  }>;
  readonly backgroundAbilityScoreIncrease: Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"oneEach">;
      }>,
      Schema.refine<
        TwoAndOneBackgroundAbilityScoreIncreaseSelection,
        Schema.Struct<{
          readonly kind: Schema.Literal<"twoAndOne">;
          readonly plusTwo: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
          readonly plusOne: Schema.Literals<
            readonly ["str", "dex", "con", "int", "wis", "cha"]
          >;
        }>
      >,
    ]
  >;
  readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly speciesSize: Schema.optionalKey<
    Schema.Literals<readonly ["medium", "small"]>
  >;
  readonly draconicAncestry: Schema.optionalKey<
    Schema.brand<Schema.String, "CharacterDraconicAncestrySelection">
  >;
  readonly languages: Schema.refine<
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
  readonly alignment: Schema.Struct<{
    readonly order: Schema.Literals<readonly ["lawful", "neutral", "chaotic"]>;
    readonly morality: Schema.Literals<readonly ["good", "neutral", "evil"]>;
  }>;
  readonly choices: Schema.$Array<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly source: Schema.Struct<{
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
          }>;
          readonly optionIds: Schema.NonEmptyArray<
            Schema.brand<Schema.String, "CreationChoiceOptionId">
          >;
        }>,
        Schema.Struct<{
          readonly source: Schema.Struct<{
            readonly tag: Schema.Literal<"loadout">;
            readonly equipmentUnitId: Schema.brand<
              Schema.brand<Schema.Trimmed, "UnitId">,
              "LoadoutEquipmentUnitId"
            >;
            readonly slot: Schema.Literals<
              readonly ["armor", "shield", "weapon"]
            >;
          }>;
          readonly optionIds: Schema.Tuple<
            readonly [Schema.brand<Schema.String, "CreationChoiceOptionId">]
          >;
        }>,
      ]
    >
  >;
  readonly equipment: Schema.Struct<{
    readonly selectedUnitIds: Schema.$Array<
      Schema.brand<Schema.Trimmed, "UnitId">
    >;
  }>;
}>;
export declare const CharacterPreparedSpellSelectionsSchema: Schema.$Array<
  Schema.Struct<{
    readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
    readonly preparedSpellIds: Schema.$Array<
      Schema.brand<Schema.Trimmed, "UnitId">
    >;
  }>
>;
export declare const CharacterMutableFeatureSelectionsSchema: Schema.$Array<
  Schema.Union<
    readonly [
      Schema.Struct<{
        readonly kind: Schema.Literal<"weaponMastery">;
        readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
        readonly selectedWeaponUnitIds: Schema.$Array<
          Schema.brand<Schema.Trimmed, "UnitId">
        >;
      }>,
      Schema.Struct<{
        readonly kind: Schema.Literal<"attackRollDefense">;
        readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
        readonly selection: Schema.Literals<
          readonly [
            "opportunityAttackDisadvantage",
            "repeatAttackerAfterHitDisadvantage",
          ]
        >;
      }>,
    ]
  >
>;
export declare const StoredCharacterDevelopmentSchema: Schema.Struct<{
  readonly creation: Schema.Struct<{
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
        }>
      >;
    }>;
    readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
    readonly abilityScoreGeneration: Schema.Struct<{
      readonly method: Schema.Literals<
        readonly ["standardArray", "pointBuy", "randomGeneration"]
      >;
      readonly assignedScores: Schema.Struct<{
        readonly str: Schema.brand<Schema.Number, "AbilityScore">;
        readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
        readonly con: Schema.brand<Schema.Number, "AbilityScore">;
        readonly int: Schema.brand<Schema.Number, "AbilityScore">;
        readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
        readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
      }>;
    }>;
    readonly backgroundAbilityScoreIncrease: Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"oneEach">;
        }>,
        Schema.refine<
          TwoAndOneBackgroundAbilityScoreIncreaseSelection,
          Schema.Struct<{
            readonly kind: Schema.Literal<"twoAndOne">;
            readonly plusTwo: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
            readonly plusOne: Schema.Literals<
              readonly ["str", "dex", "con", "int", "wis", "cha"]
            >;
          }>
        >,
      ]
    >;
    readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
    readonly speciesSize: Schema.optionalKey<
      Schema.Literals<readonly ["medium", "small"]>
    >;
    readonly draconicAncestry: Schema.optionalKey<
      Schema.brand<Schema.String, "CharacterDraconicAncestrySelection">
    >;
    readonly languages: Schema.refine<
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
    readonly alignment: Schema.Struct<{
      readonly order: Schema.Literals<
        readonly ["lawful", "neutral", "chaotic"]
      >;
      readonly morality: Schema.Literals<readonly ["good", "neutral", "evil"]>;
    }>;
    readonly choices: Schema.$Array<
      Schema.Union<
        readonly [
          Schema.Struct<{
            readonly source: Schema.Struct<{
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
            }>;
            readonly optionIds: Schema.NonEmptyArray<
              Schema.brand<Schema.String, "CreationChoiceOptionId">
            >;
          }>,
          Schema.Struct<{
            readonly source: Schema.Struct<{
              readonly tag: Schema.Literal<"loadout">;
              readonly equipmentUnitId: Schema.brand<
                Schema.brand<Schema.Trimmed, "UnitId">,
                "LoadoutEquipmentUnitId"
              >;
              readonly slot: Schema.Literals<
                readonly ["armor", "shield", "weapon"]
              >;
            }>;
            readonly optionIds: Schema.Tuple<
              readonly [Schema.brand<Schema.String, "CreationChoiceOptionId">]
            >;
          }>,
        ]
      >
    >;
    readonly equipment: Schema.Struct<{
      readonly selectedUnitIds: Schema.$Array<
        Schema.brand<Schema.Trimmed, "UnitId">
      >;
    }>;
  }>;
  readonly levelGains: Schema.$Array<
    Schema.Struct<{
      readonly gain: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly tag: Schema.Literal<"classLevelGain">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classLevelGainWithListPreparedSpellcasting">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly preparedSpellcasting: Schema.Struct<{
              readonly gainedPreparedSpells: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
              readonly preparedSpellReplacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                  readonly selectedSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"fighterLevelGainWithFightingStyleReplacement">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly replacement: Schema.Struct<{
              readonly selectedFeatUnitId: Schema.brand<
                Schema.Trimmed,
                "UnitId"
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classLevelGainWithFightingStyleCantripReplacement">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly replacement: Schema.Struct<{
              readonly replaceCantripId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly selectedCantripId: Schema.brand<
                Schema.Trimmed,
                "UnitId"
              >;
            }>;
            readonly preparedSpellcasting: Schema.Struct<{
              readonly gainedPreparedSpells: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
              readonly preparedSpellReplacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                  readonly selectedSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"classLevelGainWithWeaponMasterySelection">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly weaponMastery: Schema.Struct<{
              readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly selectedWeaponUnitIds: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literals<
              readonly [
                "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
              ]
            >;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly weaponMastery: Schema.Struct<{
              readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly selectedWeaponUnitIds: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
            }>;
            readonly fightingStyleReplacement: Schema.Struct<{
              readonly selectedFeatUnitId: Schema.brand<
                Schema.Trimmed,
                "UnitId"
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"sorcererLevelGain">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly preparedSpellcasting: Schema.optionalKey<
              Schema.Struct<{
                readonly gainedPreparedSpells: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly preparedSpellReplacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly selectedSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
              }>
            >;
            readonly metamagic: Schema.Struct<{
              readonly gainedOptions: Schema.$Array<Schema.Trimmed>;
              readonly replacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceOptionId: Schema.Trimmed;
                  readonly selectedOptionId: Schema.Trimmed;
                }>
              >;
            }>;
          }>,
          Schema.Struct<{
            readonly tag: Schema.Literal<"warlockLevelGain">;
            readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly gainedChoices: Schema.optionalKey<
              Schema.NonEmptyArray<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"feat">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly grantLevel: Schema.Number;
                      readonly selectedFeatUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"unitChoice">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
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
                      readonly optionIds: Schema.$Array<Schema.String>;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"preparedSpellAccess">;
                      readonly featureUnitId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly spellIds: Schema.$Array<
                        Schema.brand<Schema.Trimmed, "UnitId">
                      >;
                    }>,
                  ]
                >
              >
            >;
            readonly pactMagic: Schema.Struct<{
              readonly gainedCantrips: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
              readonly cantripReplacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceCantripId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                  readonly selectedCantripId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
              readonly gainedPreparedSpells: Schema.$Array<
                Schema.brand<Schema.Trimmed, "UnitId">
              >;
              readonly preparedSpellReplacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                  readonly selectedSpellId: Schema.brand<
                    Schema.Trimmed,
                    "UnitId"
                  >;
                }>
              >;
            }>;
            readonly eldritchInvocations: Schema.Struct<{
              readonly gainedInvocations: Schema.$Array<
                Schema.Union<
                  readonly [
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"nonRepeatable">;
                      readonly invocationId: Schema.Trimmed;
                    }>,
                    Schema.Struct<{
                      readonly kind: Schema.Literal<"repeatable">;
                      readonly invocationId: Schema.Trimmed;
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
                >
              >;
              readonly replacement: Schema.optionalKey<
                Schema.Struct<{
                  readonly replaceInvocation: Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"nonRepeatable">;
                        readonly invocationId: Schema.Trimmed;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"repeatable">;
                        readonly invocationId: Schema.Trimmed;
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
                  readonly selectedInvocation: Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"nonRepeatable">;
                        readonly invocationId: Schema.Trimmed;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"repeatable">;
                        readonly invocationId: Schema.Trimmed;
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
                }>
              >;
            }>;
          }>,
        ]
      >;
      readonly masteredWeaponIdsBeforeGain: Schema.optionalKey<
        Schema.$Array<Schema.brand<Schema.Trimmed, "UnitId">>
      >;
      readonly preparedSpellIdsBeforeGain: Schema.optionalKey<
        Schema.$Array<Schema.brand<Schema.Trimmed, "UnitId">>
      >;
    }>
  >;
}>;
export declare const StoredCharacterBuildSchema: Schema.Struct<{
  readonly development: Schema.Struct<{
    readonly creation: Schema.Struct<{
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
          }>
        >;
      }>;
      readonly background: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly abilityScoreGeneration: Schema.Struct<{
        readonly method: Schema.Literals<
          readonly ["standardArray", "pointBuy", "randomGeneration"]
        >;
        readonly assignedScores: Schema.Struct<{
          readonly str: Schema.brand<Schema.Number, "AbilityScore">;
          readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
          readonly con: Schema.brand<Schema.Number, "AbilityScore">;
          readonly int: Schema.brand<Schema.Number, "AbilityScore">;
          readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
          readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
        }>;
      }>;
      readonly backgroundAbilityScoreIncrease: Schema.Union<
        readonly [
          Schema.Struct<{
            readonly kind: Schema.Literal<"oneEach">;
          }>,
          Schema.refine<
            TwoAndOneBackgroundAbilityScoreIncreaseSelection,
            Schema.Struct<{
              readonly kind: Schema.Literal<"twoAndOne">;
              readonly plusTwo: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
              readonly plusOne: Schema.Literals<
                readonly ["str", "dex", "con", "int", "wis", "cha"]
              >;
            }>
          >,
        ]
      >;
      readonly species: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly speciesSize: Schema.optionalKey<
        Schema.Literals<readonly ["medium", "small"]>
      >;
      readonly draconicAncestry: Schema.optionalKey<
        Schema.brand<Schema.String, "CharacterDraconicAncestrySelection">
      >;
      readonly languages: Schema.refine<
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
      readonly alignment: Schema.Struct<{
        readonly order: Schema.Literals<
          readonly ["lawful", "neutral", "chaotic"]
        >;
        readonly morality: Schema.Literals<
          readonly ["good", "neutral", "evil"]
        >;
      }>;
      readonly choices: Schema.$Array<
        Schema.Union<
          readonly [
            Schema.Struct<{
              readonly source: Schema.Struct<{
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
              }>;
              readonly optionIds: Schema.NonEmptyArray<
                Schema.brand<Schema.String, "CreationChoiceOptionId">
              >;
            }>,
            Schema.Struct<{
              readonly source: Schema.Struct<{
                readonly tag: Schema.Literal<"loadout">;
                readonly equipmentUnitId: Schema.brand<
                  Schema.brand<Schema.Trimmed, "UnitId">,
                  "LoadoutEquipmentUnitId"
                >;
                readonly slot: Schema.Literals<
                  readonly ["armor", "shield", "weapon"]
                >;
              }>;
              readonly optionIds: Schema.Tuple<
                readonly [Schema.brand<Schema.String, "CreationChoiceOptionId">]
              >;
            }>,
          ]
        >
      >;
      readonly equipment: Schema.Struct<{
        readonly selectedUnitIds: Schema.$Array<
          Schema.brand<Schema.Trimmed, "UnitId">
        >;
      }>;
    }>;
    readonly levelGains: Schema.$Array<
      Schema.Struct<{
        readonly gain: Schema.Union<
          readonly [
            Schema.Struct<{
              readonly tag: Schema.Literal<"classLevelGain">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"classLevelGainWithListPreparedSpellcasting">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly preparedSpellcasting: Schema.Struct<{
                readonly gainedPreparedSpells: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly preparedSpellReplacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly selectedSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"fighterLevelGainWithFightingStyleReplacement">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly replacement: Schema.Struct<{
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"classLevelGainWithFightingStyleCantripReplacement">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly replacement: Schema.Struct<{
                readonly replaceCantripId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly selectedCantripId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
              }>;
              readonly preparedSpellcasting: Schema.Struct<{
                readonly gainedPreparedSpells: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly preparedSpellReplacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly selectedSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"classLevelGainWithWeaponMasterySelection">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly weaponMastery: Schema.Struct<{
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly selectedWeaponUnitIds: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literals<
                readonly [
                  "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement",
                ]
              >;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly weaponMastery: Schema.Struct<{
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly selectedWeaponUnitIds: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
              }>;
              readonly fightingStyleReplacement: Schema.Struct<{
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"sorcererLevelGain">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly preparedSpellcasting: Schema.optionalKey<
                Schema.Struct<{
                  readonly gainedPreparedSpells: Schema.$Array<
                    Schema.brand<Schema.Trimmed, "UnitId">
                  >;
                  readonly preparedSpellReplacement: Schema.optionalKey<
                    Schema.Struct<{
                      readonly replaceSpellId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                      readonly selectedSpellId: Schema.brand<
                        Schema.Trimmed,
                        "UnitId"
                      >;
                    }>
                  >;
                }>
              >;
              readonly metamagic: Schema.Struct<{
                readonly gainedOptions: Schema.$Array<Schema.Trimmed>;
                readonly replacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceOptionId: Schema.Trimmed;
                    readonly selectedOptionId: Schema.Trimmed;
                  }>
                >;
              }>;
            }>,
            Schema.Struct<{
              readonly tag: Schema.Literal<"warlockLevelGain">;
              readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly gainedChoices: Schema.optionalKey<
                Schema.NonEmptyArray<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"feat">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly grantLevel: Schema.Number;
                        readonly selectedFeatUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"unitChoice">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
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
                        readonly optionIds: Schema.$Array<Schema.String>;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"preparedSpellAccess">;
                        readonly featureUnitId: Schema.brand<
                          Schema.Trimmed,
                          "UnitId"
                        >;
                        readonly spellIds: Schema.$Array<
                          Schema.brand<Schema.Trimmed, "UnitId">
                        >;
                      }>,
                    ]
                  >
                >
              >;
              readonly pactMagic: Schema.Struct<{
                readonly gainedCantrips: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly cantripReplacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceCantripId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly selectedCantripId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
                readonly gainedPreparedSpells: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
                readonly preparedSpellReplacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                    readonly selectedSpellId: Schema.brand<
                      Schema.Trimmed,
                      "UnitId"
                    >;
                  }>
                >;
              }>;
              readonly eldritchInvocations: Schema.Struct<{
                readonly gainedInvocations: Schema.$Array<
                  Schema.Union<
                    readonly [
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"nonRepeatable">;
                        readonly invocationId: Schema.Trimmed;
                      }>,
                      Schema.Struct<{
                        readonly kind: Schema.Literal<"repeatable">;
                        readonly invocationId: Schema.Trimmed;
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
                  >
                >;
                readonly replacement: Schema.optionalKey<
                  Schema.Struct<{
                    readonly replaceInvocation: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"nonRepeatable">;
                          readonly invocationId: Schema.Trimmed;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"repeatable">;
                          readonly invocationId: Schema.Trimmed;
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
                    readonly selectedInvocation: Schema.Union<
                      readonly [
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"nonRepeatable">;
                          readonly invocationId: Schema.Trimmed;
                        }>,
                        Schema.Struct<{
                          readonly kind: Schema.Literal<"repeatable">;
                          readonly invocationId: Schema.Trimmed;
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
                  }>
                >;
              }>;
            }>,
          ]
        >;
        readonly masteredWeaponIdsBeforeGain: Schema.optionalKey<
          Schema.$Array<Schema.brand<Schema.Trimmed, "UnitId">>
        >;
        readonly preparedSpellIdsBeforeGain: Schema.optionalKey<
          Schema.$Array<Schema.brand<Schema.Trimmed, "UnitId">>
        >;
      }>
    >;
  }>;
  readonly preparedSpells: Schema.$Array<
    Schema.Struct<{
      readonly sourceUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly preparedSpellIds: Schema.$Array<
        Schema.brand<Schema.Trimmed, "UnitId">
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
  }>;
  readonly mutableFeatureSelections: Schema.$Array<
    Schema.Union<
      readonly [
        Schema.Struct<{
          readonly kind: Schema.Literal<"weaponMastery">;
          readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly selectedWeaponUnitIds: Schema.$Array<
            Schema.brand<Schema.Trimmed, "UnitId">
          >;
        }>,
        Schema.Struct<{
          readonly kind: Schema.Literal<"attackRollDefense">;
          readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
          readonly selection: Schema.Literals<
            readonly [
              "opportunityAttackDisadvantage",
              "repeatAttackerAfterHitDisadvantage",
            ]
          >;
        }>,
      ]
    >
  >;
}>;
export declare const decodeStoredCharacterBuild: (
  input: unknown,
  options?: import("effect/SchemaAST").ParseOptions,
) => import("effect/Result").Result<
  {
    readonly development: {
      readonly creation: {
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
          }[];
        };
        readonly background: string & import("effect/Brand").Brand<"UnitId">;
        readonly abilityScoreGeneration: {
          readonly method: "pointBuy" | "randomGeneration" | "standardArray";
          readonly assignedScores: {
            readonly str: number & import("effect/Brand").Brand<"AbilityScore">;
            readonly dex: number & import("effect/Brand").Brand<"AbilityScore">;
            readonly con: number & import("effect/Brand").Brand<"AbilityScore">;
            readonly int: number & import("effect/Brand").Brand<"AbilityScore">;
            readonly wis: number & import("effect/Brand").Brand<"AbilityScore">;
            readonly cha: number & import("effect/Brand").Brand<"AbilityScore">;
          };
        };
        readonly backgroundAbilityScoreIncrease:
          | {
              readonly kind: "oneEach";
            }
          | TwoAndOneBackgroundAbilityScoreIncreaseSelection;
        readonly species: string & import("effect/Brand").Brand<"UnitId">;
        readonly speciesSize?: "medium" | "small";
        readonly draconicAncestry?: string &
          import("effect/Brand").Brand<"CharacterDraconicAncestrySelection">;
        readonly languages: import("@dnd/shared/game-facts").CharacterStartingLanguages;
        readonly alignment: {
          readonly order: "chaotic" | "lawful" | "neutral";
          readonly morality: "evil" | "good" | "neutral";
        };
        readonly choices: readonly (
          | {
              readonly source: {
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
              };
              readonly optionIds: readonly [
                string & import("effect/Brand").Brand<"CreationChoiceOptionId">,
                ...(string &
                  import("effect/Brand").Brand<"CreationChoiceOptionId">)[],
              ];
            }
          | {
              readonly source: {
                readonly tag: "loadout";
                readonly equipmentUnitId: string &
                  import("effect/Brand").Brand<"UnitId"> &
                  import("effect/Brand").Brand<"LoadoutEquipmentUnitId">;
                readonly slot: "armor" | "shield" | "weapon";
              };
              readonly optionIds: readonly [
                string & import("effect/Brand").Brand<"CreationChoiceOptionId">,
              ];
            }
        )[];
        readonly equipment: {
          readonly selectedUnitIds: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
        };
      };
      readonly levelGains: readonly {
        readonly gain:
          | {
              readonly tag: "classLevelGain";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
            }
          | {
              readonly tag: "classLevelGainWithListPreparedSpellcasting";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly preparedSpellcasting: {
                readonly gainedPreparedSpells: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
                readonly preparedSpellReplacement?: {
                  readonly replaceSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                };
              };
            }
          | {
              readonly tag: "fighterLevelGainWithFightingStyleReplacement";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly replacement: {
                readonly selectedFeatUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
              };
            }
          | {
              readonly tag: "classLevelGainWithFightingStyleCantripReplacement";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly replacement: {
                readonly replaceCantripId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly selectedCantripId: string &
                  import("effect/Brand").Brand<"UnitId">;
              };
              readonly preparedSpellcasting: {
                readonly gainedPreparedSpells: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
                readonly preparedSpellReplacement?: {
                  readonly replaceSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                };
              };
            }
          | {
              readonly tag: "classLevelGainWithWeaponMasterySelection";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly weaponMastery: {
                readonly featureUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly selectedWeaponUnitIds: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
              };
            }
          | {
              readonly tag: "fighterLevelGainWithWeaponMasterySelectionAndFightingStyleReplacement";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly weaponMastery: {
                readonly featureUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
                readonly selectedWeaponUnitIds: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
              };
              readonly fightingStyleReplacement: {
                readonly selectedFeatUnitId: string &
                  import("effect/Brand").Brand<"UnitId">;
              };
            }
          | {
              readonly tag: "sorcererLevelGain";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly preparedSpellcasting?: {
                readonly gainedPreparedSpells: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
                readonly preparedSpellReplacement?: {
                  readonly replaceSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                };
              };
              readonly metamagic: {
                readonly gainedOptions: readonly string[];
                readonly replacement?: {
                  readonly replaceOptionId: string;
                  readonly selectedOptionId: string;
                };
              };
            }
          | {
              readonly tag: "warlockLevelGain";
              readonly classUnitId: string &
                import("effect/Brand").Brand<"UnitId">;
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
              readonly gainedChoices?: readonly [
                (
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                ),
                ...(
                  | {
                      readonly kind: "feat";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly grantLevel: number;
                      readonly selectedFeatUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly abilityScoreIncreaseOptionId?: string;
                    }
                  | {
                      readonly kind: "unitChoice";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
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
                      readonly optionIds: readonly string[];
                    }
                  | {
                      readonly kind: "preparedSpellAccess";
                      readonly featureUnitId: string &
                        import("effect/Brand").Brand<"UnitId">;
                      readonly spellIds: readonly (string &
                        import("effect/Brand").Brand<"UnitId">)[];
                    }
                )[],
              ];
              readonly pactMagic: {
                readonly gainedCantrips: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
                readonly cantripReplacement?: {
                  readonly replaceCantripId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedCantripId: string &
                    import("effect/Brand").Brand<"UnitId">;
                };
                readonly gainedPreparedSpells: readonly (string &
                  import("effect/Brand").Brand<"UnitId">)[];
                readonly preparedSpellReplacement?: {
                  readonly replaceSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                  readonly selectedSpellId: string &
                    import("effect/Brand").Brand<"UnitId">;
                };
              };
              readonly eldritchInvocations: {
                readonly gainedInvocations: readonly (
                  | {
                      readonly kind: "nonRepeatable";
                      readonly invocationId: string;
                    }
                  | {
                      readonly kind: "repeatable";
                      readonly invocationId: string;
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
                    }
                )[];
                readonly replacement?: {
                  readonly replaceInvocation:
                    | {
                        readonly kind: "nonRepeatable";
                        readonly invocationId: string;
                      }
                    | {
                        readonly kind: "repeatable";
                        readonly invocationId: string;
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
                  readonly selectedInvocation:
                    | {
                        readonly kind: "nonRepeatable";
                        readonly invocationId: string;
                      }
                    | {
                        readonly kind: "repeatable";
                        readonly invocationId: string;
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
                };
              };
            };
        readonly masteredWeaponIdsBeforeGain?: readonly (string &
          import("effect/Brand").Brand<"UnitId">)[];
        readonly preparedSpellIdsBeforeGain?: readonly (string &
          import("effect/Brand").Brand<"UnitId">)[];
      }[];
    };
    readonly preparedSpells: readonly {
      readonly sourceUnitId: string & import("effect/Brand").Brand<"UnitId">;
      readonly preparedSpellIds: readonly (string &
        import("effect/Brand").Brand<"UnitId">)[];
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
    };
    readonly mutableFeatureSelections: readonly (
      | {
          readonly kind: "weaponMastery";
          readonly featureUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly selectedWeaponUnitIds: readonly (string &
            import("effect/Brand").Brand<"UnitId">)[];
        }
      | {
          readonly kind: "attackRollDefense";
          readonly featureUnitId: string &
            import("effect/Brand").Brand<"UnitId">;
          readonly selection:
            | "opportunityAttackDisadvantage"
            | "repeatAttackerAfterHitDisadvantage";
        }
    )[];
  },
  Schema.SchemaError
>;
