import { Schema } from "effect";
export declare const CharacterBuildClassLevelGainSchema: Schema.Union<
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly replaceSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly selectedSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly spellIds: Schema.$Array<
                  Schema.brand<Schema.Trimmed, "UnitId">
                >;
              }>,
            ]
          >
        >
      >;
      readonly replacement: Schema.Struct<{
        readonly selectedFeatUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
        readonly selectedCantripId: Schema.brand<Schema.Trimmed, "UnitId">;
      }>;
      readonly preparedSpellcasting: Schema.Struct<{
        readonly gainedPreparedSpells: Schema.$Array<
          Schema.brand<Schema.Trimmed, "UnitId">
        >;
        readonly preparedSpellReplacement: Schema.optionalKey<
          Schema.Struct<{
            readonly replaceSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly selectedSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
        readonly selectedFeatUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
              readonly replaceSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
              readonly selectedSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
                readonly grantLevel: Schema.Number;
                readonly selectedFeatUnitId: Schema.brand<
                  Schema.Trimmed,
                  "UnitId"
                >;
                readonly abilityScoreIncreaseOptionId: Schema.optionalKey<Schema.String>;
              }>,
              Schema.Struct<{
                readonly kind: Schema.Literal<"unitChoice">;
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
                readonly featureUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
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
            readonly replaceCantripId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly selectedCantripId: Schema.brand<Schema.Trimmed, "UnitId">;
          }>
        >;
        readonly gainedPreparedSpells: Schema.$Array<
          Schema.brand<Schema.Trimmed, "UnitId">
        >;
        readonly preparedSpellReplacement: Schema.optionalKey<
          Schema.Struct<{
            readonly replaceSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
            readonly selectedSpellId: Schema.brand<Schema.Trimmed, "UnitId">;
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
export type CharacterBuildClassLevelGainSchemaInput = Schema.Schema.Type<
  typeof CharacterBuildClassLevelGainSchema
>;
