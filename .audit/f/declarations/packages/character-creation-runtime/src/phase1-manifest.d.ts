import { SURFACE_ABILITIES } from "@dnd/shared/game-facts";
import {
  type ChoiceCount,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
} from "./types.ts";
import type {
  AbilityScore,
  PositiveInteger,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
export declare const INITIAL_CHARACTER_DRAFT_PATHS: readonly [
  "draft.progression.initial",
  "draft.background",
  "draft.species",
  "draft.abilityScoreGeneration",
  "draft.speciesSize",
  "draft.draconicAncestry",
  "draft.languages",
  "draft.alignment",
];
export declare const PHASE1_CLASS_FIGHTER_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_BARD_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_CLERIC_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_DRUID_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_MONK_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const WIDTH_CLASS_WIZARD_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_ROGUE_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_SORCERER_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_PALADIN_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_RANGER_CLASS_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_LEVEL_ONE_CLASS_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SRD_LEVEL_THREE_SUBCLASS_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const PHASE1_BACKGROUND_SOLDIER_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_CHARACTER_ADMISSION_BACKGROUND_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const PHASE1_SPECIES_ORC_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_GNOME_SPECIES_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_LONGSWORD_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_DAGGER_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_SPEAR_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_FLAIL_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_WEAPON_SHORTSWORD_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_SHIELD_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID: string &
  import("effect/Brand").Brand<"UnitId">;
export declare const SUPPORTED_FIGHTING_STYLE_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SUPPORTED_BACKGROUND_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SUPPORTED_PURCHASE_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SUPPORTED_COIN_GRANT_PURCHASE_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SUPPORTED_SPECIES_OPTION_IDS: readonly CreationChoiceOptionId[];
export declare const SUPPORTED_SPECIES_SIZE_OPTION_IDS: readonly CreationChoiceOptionId[];
export declare const SUPPORTED_FIGHTER_SKILL_OPTION_IDS: readonly [
  CreationChoiceOptionId,
  CreationChoiceOptionId,
];
export declare const SUPPORTED_FIGHTING_STYLE_OPTION_IDS: readonly CreationChoiceOptionId[];
export declare const PHASE1_WEAPON_MASTERY_UNIT_IDS: readonly [
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
  string & import("effect/Brand").Brand<"UnitId">,
];
export declare const SUPPORTED_WEAPON_MASTERY_OPTION_IDS: readonly CreationChoiceOptionId[];
export declare const PHASE1_CHARACTER_STARTING_LANGUAGES: readonly [
  "Common",
  "Dwarvish",
  "Goblin",
];
export declare const SUPPORTED_LANGUAGE_OPTION_IDS: CreationChoiceOptionId[];
export declare const PHASE1_CLASS_EQUIPMENT_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_BACKGROUND_TOOL_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_LOADOUT_ARMOR_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_LOADOUT_SHIELD_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_LOADOUT_WEAPON_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_SELECTION: {
  readonly kind: "twoAndOne";
  readonly plusTwo: "str";
  readonly plusOne: "con";
};
export declare const PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID: CreationChoiceOptionId;
export declare const PHASE1_CHARACTER_ALIGNMENT: {
  readonly order: "lawful";
  readonly morality: "good";
};
export declare const PHASE1_ALIGNMENT_OPTION_ID: CreationChoiceOptionId;
export declare const BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY =
  "background_ability_score_increase";
export declare const BACKGROUND_TOOL_CHOICE_KEY = "background_tool_choice";
export declare const CLASS_EQUIPMENT_CHOICE_KEY = "class_equipment_choice";
export declare const BACKGROUND_EQUIPMENT_CHOICE_KEY =
  "background_equipment_choice";
export declare const EQUIPMENT_PURCHASE_CHOICE_KEY = "equipment_purchase";
export declare const CLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "class_skill_proficiency_choice";
export declare const CLASS_TOOL_PROFICIENCY_CHOICE_KEY =
  "class_tool_proficiency_choice";
export declare const CLASS_SUBCLASS_CHOICE_KEY = "class_subclass_choice";
export declare const CLASS_FEATURE_FEAT_CHOICE_KEY =
  "class_feature_feat_choice";
export declare const CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY =
  "class_feature_ability_score_increase_choice";
export declare const CLASS_FEATURE_PROFICIENCY_CHOICE_KEY =
  "class_feature_proficiency_choice";
export declare const ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY =
  "origin_feat_proficiency_choice";
export declare const ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY =
  "origin_feat_magic_initiate_cantrip_choice";
export declare const ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY =
  "origin_feat_magic_initiate_level_one_spell_choice";
export declare const ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY =
  "origin_feat_magic_initiate_spellcasting_ability_choice";
export declare const SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY =
  "species_trait_proficiency_choice";
export declare const GNOMISH_LINEAGE_CHOICE_KEY = "gnome_lineage";
export declare const ELVEN_LINEAGE_CHOICE_KEY = "elven_lineage";
export declare const FIENDISH_LEGACY_CHOICE_KEY = "fiendish_legacy";
export declare const SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY =
  "species_lineage_spellcasting_ability";
export declare const SPECIES_ORIGIN_FEAT_CHOICE_KEY =
  "species_origin_feat_choice";
export declare const SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY =
  "species_origin_feat_proficiency_choice";
export declare const CLASS_FEATURE_LANGUAGE_CHOICE_KEY =
  "class_feature_language_choice";
export declare const DIVINE_ORDER_CHOICE_KEY = "divine_order";
export declare const PRIMAL_ORDER_CHOICE_KEY = "primal_order";
export declare const BLESSED_STRIKES_CHOICE_KEY = "blessed_strikes";
export declare const ELEMENTAL_FURY_CHOICE_KEY = "elemental_fury";
export declare const ELEMENTAL_AFFINITY_CHOICE_KEY = "elemental_affinity";
export declare const PALADIN_FIGHTING_STYLE_CHOICE_KEY =
  "paladin_fighting_style";
export declare const RANGER_FIGHTING_STYLE_CHOICE_KEY = "ranger_fighting_style";
export declare const HUNTERS_PREY_CHOICE_KEY = "hunters_prey";
export declare const BARD_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "bard_multiclass_skill_proficiency";
export declare const BARD_MULTICLASS_MUSICAL_INSTRUMENT_PROFICIENCY_CHOICE_KEY =
  "bard_multiclass_musical_instrument_proficiency";
export declare const RANGER_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "ranger_multiclass_skill_proficiency";
export declare const ROGUE_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "rogue_multiclass_skill_proficiency";
export declare const ELDRITCH_INVOCATIONS_CHOICE_KEY = "eldritch_invocations";
export declare const SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY: "sorcerer_metamagic_options";
export declare const MULTICLASS_PROFICIENCY_CHOICE_KEYS: readonly [
  "bard_multiclass_skill_proficiency",
  "bard_multiclass_musical_instrument_proficiency",
  "ranger_multiclass_skill_proficiency",
  "rogue_multiclass_skill_proficiency",
];
export declare const WEAPON_MASTERY_OPTIONS_CHOICE_KEY =
  "weapon_mastery_options";
export declare const CLASS_CANTRIP_CHOICE_KEY = "class_cantrip_choices";
export declare const CLASS_PREPARED_SPELL_CHOICE_KEY =
  "class_prepared_spell_choices";
export declare const WIZARD_CANTRIP_CHOICE_KEY = "wizard_cantrip_choices";
export declare const WIZARD_SPELLBOOK_CHOICE_KEY = "wizard_spellbook_choices";
export declare const WIZARD_PREPARED_SPELL_CHOICE_KEY =
  "wizard_prepared_spell_choices";
export declare const LOADOUT_ARMOR_SLOT = "armor";
export declare const LOADOUT_SHIELD_SLOT = "shield";
export declare const LOADOUT_WEAPON_SLOT = "weapon";
export declare const EXACTLY_ONE_CHOICE: {
  readonly tag: "exactly";
  readonly count: ChoiceCount;
};
type SurfaceAbility = (typeof SURFACE_ABILITIES)[number];
type AbilityScoreIncreaseChoiceMethod =
  | {
      readonly kind: "one_score";
      readonly increase: PositiveInteger;
    }
  | {
      readonly kind: "two_scores";
      readonly primaryIncrease: PositiveInteger;
      readonly secondaryIncrease: PositiveInteger;
    };
type AbilityScoreIncreaseAbilityScope =
  | {
      readonly kind: "all_abilities";
    }
  | {
      readonly kind: "specific_abilities";
      readonly abilities: ReadonlyNonEmptyArray<SurfaceAbility>;
    };
export type AbilityScoreIncreaseChoiceSpec = {
  readonly abilityScope: AbilityScoreIncreaseAbilityScope;
  readonly maxScore: AbilityScore;
  readonly methods: ReadonlyNonEmptyArray<AbilityScoreIncreaseChoiceMethod>;
};
export declare function abilityScoreIncreaseChoiceOptions(
  choice: AbilityScoreIncreaseChoiceSpec,
): readonly CreationChoiceOption[];
export declare function abilityScoreIncreaseChoiceOptionIds(
  choice: AbilityScoreIncreaseChoiceSpec,
): readonly CreationChoiceOptionId[];
export { SURFACE_ABILITIES };
