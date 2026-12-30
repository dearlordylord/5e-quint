import {
  SURFACE_ABILITIES,
  alignmentOptionId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import {
  creationChoiceOptionId,
  INITIAL_PROGRESSION_DRAFT_PATH,
  type BackgroundAbilityScoreIncreaseSelection,
  CHARACTER_SPECIES_SIZE_SELECTIONS,
  type CharacterAlignment,
  type CharacterDraftPath,
  type CharacterStartingLanguages,
  type ChoiceCardinality,
  type ChoiceCount,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type LoadoutSlot,
  type UnitChoiceKey,
} from "./types.ts";
import {
  abilityScoreIncreaseOneScoreOptionId,
  requireAbilityScoreIncreaseTwoScoresOptionId,
} from "./choice-option-codecs.ts";
import { backgroundAbilityScoreIncreaseOptionId } from "./hole-factories.ts";
import { Match } from "effect";
import type {
  AbilityScore,
  PositiveInteger,
  ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY as SURFACE_SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY } from "@dnd/surface/surface/schema";

export const INITIAL_CHARACTER_DRAFT_PATHS = [
  INITIAL_PROGRESSION_DRAFT_PATH,
  "draft.background",
  "draft.species",
  "draft.abilityScoreGeneration",
  "draft.speciesSize",
  "draft.draconicAncestry",
  "draft.languages",
  "draft.alignment",
] as const satisfies ReadonlyArray<CharacterDraftPath>;

// This manifest started as the first supported character-creation vertical from
// plans/phase1-fighter-manifest.md: an Orc Soldier Fighter using Standard
// Array, Dwarvish and Goblin, Lawful Good, level-1 Fighter choices, Chain Mail
// + Shield + one-handed Longsword, and the Goblin Warrior battle setup.
// The default support profile now admits the complete Standard Language,
// alignment, and surfaced Fighter-skill choice boundaries; these phase-one
// values remain stable fixture choices for tests and examples.
export const PHASE1_CLASS_FIGHTER_UNIT_ID = authoredUnitId("class_fighter");
export const SRD_BARD_CLASS_UNIT_ID = authoredUnitId("class_bard");
export const SRD_CLERIC_CLASS_UNIT_ID = authoredUnitId("class_cleric");
export const SRD_DRUID_CLASS_UNIT_ID = authoredUnitId("class_druid");
export const SRD_MONK_CLASS_UNIT_ID = authoredUnitId("class_monk");
export const WIDTH_CLASS_WIZARD_UNIT_ID = authoredUnitId("class_wizard");
export const SRD_ROGUE_CLASS_UNIT_ID = authoredUnitId("class_rogue");
export const SRD_SORCERER_CLASS_UNIT_ID = authoredUnitId("class_sorcerer");
export const SRD_PALADIN_CLASS_UNIT_ID = authoredUnitId("class_paladin");
export const SRD_RANGER_CLASS_UNIT_ID = authoredUnitId("class_ranger");
export const SRD_LEVEL_ONE_CLASS_UNIT_IDS = [
  authoredUnitId("class_barbarian"),
  authoredUnitId(SRD_BARD_CLASS_UNIT_ID),
  authoredUnitId(SRD_CLERIC_CLASS_UNIT_ID),
  authoredUnitId(SRD_DRUID_CLASS_UNIT_ID),
  authoredUnitId(PHASE1_CLASS_FIGHTER_UNIT_ID),
  authoredUnitId(SRD_MONK_CLASS_UNIT_ID),
  authoredUnitId(SRD_PALADIN_CLASS_UNIT_ID),
  authoredUnitId(SRD_RANGER_CLASS_UNIT_ID),
  authoredUnitId(SRD_ROGUE_CLASS_UNIT_ID),
  authoredUnitId(SRD_SORCERER_CLASS_UNIT_ID),
  authoredUnitId("class_warlock"),
  authoredUnitId(WIDTH_CLASS_WIZARD_UNIT_ID),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const SRD_LEVEL_THREE_SUBCLASS_UNIT_IDS = [
  authoredUnitId("subclass_barbarian_path_of_the_berserker"),
  authoredUnitId("subclass_bard_college_of_lore"),
  authoredUnitId("subclass_cleric_life_domain"),
  authoredUnitId("subclass_druid_circle_of_the_land"),
  authoredUnitId("subclass_fighter_champion"),
  authoredUnitId("subclass_monk_warrior_of_the_open_hand"),
  authoredUnitId("subclass_paladin_oath_of_devotion"),
  authoredUnitId("subclass_ranger_hunter"),
  authoredUnitId("subclass_rogue_thief"),
  authoredUnitId("subclass_sorcerer_draconic_sorcery"),
  authoredUnitId("subclass_warlock_fiend_patron"),
  authoredUnitId("subclass_wizard_evoker"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const PHASE1_BACKGROUND_SOLDIER_UNIT_ID =
  authoredUnitId("background_soldier");
export const SRD_CHARACTER_ADMISSION_BACKGROUND_UNIT_IDS = [
  authoredUnitId("background_acolyte"),
  authoredUnitId("background_criminal"),
  authoredUnitId("background_sage"),
  authoredUnitId(PHASE1_BACKGROUND_SOLDIER_UNIT_ID),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const PHASE1_SPECIES_ORC_UNIT_ID = authoredUnitId("species_orc");
export const SRD_GNOME_SPECIES_UNIT_ID = authoredUnitId("species_gnome");
export const SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS = [
  authoredUnitId("species_dragonborn"),
  authoredUnitId("species_dwarf"),
  authoredUnitId("species_elf"),
  authoredUnitId(SRD_GNOME_SPECIES_UNIT_ID),
  authoredUnitId("species_halfling"),
  authoredUnitId("species_human"),
  authoredUnitId("species_goliath"),
  authoredUnitId(PHASE1_SPECIES_ORC_UNIT_ID),
  authoredUnitId("species_tiefling"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID =
  authoredUnitId("armor_chain_mail");
export const PHASE1_WEAPON_LONGSWORD_UNIT_ID =
  authoredUnitId("weapon_longsword");
export const PHASE1_WEAPON_DAGGER_UNIT_ID = authoredUnitId("weapon_dagger");
export const PHASE1_WEAPON_SPEAR_UNIT_ID = authoredUnitId("weapon_spear");
export const PHASE1_WEAPON_FLAIL_UNIT_ID = authoredUnitId("weapon_flail");
const PHASE1_WEAPON_GREATAXE_UNIT_ID = authoredUnitId("weapon_greataxe");
export const PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID = authoredUnitId(
  "weapon_quarterstaff",
);
export const PHASE1_WEAPON_SHORTSWORD_UNIT_ID =
  authoredUnitId("weapon_shortsword");
export const PHASE1_SHIELD_UNIT_ID = authoredUnitId("equipment_shield");
export const PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID = authoredUnitId("defense");
export const PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID =
  authoredUnitId("feat_archery");
export const PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID =
  authoredUnitId("feat_great_weapon_fighting");
export const PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID = authoredUnitId(
  "feat_two_weapon_fighting",
);
export const SUPPORTED_FIGHTING_STYLE_UNIT_IDS = [
  authoredUnitId(PHASE1_FIGHTING_STYLE_DEFENSE_UNIT_ID),
  authoredUnitId(PHASE1_FIGHTING_STYLE_ARCHERY_UNIT_ID),
  authoredUnitId(PHASE1_FIGHTING_STYLE_GREAT_WEAPON_FIGHTING_UNIT_ID),
  authoredUnitId(PHASE1_FIGHTING_STYLE_TWO_WEAPON_FIGHTING_UNIT_ID),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;

export const SUPPORTED_BACKGROUND_UNIT_IDS =
  SRD_CHARACTER_ADMISSION_BACKGROUND_UNIT_IDS;
export const SUPPORTED_PURCHASE_UNIT_IDS = [
  authoredUnitId("potion_of_healing"),
  authoredUnitId("armor_hide_armor"),
  authoredUnitId("weapon_light_crossbow"),
  authoredUnitId(PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_LONGSWORD_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_DAGGER_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_FLAIL_UNIT_ID),
  authoredUnitId(PHASE1_SHIELD_UNIT_ID),
  authoredUnitId("weapon_javelin"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const SUPPORTED_COIN_GRANT_PURCHASE_UNIT_IDS = [
  authoredUnitId("potion_of_healing"),
  authoredUnitId(PHASE1_WEAPON_LONGSWORD_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_DAGGER_UNIT_ID),
  authoredUnitId(PHASE1_SHIELD_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_FLAIL_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const SUPPORTED_SPECIES_OPTION_IDS = [
  ...SRD_CHARACTER_ADMISSION_SPECIES_UNIT_IDS.map(creationChoiceOptionId),
] as const satisfies ReadonlyArray<CreationChoiceOptionId>;
export const SUPPORTED_SPECIES_SIZE_OPTION_IDS = [
  ...CHARACTER_SPECIES_SIZE_SELECTIONS.map(creationChoiceOptionId),
] as const satisfies ReadonlyArray<CreationChoiceOptionId>;
export const SUPPORTED_FIGHTER_SKILL_OPTION_IDS = [
  creationChoiceOptionId("perception"),
  creationChoiceOptionId("survival"),
] as const satisfies ReadonlyArray<CreationChoiceOptionId>;
export const SUPPORTED_FIGHTING_STYLE_OPTION_IDS = [
  ...SUPPORTED_FIGHTING_STYLE_UNIT_IDS.map(creationChoiceOptionId),
] as const satisfies ReadonlyArray<CreationChoiceOptionId>;
/**
 * The weapons whose mastery a character can choose: every published weapon,
 * since Battle runs every Weapon Mastery.
 */
export const PHASE1_WEAPON_MASTERY_UNIT_IDS = [
  authoredUnitId(PHASE1_WEAPON_LONGSWORD_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_SPEAR_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_FLAIL_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_GREATAXE_UNIT_ID),
  authoredUnitId(PHASE1_WEAPON_QUARTERSTAFF_UNIT_ID),
  authoredUnitId("weapon_club"),
  authoredUnitId("weapon_greatclub"),
  authoredUnitId("weapon_handaxe"),
  authoredUnitId("weapon_javelin"),
  authoredUnitId("weapon_mace"),
  authoredUnitId("weapon_dart"),
  authoredUnitId("weapon_light_crossbow"),
  authoredUnitId("weapon_shortbow"),
  authoredUnitId("weapon_sling"),
  authoredUnitId("weapon_battleaxe"),
  authoredUnitId("weapon_glaive"),
  authoredUnitId("weapon_greatsword"),
  authoredUnitId("weapon_halberd"),
  authoredUnitId("weapon_lance"),
  authoredUnitId("weapon_maul"),
  authoredUnitId("weapon_morningstar"),
  authoredUnitId("weapon_pike"),
  authoredUnitId("weapon_rapier"),
  authoredUnitId("weapon_shortsword"),
  authoredUnitId("weapon_trident"),
  authoredUnitId("weapon_warhammer"),
  authoredUnitId("weapon_war_pick"),
  authoredUnitId("weapon_whip"),
  authoredUnitId("weapon_hand_crossbow"),
  authoredUnitId("weapon_heavy_crossbow"),
  authoredUnitId("weapon_longbow"),
  authoredUnitId("weapon_musket"),
  authoredUnitId("weapon_pistol"),
  authoredUnitId("weapon_blowgun"),
  authoredUnitId("weapon_dagger"),
  authoredUnitId("weapon_light_hammer"),
  authoredUnitId("weapon_scimitar"),
  authoredUnitId("weapon_sickle"),
] as const satisfies ReadonlyArray<UnitRecord["id"]>;
export const SUPPORTED_WEAPON_MASTERY_OPTION_IDS = [
  ...PHASE1_WEAPON_MASTERY_UNIT_IDS.map(creationChoiceOptionId),
] as const satisfies ReadonlyArray<CreationChoiceOptionId>;
export const PHASE1_CHARACTER_STARTING_LANGUAGES = [
  "Common",
  "Dwarvish",
  "Goblin",
] as const satisfies CharacterStartingLanguages;
export const SUPPORTED_LANGUAGE_OPTION_IDS =
  PHASE1_CHARACTER_STARTING_LANGUAGES.filter(
    (language) => language !== "Common",
  ).map(creationChoiceOptionId);

export const PHASE1_CLASS_EQUIPMENT_OPTION_ID =
  creationChoiceOptionId("option_c");
export const PHASE1_BACKGROUND_EQUIPMENT_OPTION_ID =
  creationChoiceOptionId("option_b");
export const PHASE1_BACKGROUND_TOOL_OPTION_ID =
  creationChoiceOptionId("tool_dice_set");
export const PHASE1_LOADOUT_ARMOR_OPTION_ID = creationChoiceOptionId(
  PHASE1_ARMOR_CHAIN_MAIL_UNIT_ID,
);
export const PHASE1_LOADOUT_SHIELD_OPTION_ID = creationChoiceOptionId(
  PHASE1_SHIELD_UNIT_ID,
);
export const PHASE1_LOADOUT_WEAPON_OPTION_ID = creationChoiceOptionId(
  `${PHASE1_WEAPON_LONGSWORD_UNIT_ID}:one_handed`,
);
export const PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_SELECTION = {
  kind: "twoAndOne",
  plusTwo: "str",
  plusOne: "con",
} as const satisfies BackgroundAbilityScoreIncreaseSelection;
export const PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_OPTION_ID =
  backgroundAbilityScoreIncreaseOptionId(
    PHASE1_BACKGROUND_ABILITY_SCORE_INCREASE_SELECTION,
  );
export const PHASE1_CHARACTER_ALIGNMENT = {
  order: "lawful",
  morality: "good",
} as const satisfies CharacterAlignment;
export const PHASE1_ALIGNMENT_OPTION_ID = creationChoiceOptionId(
  alignmentOptionId(PHASE1_CHARACTER_ALIGNMENT),
);

export const BACKGROUND_ABILITY_SCORE_INCREASE_CHOICE_KEY =
  "background_ability_score_increase" satisfies UnitChoiceKey;
export const BACKGROUND_TOOL_CHOICE_KEY =
  "background_tool_choice" satisfies UnitChoiceKey;
export const CLASS_EQUIPMENT_CHOICE_KEY =
  "class_equipment_choice" satisfies UnitChoiceKey;
export const BACKGROUND_EQUIPMENT_CHOICE_KEY =
  "background_equipment_choice" satisfies UnitChoiceKey;
export const EQUIPMENT_PURCHASE_CHOICE_KEY =
  "equipment_purchase" satisfies UnitChoiceKey;
export const CLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "class_skill_proficiency_choice" satisfies UnitChoiceKey;
export const CLASS_TOOL_PROFICIENCY_CHOICE_KEY =
  "class_tool_proficiency_choice" satisfies UnitChoiceKey;
export const CLASS_SUBCLASS_CHOICE_KEY =
  "class_subclass_choice" satisfies UnitChoiceKey;
export const CLASS_FEATURE_FEAT_CHOICE_KEY =
  "class_feature_feat_choice" satisfies UnitChoiceKey;
export const CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY =
  "class_feature_ability_score_increase_choice" satisfies UnitChoiceKey;
export const CLASS_FEATURE_PROFICIENCY_CHOICE_KEY =
  "class_feature_proficiency_choice" satisfies UnitChoiceKey;
export const ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY =
  "origin_feat_proficiency_choice" satisfies UnitChoiceKey;
export const ORIGIN_FEAT_MAGIC_INITIATE_CANTRIP_CHOICE_KEY =
  "origin_feat_magic_initiate_cantrip_choice" satisfies UnitChoiceKey;
export const ORIGIN_FEAT_MAGIC_INITIATE_LEVEL_ONE_SPELL_CHOICE_KEY =
  "origin_feat_magic_initiate_level_one_spell_choice" satisfies UnitChoiceKey;
export const ORIGIN_FEAT_MAGIC_INITIATE_SPELLCASTING_ABILITY_CHOICE_KEY =
  "origin_feat_magic_initiate_spellcasting_ability_choice" satisfies UnitChoiceKey;
export const SPECIES_TRAIT_PROFICIENCY_CHOICE_KEY =
  "species_trait_proficiency_choice" satisfies UnitChoiceKey;
export const GNOMISH_LINEAGE_CHOICE_KEY =
  "gnome_lineage" satisfies UnitChoiceKey;
export const ELVEN_LINEAGE_CHOICE_KEY = "elven_lineage" satisfies UnitChoiceKey;
export const FIENDISH_LEGACY_CHOICE_KEY =
  "fiendish_legacy" satisfies UnitChoiceKey;
export const SPECIES_LINEAGE_SPELLCASTING_ABILITY_CHOICE_KEY =
  "species_lineage_spellcasting_ability" satisfies UnitChoiceKey;
export const GIANT_ANCESTRY_CHOICE_KEY =
  "giant_ancestry" satisfies UnitChoiceKey;
export const SPECIES_ORIGIN_FEAT_CHOICE_KEY =
  "species_origin_feat_choice" satisfies UnitChoiceKey;
export const SPECIES_ORIGIN_FEAT_PROFICIENCY_CHOICE_KEY =
  "species_origin_feat_proficiency_choice" satisfies UnitChoiceKey;
export const CLASS_FEATURE_LANGUAGE_CHOICE_KEY =
  "class_feature_language_choice" satisfies UnitChoiceKey;
export const DIVINE_ORDER_CHOICE_KEY = "divine_order" satisfies UnitChoiceKey;
export const PRIMAL_ORDER_CHOICE_KEY = "primal_order" satisfies UnitChoiceKey;
export const BLESSED_STRIKES_CHOICE_KEY =
  "blessed_strikes" satisfies UnitChoiceKey;
export const ELEMENTAL_FURY_CHOICE_KEY =
  "elemental_fury" satisfies UnitChoiceKey;
export const ELEMENTAL_AFFINITY_CHOICE_KEY =
  "elemental_affinity" satisfies UnitChoiceKey;
export const PALADIN_FIGHTING_STYLE_CHOICE_KEY =
  "paladin_fighting_style" satisfies UnitChoiceKey;
export const RANGER_FIGHTING_STYLE_CHOICE_KEY =
  "ranger_fighting_style" satisfies UnitChoiceKey;
export const HUNTERS_PREY_CHOICE_KEY = "hunters_prey" satisfies UnitChoiceKey;
export const BARD_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "bard_multiclass_skill_proficiency" satisfies UnitChoiceKey;
export const BARD_MULTICLASS_MUSICAL_INSTRUMENT_PROFICIENCY_CHOICE_KEY =
  "bard_multiclass_musical_instrument_proficiency" satisfies UnitChoiceKey;
export const RANGER_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "ranger_multiclass_skill_proficiency" satisfies UnitChoiceKey;
export const ROGUE_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY =
  "rogue_multiclass_skill_proficiency" satisfies UnitChoiceKey;
export const ELDRITCH_INVOCATIONS_CHOICE_KEY =
  "eldritch_invocations" satisfies UnitChoiceKey;
export const SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY =
  SURFACE_SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY satisfies UnitChoiceKey;
export const MULTICLASS_PROFICIENCY_CHOICE_KEYS = [
  BARD_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  BARD_MULTICLASS_MUSICAL_INSTRUMENT_PROFICIENCY_CHOICE_KEY,
  RANGER_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  ROGUE_MULTICLASS_SKILL_PROFICIENCY_CHOICE_KEY,
] as const satisfies ReadonlyArray<UnitChoiceKey>;
export const WEAPON_MASTERY_OPTIONS_CHOICE_KEY =
  "weapon_mastery_options" satisfies UnitChoiceKey;
export const CLASS_CANTRIP_CHOICE_KEY =
  "class_cantrip_choices" satisfies UnitChoiceKey;
export const CLASS_PREPARED_SPELL_CHOICE_KEY =
  "class_prepared_spell_choices" satisfies UnitChoiceKey;
export const WIZARD_CANTRIP_CHOICE_KEY =
  "wizard_cantrip_choices" satisfies UnitChoiceKey;
export const WIZARD_SPELLBOOK_CHOICE_KEY =
  "wizard_spellbook_choices" satisfies UnitChoiceKey;
export const WIZARD_PREPARED_SPELL_CHOICE_KEY =
  "wizard_prepared_spell_choices" satisfies UnitChoiceKey;
export const LOADOUT_ARMOR_SLOT = "armor" satisfies LoadoutSlot;
export const LOADOUT_SHIELD_SLOT = "shield" satisfies LoadoutSlot;
export const LOADOUT_WEAPON_SLOT = "weapon" satisfies LoadoutSlot;
export const EXACTLY_ONE_CHOICE = {
  tag: "exactly",
  count: 1 as ChoiceCount,
} as const satisfies ChoiceCardinality;

type SurfaceAbility = (typeof SURFACE_ABILITIES)[number];
const byKind = Match.discriminator("kind");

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

export function abilityScoreIncreaseChoiceOptions(
  choice: AbilityScoreIncreaseChoiceSpec,
): readonly CreationChoiceOption[] {
  const abilities = abilityScoreIncreaseAbilities(choice.abilityScope);
  return choice.methods.flatMap((method) => {
    if (method.kind === "one_score") {
      return abilities.map((ability) => ({
        optionId: abilityScoreIncreaseOneScoreOptionId({
          ability,
          increase: method.increase,
          maxScore: choice.maxScore,
        }),
        label: `${ability.toUpperCase()} +${method.increase}`,
      }));
    }

    return unorderedSurfaceAbilityPairs(abilities).map(
      ([primary, secondary]) => ({
        optionId: requireAbilityScoreIncreaseTwoScoresOptionId({
          primary,
          primaryIncrease: method.primaryIncrease,
          secondary,
          secondaryIncrease: method.secondaryIncrease,
          maxScore: choice.maxScore,
        }),
        label: `${primary.toUpperCase()} +${method.primaryIncrease}, ${secondary.toUpperCase()} +${method.secondaryIncrease}`,
      }),
    );
  });
}

export function abilityScoreIncreaseChoiceOptionIds(
  choice: AbilityScoreIncreaseChoiceSpec,
): readonly CreationChoiceOptionId[] {
  return abilityScoreIncreaseChoiceOptions(choice).map(
    (option) => option.optionId,
  );
}

function abilityScoreIncreaseAbilities(
  abilityScope: AbilityScoreIncreaseAbilityScope,
): ReadonlyNonEmptyArray<SurfaceAbility> {
  return Match.value(abilityScope).pipe(
    byKind("all_abilities", () => SURFACE_ABILITIES),
    byKind("specific_abilities", (specific) => specific.abilities),
    Match.exhaustive,
  );
}

function unorderedSurfaceAbilityPairs(
  abilities: ReadonlyNonEmptyArray<SurfaceAbility>,
): readonly (readonly [SurfaceAbility, SurfaceAbility])[] {
  return abilities.flatMap((primary, primaryIndex) =>
    abilities
      .slice(primaryIndex + 1)
      .map((secondary) => [primary, secondary] as const),
  );
}

export { SURFACE_ABILITIES };
