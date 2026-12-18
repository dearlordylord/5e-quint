import { type CharacterStartingLanguages } from "@dnd/shared/game-facts";
import { Schema } from "effect";
export { CreationChoiceOptionIdSchema } from "./types.ts";
export declare const PositiveIntegerSchema: Schema.brand<
  Schema.Number,
  "PositiveInteger"
>;
export declare const AbilityScoreAssignmentSchema: Schema.Struct<{
  readonly str: Schema.brand<Schema.Number, "AbilityScore">;
  readonly dex: Schema.brand<Schema.Number, "AbilityScore">;
  readonly con: Schema.brand<Schema.Number, "AbilityScore">;
  readonly int: Schema.brand<Schema.Number, "AbilityScore">;
  readonly wis: Schema.brand<Schema.Number, "AbilityScore">;
  readonly cha: Schema.brand<Schema.Number, "AbilityScore">;
}>;
export declare const OriginLanguagesSchema: Schema.refine<
  CharacterStartingLanguages,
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
export declare const UnitChoiceSourceSchema: Schema.Struct<{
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
export declare const LoadoutSourceSchema: Schema.Struct<{
  readonly tag: Schema.Literal<"loadout">;
  readonly equipmentUnitId: Schema.brand<
    Schema.brand<Schema.Trimmed, "UnitId">,
    "LoadoutEquipmentUnitId"
  >;
  readonly slot: Schema.Literals<readonly ["armor", "shield", "weapon"]>;
}>;
export declare const DawnOccurrenceIdSchema: Schema.brand<
  Schema.Trimmed,
  "DawnOccurrenceId"
>;
export type DawnOccurrenceId = typeof DawnOccurrenceIdSchema.Type;
export declare const OwnedItemInstanceSchema: Schema.Struct<{
  readonly kind: Schema.Literal<"itemInstance">;
  readonly instanceId: Schema.brand<Schema.Trimmed, "OwnedItemInstanceId">;
  readonly definitionId: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly remaining: Schema.brand<Schema.Number, "ResourceCount">;
  readonly dawnRecharge: Schema.optionalKey<
    Schema.Struct<{
      readonly poolId: Schema.brand<Schema.Trimmed, "ItemChargePoolId">;
      readonly consumedOccurrenceIds: Schema.NonEmptyArray<
        Schema.brand<Schema.Trimmed, "DawnOccurrenceId">
      >;
    }>
  >;
}>;
export declare const RetainedCharacterEquipmentSchema: Schema.Struct<{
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
              readonly poolId: Schema.brand<Schema.Trimmed, "ItemChargePoolId">;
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
          readonly spellcastingFocusKind: Schema.Literals<readonly ["arcane"]>;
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
