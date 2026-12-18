import type { OwnedItemInstanceSchema } from "./character-build-value-schemas.ts";
import { Brand, Result, Schema } from "effect";
import {
  ALIGNMENT_MORALITIES,
  ALIGNMENT_ORDERS,
  CHARACTER_CLASS_LEVELS,
  STANDARD_LANGUAGES,
  type Alignment as CharacterAlignment,
  type AlignmentMorality,
  type AlignmentOrder,
  type CharacterClassLevel,
  type CharacterStartingLanguages,
  type Language,
  type SelectableStandardLanguage,
  type StandardLanguage,
  characterClassLevel,
} from "@dnd/shared/game-facts";
import {
  SUPPORTED_ABILITY_SCORE_METHODS,
  abilityScoreAssignment,
  type ParsedAbilityScoreAssignment,
  type SupportedAbilityScoreMethod,
} from "@dnd/shared-algebras/ability-score-algebra";
import {
  copperPieceAmount,
  isCopperPieceAmount,
  type AbilityScore as AbilityScoreValue,
  type CopperPieceAmount,
  type HeldOwnedItem,
  type HP,
  type Index as IndexType,
  type NonNegativeInteger as NonNegativeIntegerType,
  type PositiveInteger as PositiveIntegerType,
  type WeaponGrip,
} from "@dnd/shared/types";
import type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
import type {
  MagicInitiateSpellAccessSourceFacts,
  SurfaceReadIssueCode,
} from "@dnd/surface/surface/character-creation-readers";
import type {
  Ability,
  ActivationResource,
  ArmorTrainingCategory,
  ClassSpellcastingCreation,
  SpeciesLineageChoiceMechanics,
  PointPoolResource,
  Skill,
  UnitRecord,
  WeaponProficiency,
  WeaponProficiencyCategory,
  WizardSpellcastingCreation,
} from "@dnd/surface/surface/types";
import type {
  CharacterBuildProgression,
  CharacterProgression,
  ClassUnitId,
  ConstitutionModifierAtGainAboveCurrent,
  ConstitutionModifierAtGainBelowEarlier,
  RolledHitDieResultAboveHitDie,
} from "./character-progression-types.ts";
import type { CharacterDevelopment } from "./character-development-types.ts";
export { SUPPORTED_ABILITY_SCORE_METHODS, abilityScoreAssignment };
export type { SupportedAbilityScoreMethod };
export type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";
export type CreationSessionId = string & Brand.Brand<"CreationSessionId">;
export declare const creationSessionId: (value: string) => CreationSessionId;
export type CharacterDraftId = string & Brand.Brand<"CharacterDraftId">;
export declare const characterDraftId: (value: string) => CharacterDraftId;
export { copperPieceAmount, isCopperPieceAmount };
export type { CopperPieceAmount };
export {
  ALIGNMENT_MORALITIES,
  ALIGNMENT_ORDERS,
  CHARACTER_CLASS_LEVELS,
  STANDARD_LANGUAGES,
  type AlignmentMorality,
  type AlignmentOrder,
  type CharacterAlignment,
  type CharacterClassLevel,
  type CharacterStartingLanguages,
  type SelectableStandardLanguage,
  type StandardLanguage,
  characterClassLevel,
};
export declare const INITIAL_PROGRESSION_DRAFT_PATH =
  "draft.progression.initial";
export declare const CHARACTER_DRAFT_PATHS: readonly [
  "draft.progression.initial",
  "draft.background",
  "draft.abilityScoreGeneration",
  "draft.backgroundAbilityScoreIncrease",
  "draft.species",
  "draft.speciesSize",
  "draft.draconicAncestry",
  "draft.languages",
  "draft.alignment",
  "draft.choices",
  "draft.equipment",
];
export type CharacterDraftPath = (typeof CHARACTER_DRAFT_PATHS)[number];
export declare const ABILITY_SCORE_GENERATION_DRAFT_PATH: "draft.abilityScoreGeneration";
export declare const CHARACTER_DRAFT_CHOICE_PATHS: readonly [
  "draft.background",
  "draft.species",
  "draft.speciesSize",
  "draft.draconicAncestry",
  "draft.languages",
  "draft.alignment",
];
export type CharacterDraftChoicePath =
  (typeof CHARACTER_DRAFT_CHOICE_PATHS)[number];
export declare const UNIT_CHOICE_KEYS: readonly [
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
];
export type UnitChoiceKey = (typeof UNIT_CHOICE_KEYS)[number];
export type EldritchInvocationId = string & Brand.Brand<"EldritchInvocationId">;
export declare const eldritchInvocationId: (
  value: string,
) => EldritchInvocationId;
export type SorcererMetamagicOptionId = string &
  Brand.Brand<"SorcererMetamagicOptionId">;
export type SorcererMetamagicOptionIdIssue = {
  readonly tag: "unsupportedSorcererMetamagicOptionId";
  readonly value: string;
};
export declare function sorcererMetamagicOptionId(
  value: string,
): Result.Result<SorcererMetamagicOptionId, SorcererMetamagicOptionIdIssue>;
export declare const LOADOUT_SLOTS: readonly ["armor", "shield", "weapon"];
export type LoadoutSlot = (typeof LOADOUT_SLOTS)[number];
export type UnitChoiceKeyIssue = {
  readonly tag: "unsupportedUnitChoiceKey";
  readonly value: string;
};
export declare function unitChoiceKey(
  value: string,
): Result.Result<UnitChoiceKey, UnitChoiceKeyIssue>;
export type CreationChoiceOptionId = string &
  Brand.Brand<"CreationChoiceOptionId">;
export declare const creationChoiceOptionId: (
  value: string,
) => CreationChoiceOptionId;
export declare const CreationChoiceOptionIdSchema: Schema.brand<
  Schema.String,
  "CreationChoiceOptionId"
>;
export type ChoiceCount = number & Brand.Brand<"ChoiceCount">;
export type ChoiceMinimumCount = NonNegativeIntegerType &
  Brand.Brand<"ChoiceMinimumCount">;
export type DraftRevision = NonNegativeIntegerType &
  Brand.Brand<"DraftRevision">;
export declare const draftRevision: (value: number) => DraftRevision;
export type FillIndex = IndexType & Brand.Brand<"FillIndex">;
export declare const creationFillIndex: (value: number) => FillIndex;
export type HitDieSize = PositiveIntegerType & Brand.Brand<"HitDieSize">;
export declare const hitDieSize: (value: number) => HitDieSize;
export type HitDieTotal = PositiveIntegerType & Brand.Brand<"HitDieTotal">;
export declare const hitDieTotal: (value: number) => HitDieTotal;
export type ChoiceCardinality =
  | {
      readonly tag: "exactly";
      readonly count: ChoiceCount;
    }
  | {
      readonly tag: "between";
      readonly min: ChoiceMinimumCount;
      readonly max: ChoiceCount;
    };
export declare function exactChoiceCardinality(
  count: number,
): ChoiceCardinality | undefined;
export declare function boundedChoiceCardinality(input: {
  readonly min: number;
  readonly max: number;
}): ChoiceCardinality | undefined;
export declare function choiceCardinalityBounds(
  cardinality: ChoiceCardinality,
): {
  readonly min: ChoiceMinimumCount | ChoiceCount;
  readonly max: ChoiceCount;
};
export declare function choiceCardinalityMax(
  cardinality: ChoiceCardinality,
): number;
export type CreationHoleSource =
  | {
      readonly tag: "draft";
      readonly path: CharacterDraftPath;
    }
  | {
      readonly tag: "unitChoice";
      readonly unitId: UnitChoiceSourceUnitId;
      readonly choiceKey: UnitChoiceKey;
      readonly grantLevel?: CharacterClassLevel;
    }
  | {
      readonly tag: "loadout";
      readonly equipmentUnitId: LoadoutEquipmentUnitId;
      readonly slot: LoadoutSlot;
    };
export type UnitChoiceSource = Extract<
  CreationHoleSource,
  {
    readonly tag: "unitChoice";
  }
>;
export type LoadoutSource = Extract<
  CreationHoleSource,
  {
    readonly tag: "loadout";
  }
>;
export type DraftCreationHoleSource = Extract<
  CreationHoleSource,
  {
    readonly tag: "draft";
  }
>;
export type DraftChoiceCreationHoleSource = DraftCreationHoleSource & {
  readonly path: CharacterDraftChoicePath;
};
export type AbilityScoreGenerationSource = DraftCreationHoleSource & {
  readonly path: typeof ABILITY_SCORE_GENERATION_DRAFT_PATH;
};
export type InitialProgressionSource = DraftCreationHoleSource & {
  readonly path: typeof INITIAL_PROGRESSION_DRAFT_PATH;
};
export type ChoiceCreationHoleSource =
  | DraftChoiceCreationHoleSource
  | UnitChoiceSource
  | LoadoutSource;
export type UnitChoiceSourceUnitId = UnitRecord["id"] &
  Brand.Brand<"UnitChoiceSourceUnitId">;
export declare const unitChoiceSourceUnitIdFromUnitId: (
  value: UnitRecord["id"],
) => UnitChoiceSourceUnitId;
export type UnitChoiceSourceUnitIdIssue = {
  readonly tag: "unitChoiceSourceUnitIdEmpty";
  readonly value: string;
};
export declare function unitChoiceSourceUnitId(
  value: string,
): Result.Result<UnitChoiceSourceUnitId, UnitChoiceSourceUnitIdIssue>;
export type LoadoutEquipmentUnitId = UnitRecord["id"] &
  Brand.Brand<"LoadoutEquipmentUnitId">;
export declare const loadoutEquipmentUnitIdFromUnitId: (
  value: UnitRecord["id"],
) => LoadoutEquipmentUnitId;
export type LoadoutEquipmentUnitIdIssue = {
  readonly tag: "loadoutEquipmentUnitIdEmpty";
  readonly value: string;
};
export declare function loadoutEquipmentUnitId(
  value: string,
): Result.Result<LoadoutEquipmentUnitId, LoadoutEquipmentUnitIdIssue>;
export type UnitChoiceSourceKeyText =
  | `u:${number}:${UnitChoiceSourceUnitId}:c:${UnitChoiceKey}`
  | `u:${number}:${UnitChoiceSourceUnitId}:c:${UnitChoiceKey}:g:${CharacterClassLevel}`;
export type UnitChoiceSourceKey = UnitChoiceSourceKeyText &
  Brand.Brand<"UnitChoiceSourceKey">;
export type UnitChoiceSourceKeyIssue =
  | {
      readonly tag: "unitChoiceSourceKeyPrefixMismatch";
      readonly value: string;
    }
  | {
      readonly tag: "unitChoiceSourceKeyMissingLength";
      readonly value: string;
    }
  | {
      readonly tag: "unitChoiceSourceKeyInvalidLength";
      readonly value: string;
      readonly lengthText: string;
    }
  | {
      readonly tag: "unitChoiceSourceKeyMissingChoicePrefix";
      readonly value: string;
    }
  | {
      readonly tag: "unitChoiceSourceKeyUnsupportedChoiceKey";
      readonly value: string;
      readonly choiceKey: string;
    };
export declare function unitChoiceSourceKey(
  source: UnitChoiceSource,
): UnitChoiceSourceKey;
export declare function parseUnitChoiceSourceKey(
  value: string,
): Result.Result<UnitChoiceSource, UnitChoiceSourceKeyIssue>;
export type LoadoutSourceKeyText =
  `e:${number}:${LoadoutEquipmentUnitId}:s:${LoadoutSlot}`;
export type LoadoutSourceKey = LoadoutSourceKeyText &
  Brand.Brand<"LoadoutSourceKey">;
export type LoadoutSourceKeyIssue =
  | {
      readonly tag: "loadoutSourceKeyPrefixMismatch";
      readonly value: string;
    }
  | {
      readonly tag: "loadoutSourceKeyMissingLength";
      readonly value: string;
    }
  | {
      readonly tag: "loadoutSourceKeyInvalidLength";
      readonly value: string;
      readonly lengthText: string;
    }
  | {
      readonly tag: "loadoutSourceKeyMissingSlotPrefix";
      readonly value: string;
    }
  | {
      readonly tag: "loadoutSourceKeyUnsupportedSlot";
      readonly value: string;
      readonly slot: string;
    };
export declare function loadoutSourceKey(
  source: LoadoutSource,
): LoadoutSourceKey;
export declare function parseLoadoutSourceKey(
  value: string,
): Result.Result<LoadoutSource, LoadoutSourceKeyIssue>;
export type CreationHoleIdText =
  | `cc:draft:${CharacterDraftPath}`
  | `cc:unit-source:${UnitChoiceSourceKeyText}`
  | `cc:loadout-source:${LoadoutSourceKeyText}`;
export type CreationHoleId = CreationHoleIdText & Brand.Brand<"CreationHoleId">;
export declare const creationHoleId: (
  value: CreationHoleIdText,
) => CreationHoleId;
export declare function unitChoiceSourceHoleIdText(
  source: UnitChoiceSource,
): CreationHoleIdText;
export declare function loadoutSourceHoleIdText(
  source: LoadoutSource,
): CreationHoleIdText;
export declare function parseCreationHoleId(
  value: string,
): CreationHoleId | null;
export declare const CHARACTER_EQUIPMENT_ITEM_SLOTS: readonly [
  "armor",
  "shield",
  "main",
  "off",
];
export type CharacterEquipmentItemSlot =
  (typeof CHARACTER_EQUIPMENT_ITEM_SLOTS)[number];
export type CharacterEquipmentItemUnitId = UnitRecord["id"] &
  Brand.Brand<"CharacterEquipmentItemUnitId">;
export type CharacterEquipmentItemUnitIdIssue = {
  readonly tag: "characterEquipmentItemUnitIdEmpty";
  readonly value: string;
};
export declare function characterEquipmentItemUnitId(
  value: string,
): Result.Result<
  CharacterEquipmentItemUnitId,
  CharacterEquipmentItemUnitIdIssue
>;
export declare function characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId(
  value: LoadoutEquipmentUnitId,
): CharacterEquipmentItemUnitId;
export declare const ARTISAN_TOOL_PROFICIENCY_IDS: readonly [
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
];
export declare const GAMING_SET_TOOL_PROFICIENCY_IDS: readonly [
  "tool_dice_set",
  "tool_dragonchess_set",
  "tool_playing_card_set",
  "tool_three_dragon_ante_set",
];
export declare const MUSICAL_INSTRUMENT_TOOL_PROFICIENCY_IDS: readonly [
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
];
export declare const OTHER_TOOL_PROFICIENCY_IDS: readonly [
  "disguise_kit",
  "forgery_kit",
  "herbalism_kit",
  "navigators_tools",
  "poisoners_kit",
  "thieves_tools",
];
export declare const CHARACTER_BUILD_TOOL_PROFICIENCY_IDS: readonly [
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
];
export type ToolProficiencyIdText =
  (typeof CHARACTER_BUILD_TOOL_PROFICIENCY_IDS)[number];
export type ToolProficiencyId = ToolProficiencyIdText &
  Brand.Brand<"ToolProficiencyId">;
export declare function isCharacterBuildToolProficiencyId(
  value: string,
): value is ToolProficiencyIdText;
export declare function toolProficiencyId(
  value: ToolProficiencyIdText,
): ToolProficiencyId;
export type CharacterEquipmentItemSource<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> = {
  readonly slot: Slot;
  readonly unitId: CharacterEquipmentItemUnitId;
};
export type CharacterEquipmentItemIdText<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> = `${Slot}:${CharacterEquipmentItemUnitId}`;
export type CharacterEquipmentItemId<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> = CharacterEquipmentItemIdText<Slot> &
  Brand.Brand<"CharacterEquipmentItemId">;
export type CharacterEquipmentItemIdIssue =
  | {
      readonly tag: "characterEquipmentItemIdSlotUnsupported";
      readonly value: string;
    }
  | {
      readonly tag: "characterEquipmentItemIdUnitIdEmpty";
      readonly value: string;
      readonly slot: CharacterEquipmentItemSlot;
    };
export declare function characterEquipmentItemId<
  const Slot extends CharacterEquipmentItemSlot,
>(source: CharacterEquipmentItemSource<Slot>): CharacterEquipmentItemId<Slot>;
export declare function parseCharacterEquipmentItemId(
  value: string,
): Result.Result<CharacterEquipmentItemSource, CharacterEquipmentItemIdIssue>;
export declare function characterEquipmentItemSourceFromId(
  itemId: CharacterEquipmentItemId,
): CharacterEquipmentItemSource;
export type UnitRef = {
  readonly unitId: UnitRecord["id"];
  readonly selectedOption?: UnitRefSelectedOption;
};
export declare const HUNTERS_PREY_SELECTIONS: readonly [
  "woundedTargetWeaponDamage",
  "nearbyDifferentTargetSameWeaponAttack",
];
export declare const UnitRefSelectedOptionSchema: Schema.Union<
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
      readonly optionId: Schema.brand<Schema.String, "CreationChoiceOptionId">;
    }>,
  ]
>;
export type UnitRefSelectedOption = Schema.Schema.Type<
  typeof UnitRefSelectedOptionSchema
>;
export type AbilityScoreGenerationSelection = {
  readonly method: SupportedAbilityScoreMethod;
  readonly assignedScores: CharacterCreationAbilityScoreAssignment;
};
export type TwoAndOneBackgroundAbilityScoreIncreaseSelection = {
  readonly [PlusTwo in Ability]: {
    readonly kind: "twoAndOne";
    readonly plusTwo: PlusTwo;
    readonly plusOne: Exclude<Ability, PlusTwo>;
  };
}[Ability];
export type BackgroundAbilityScoreIncreaseSelection =
  | TwoAndOneBackgroundAbilityScoreIncreaseSelection
  | {
      readonly kind: "oneEach";
    };
export type CharacterEquipmentSelection = {
  readonly selectedUnitIds: readonly UnitRecord["id"][];
};
export declare const CHARACTER_SPECIES_SIZE_SELECTIONS: readonly [
  "medium",
  "small",
];
export type CharacterSpeciesSizeSelection =
  (typeof CHARACTER_SPECIES_SIZE_SELECTIONS)[number];
export declare function isCharacterSpeciesSizeSelection(
  value: string | undefined,
): value is CharacterSpeciesSizeSelection;
export type CharacterDraconicAncestrySelection = string &
  Brand.Brand<"CharacterDraconicAncestrySelection">;
export declare const characterDraconicAncestrySelection: (
  value: string,
) => CharacterDraconicAncestrySelection;
export type CharacterBuildDraconicAncestryFact = {
  readonly kind: "draconicAncestry";
  readonly ancestorId: CharacterDraconicAncestrySelection;
};
export type CharacterBuildSpeciesLineageId =
  SpeciesLineageChoiceMechanics["options"][number]["id"];
export type CharacterBuildSpeciesLineageSpellcastingAbility =
  SpeciesLineageChoiceMechanics["spellcastingAbilityChoice"]["abilities"][number];
export type CharacterBuildSpeciesLineageFact = {
  readonly kind: "speciesLineage";
  readonly lineageId: CharacterBuildSpeciesLineageId;
  readonly spellcastingAbility: CharacterBuildSpeciesLineageSpellcastingAbility;
};
export type CharacterBuildSpeciesChoiceFacts =
  | {
      readonly draconicAncestry: CharacterBuildDraconicAncestryFact;
      readonly speciesLineage?: never;
    }
  | {
      readonly speciesLineage: CharacterBuildSpeciesLineageFact;
      readonly draconicAncestry?: never;
    };
export type CharacterDraftSelections = {
  readonly progression?: CharacterProgression;
  readonly background?: UnitRecord["id"];
  readonly abilityScoreGeneration?: AbilityScoreGenerationSelection;
  readonly backgroundAbilityScoreIncrease?: BackgroundAbilityScoreIncreaseSelection;
  readonly species?: UnitRecord["id"];
  readonly speciesSize?: CharacterSpeciesSizeSelection;
  readonly draconicAncestry?: CharacterDraconicAncestrySelection;
  readonly languages?: CharacterStartingLanguages;
  readonly alignment?: CharacterAlignment;
  readonly choices: readonly CharacterChoiceSelection[];
  readonly equipment?: CharacterEquipmentSelection;
};
export type CharacterDraft = {
  readonly draftId: CharacterDraftId;
  readonly selections: CharacterDraftSelections;
  readonly revision: DraftRevision;
};
export type CreationSession = {
  readonly sessionId: CreationSessionId;
  readonly draft: CharacterDraft;
  readonly unitLibrary: UnitCatalog;
};
export type CreationChoiceOption = {
  readonly optionId: CreationChoiceOptionId;
  readonly label: string;
  readonly unitRef?: UnitRef;
};
export type CharacterSelectedChoiceOption = {
  readonly optionId: CreationChoiceOptionId;
  readonly unitRef?: UnitRef;
};
export type LoadoutSelectedChoiceOption = {
  readonly optionId: CreationChoiceOptionId;
};
export type CharacterChoiceSelection =
  | {
      readonly kind: "unitChoice";
      readonly source: UnitChoiceSource;
      readonly options: readonly CharacterSelectedChoiceOption[];
    }
  | {
      readonly kind: "loadout";
      readonly source: LoadoutSource;
      readonly options: readonly [LoadoutSelectedChoiceOption];
    };
export declare const ProgressionCapabilitiesSchema: Schema.Struct<{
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
      readonly startingClassUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
      readonly gainedClassUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
    }>
  >;
}>;
export type ProgressionCapabilities = typeof ProgressionCapabilitiesSchema.Type;
export declare const CreationProgressionClassFactSchema: Schema.Struct<{
  readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly hitPointDie: Schema.Int;
}>;
export type ProgressionCreationHole = {
  readonly kind: "progression";
  readonly holeId: CreationHoleId;
  readonly source: InitialProgressionSource;
  readonly capabilities: ProgressionCapabilities;
  readonly classes: readonly {
    readonly classUnitId: ClassUnitId;
    readonly label: string;
    readonly hitPointDie: typeof CreationProgressionClassFactSchema.Type.hitPointDie;
  }[];
};
export type CreationHole =
  | ProgressionCreationHole
  | {
      readonly kind: "choice";
      readonly holeId: CreationHoleId;
      readonly source: ChoiceCreationHoleSource;
      readonly cardinality: ChoiceCardinality;
      readonly options: readonly CreationChoiceOption[];
    }
  | {
      readonly kind: "abilityScores";
      readonly holeId: CreationHoleId;
      readonly source: AbilityScoreGenerationSource;
      readonly methods: readonly SupportedAbilityScoreMethod[];
    };
export type ChoiceCreationHole = Extract<
  CreationHole,
  {
    readonly kind: "choice";
  }
>;
export declare const RolledCreationClassLevelSchema: Schema.Struct<{
  readonly classUnitId: Schema.brand<Schema.Trimmed, "UnitId">;
  readonly hitPointRule: Schema.Struct<{
    readonly tag: Schema.Literal<"rolledHigherLevelGain">;
    readonly hitDieResult: Schema.brand<
      Schema.brand<Schema.Number, "PositiveInteger">,
      "DieRollResult"
    >;
  }>;
}>;
export declare const CreationClassPathSchema: Schema.TupleWithRest<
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
export type ProgressionCreationFill = {
  readonly kind: "progression";
  readonly holeId: CreationHoleId;
  readonly classPath: typeof CreationClassPathSchema.Type;
};
export type CreationFill =
  | ProgressionCreationFill
  | {
      readonly kind: "choice";
      readonly holeId: CreationHoleId;
      readonly optionIds: readonly CreationChoiceOptionId[];
    }
  | {
      readonly kind: "abilityScores";
      readonly holeId: CreationHoleId;
      readonly method: SupportedAbilityScoreMethod;
      readonly value: CharacterCreationAbilityScoreAssignment;
    };
export declare const CREATION_FILL_ISSUE_CODES: readonly [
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
];
export type CreationFillIssueCode = (typeof CREATION_FILL_ISSUE_CODES)[number];
export type CreationFillIssue = {
  readonly tag: "illegalFill";
  readonly holeId: CreationHoleId;
  readonly fillIndex: FillIndex;
  readonly code: CreationFillIssueCode;
  readonly message: string;
};
export declare const CREATION_BATCH_ISSUE_CODES: readonly ["staleRevision"];
export type CreationBatchIssueCode =
  (typeof CREATION_BATCH_ISSUE_CODES)[number];
export type CreationBatchIssue = {
  readonly tag: "illegalBatch";
  readonly code: CreationBatchIssueCode;
  readonly message: string;
};
export type CreationFinalizationReadableUnitRole =
  | "class"
  | "background"
  | "species";
export type CreationFinalizationLookupUnitRole =
  | CreationFinalizationReadableUnitRole
  | "feat";
export type CreationFinalizationIllegalCause =
  | {
      readonly tag: "draftIncomplete";
    }
  | {
      readonly tag: "conflictingSpeciesChoiceSources";
      readonly speciesUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "missingDraconicAncestrySource";
      readonly speciesUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "invalidDraconicAncestrySelection";
      readonly speciesUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "multipleSpeciesLineageSources";
      readonly speciesUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "invalidSpeciesLineageSelection";
      readonly traitUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "multipleSpellcastingSlotPools";
    }
  | {
      readonly tag: "multiplePactMagicSlotPools";
    };
export type CharacterBuildProjectionCause =
  | {
      readonly tag: "missingStartingClassFacts";
      readonly projection:
        | "characterBuild"
        | "hitPoints"
        | "proficiencies"
        | "armorTraining";
      readonly classUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "missingHitPointMaximumGrantSourceUnit";
      readonly sourceUnitId: UnitRecord["id"];
    }
  | ({
      readonly tag: "rolledHitDieResultAboveHitDie";
    } & RolledHitDieResultAboveHitDie)
  | ({
      readonly tag: "constitutionModifierAtGainAboveCurrent";
    } & ConstitutionModifierAtGainAboveCurrent)
  | ({
      readonly tag: "constitutionModifierAtGainBelowEarlier";
    } & ConstitutionModifierAtGainBelowEarlier)
  | {
      readonly tag: "unsupportedHitPointMaximumGrant";
      readonly sourceUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "unsupportedClassFeatureLanguage";
      readonly featureUnitId: UnitRecord["id"];
      readonly languageId: string;
    }
  | {
      readonly tag: "duplicateClassFeatureLanguage";
      readonly featureUnitId: UnitRecord["id"];
      readonly language: Language;
    }
  | {
      readonly tag: "missingClassFeatureLanguageChoice";
      readonly featureUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "classFeatureLanguageChoiceCountMismatch";
      readonly featureUnitId: UnitRecord["id"];
      readonly mismatch:
        | {
            readonly tag: "missing";
            readonly receivedCount: NonNegativeIntegerType;
            readonly missingCount: PositiveIntegerType;
          }
        | {
            readonly tag: "extra";
            readonly expectedCount: PositiveIntegerType;
            readonly extraCount: PositiveIntegerType;
          };
    }
  | {
      readonly tag: "unsupportedClassFeatureLanguageChoice";
      readonly featureUnitId: UnitRecord["id"];
      readonly optionId: CreationChoiceOptionId;
    }
  | {
      readonly tag: "duplicateClassFeatureLanguageChoice";
      readonly featureUnitId: UnitRecord["id"];
      readonly language: Language;
    }
  | {
      readonly tag: "unprojectableAbilityCheckBonus";
      readonly featureUnitId: UnitRecord["id"];
      readonly optionId: string;
    }
  | {
      readonly tag: "unsupportedEquipmentUnitId";
      readonly equipmentUnitId: UnitRecord["id"];
    }
  | {
      readonly tag: "unsupportedEquipmentCost";
      readonly equipmentUnitId: UnitRecord["id"];
      readonly costGp: number;
    }
  | {
      readonly tag: "unsupportedStartingCurrency";
      readonly sourceUnitId: UnitRecord["id"];
      readonly coinsGp: number;
    }
  | {
      readonly tag: "currencySumOutsideCopperPieceAmountRange";
      readonly source: "startingEquipmentGrants" | "selectedEquipmentPurchases";
      readonly components: readonly CopperPieceAmount[];
    }
  | {
      readonly tag: "startingCurrencyInsufficientForEquipmentPurchases";
      readonly availableCp: CopperPieceAmount;
      readonly purchaseCostCp: CopperPieceAmount;
    }
  | {
      readonly tag: "unreadableUnit";
      readonly role: CreationFinalizationReadableUnitRole;
      readonly unitId: UnitRecord["id"];
      readonly issues: readonly [
        {
          readonly code: SurfaceReadIssueCode;
        },
        ...{
          readonly code: SurfaceReadIssueCode;
        }[],
      ];
    }
  | {
      readonly tag: "unknownUnit";
      readonly role: CreationFinalizationLookupUnitRole;
      readonly unitId: UnitRecord["id"];
    }
  | {
      readonly tag: "abilityScoreCapExceeded";
      readonly source: "background";
      readonly ability: Ability;
      readonly excess: PositiveIntegerType;
    }
  | {
      readonly tag: "abilityScoreCapExceeded";
      readonly source: "classFeature";
      readonly ability: Ability;
      readonly maximum: AbilityScoreValue;
      readonly excess: PositiveIntegerType;
    }
  | {
      readonly tag: "unsupportedToolProficiency";
      readonly source: "background" | "surfaceGrant";
      readonly toolId: string;
    }
  | {
      readonly tag: "invalidChoiceOption";
      readonly optionId: string;
      readonly reason: CreationChoiceOptionDecodeCause;
    };
export type CreationFinalizationUnsupportedCause =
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
export type CreationChoiceOptionDecodeCause =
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
      readonly reason: "nonPositive" | "unsafeInteger" | "maximumOutOfRange";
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
export type CharacterBuildProjectionIssue = {
  readonly tag: "characterBuildProjection";
  readonly cause: CharacterBuildProjectionCause;
};
export type CreationFinalizationIssue =
  | {
      readonly tag: "illegalFinalization";
      readonly cause: CreationFinalizationIllegalCause;
    }
  | {
      readonly tag: "unsupportedFinalization";
      readonly cause: CreationFinalizationUnsupportedCause;
    }
  | CharacterBuildProjectionIssue;
export type CreationBatchFillIssue = CreationFillIssue | CreationBatchIssue;
export type NonEmptyReadonlyArray<T> = readonly [T, ...T[]];
export declare function nonEmptyReadonlyArray<T>(
  values: readonly T[],
): NonEmptyReadonlyArray<T> | undefined;
export type CreationBatchFillInput = {
  readonly draft: CharacterDraft;
  readonly fills: readonly CreationFill[];
  readonly expectedRevision: DraftRevision;
};
export type CreationBatchFillResult =
  | {
      readonly tag: "accepted";
      readonly draft: CharacterDraft;
      readonly holes: readonly CreationHole[];
      readonly finalization: CreationFinalizationResult;
    }
  | {
      readonly tag: "rejected";
      readonly draft: CharacterDraft;
      readonly holes: readonly CreationHole[];
      readonly issues: NonEmptyReadonlyArray<CreationBatchFillIssue>;
      readonly finalization: CreationFinalizationResult;
    };
export type FinalizedCharacterSelections = {
  readonly progression: CharacterProgression;
  readonly background: UnitRecord["id"];
  readonly abilityScoreGeneration: AbilityScoreGenerationSelection;
  readonly backgroundAbilityScoreIncrease: BackgroundAbilityScoreIncreaseSelection;
  readonly species: UnitRecord["id"];
  readonly speciesSize?: CharacterSpeciesSizeSelection;
  readonly draconicAncestry?: CharacterDraconicAncestrySelection;
  readonly languages: CharacterStartingLanguages;
  readonly alignment: CharacterAlignment;
  readonly choices: readonly CharacterChoiceSelection[];
  readonly equipment: CharacterEquipmentSelection;
};
export type CharacterCreationAbilityScoreAssignment =
  ParsedAbilityScoreAssignment;
export type AbilityScoreAssignment = CharacterCreationAbilityScoreAssignment;
export type CharacterBuildAbilityScores =
  CharacterCreationAbilityScoreAssignment;
export type CharacterBuildHitPoints = {
  readonly maximum: HP;
  readonly hitDice: readonly CharacterBuildHitDiePool[];
};
/**
 * Recoverable player-character Hit Dice grouped by class.
 *
 * This is a character-build resource used for short-rest healing and
 * long-rest recovery. It is intentionally separate from monster stat-block
 * Hit Point Dice, which are authored HP formula data rather than a PC class
 * recovery pool.
 */
export type CharacterBuildHitDiePool = {
  readonly classUnitId: UnitRecord["id"];
  readonly dieSize: HitDieSize;
  readonly total: HitDieTotal;
};
export type CharacterBuildProficiencies = {
  readonly savingThrows: readonly Ability[];
  readonly skills: readonly Skill[];
  readonly expertise: readonly Skill[];
  readonly weapon: readonly WeaponProficiencyCategory[];
  readonly weaponPropertyFilters: readonly Extract<
    WeaponProficiency,
    {
      readonly kind: "weapon_category_with_properties";
    }
  >[];
  readonly tools: readonly ToolProficiencyId[];
};
export type CharacterBuildProficiencyChoiceSubject =
  | {
      readonly kind: "skill";
      readonly skill: Skill;
    }
  | {
      readonly kind: "skill_expertise";
      readonly skill: Skill;
    }
  | {
      readonly kind: "weapon_category";
      readonly category: WeaponProficiencyCategory;
    }
  | {
      readonly kind: "armor_category";
      readonly category: ArmorTrainingCategory;
    }
  | {
      readonly kind: "tool";
      readonly toolId: ToolProficiencyId;
    };
type CharacterBuildSelectedFeatureSource = {
  readonly selectedFromUnitId: UnitRecord["id"];
};
export type CharacterBuildFeature =
  | (CharacterBuildSelectedFeatureSource & {
      readonly kind: "selectedPreparedSpellAccess";
      readonly spellIds: readonly [UnitRecord["id"], UnitRecord["id"]];
    })
  | (CharacterBuildSelectedFeatureSource & {
      readonly kind: "selectedClassChoice";
      readonly selectedFromGrantLevel?: CharacterClassLevel;
      readonly unitId: UnitRecord["id"];
      readonly selectedOption?: UnitRefSelectedOption;
    })
  | (CharacterBuildSelectedFeatureSource & {
      readonly kind: "selectedEldritchInvocation";
      readonly selection: CharacterBuildEldritchInvocationSelection;
    })
  | (CharacterBuildSelectedFeatureSource & {
      readonly kind: "selectedSorcererMetamagicOption";
      readonly optionId: SorcererMetamagicOptionId;
    })
  | CharacterBuildAbilityCheckBonusFeature;
export type CharacterBuildEldritchInvocationSelection =
  | {
      readonly kind: "nonRepeatable";
      readonly invocationId: EldritchInvocationId;
    }
  | {
      readonly kind: "repeatable";
      readonly invocationId: EldritchInvocationId;
      readonly repeatableChoice: CharacterBuildEldritchInvocationRepeatableChoice;
    };
export type CharacterBuildEldritchInvocationRepeatableChoice =
  | {
      readonly kind: "knownWarlockCantrip";
      readonly cantripId: UnitRecord["id"];
    }
  | {
      readonly kind: "originFeat";
      readonly featUnitId: UnitRecord["id"];
    };
type CharacterBuildAbilityCheckBonusFeature =
  CharacterBuildSelectedFeatureSource & {
    readonly kind: "abilityCheckBonus";
    readonly ability: Ability;
    readonly skills: readonly Skill[];
    readonly bonus: {
      readonly kind: "abilityModifier";
      readonly ability: Ability;
      readonly minimum: number;
    };
  };
export type CharacterBuildResource = {
  readonly unitId: UnitRecord["id"];
  readonly resource: ActivationResource | PointPoolResource;
};
export type CharacterBuildSpellcasting = {
  readonly sources: NonEmptyReadonlyArray<CharacterBuildSpellcastingSource>;
  readonly slotPools: CharacterBuildSpellSlotPools;
};
export type MagicInitiateSpellcastingAbility =
  MagicInitiateSpellAccessSourceFacts["spellcastingAbilityOptions"][number];
export type CharacterBuildMagicInitiateSpellAccess = {
  readonly featUnitId: UnitRecord["id"];
  readonly spellcastingAbility: MagicInitiateSpellcastingAbility;
  readonly cantrips: readonly [UnitRecord["id"], UnitRecord["id"]];
  readonly levelOneSpell: UnitRecord["id"];
};
export type CharacterBuildSpellcastingSource = {
  readonly sourceUnitId: UnitRecord["id"];
  readonly spellcastingAbility: Ability;
  readonly cantrips: readonly UnitRecord["id"][];
  readonly spellbook: readonly UnitRecord["id"][];
  readonly preparedSpells: readonly UnitRecord["id"][];
  readonly spellcastingFocuses: readonly CharacterBuildSpellcastingFocus[];
  readonly bookOfShadows?: CharacterBuildBookOfShadowsSpellAccess;
};
export type CharacterBuildBookOfShadowsSpellAccess = {
  readonly tag: "bookOfShadows";
  readonly cantrips: readonly [
    UnitRecord["id"],
    UnitRecord["id"],
    UnitRecord["id"],
  ];
  readonly ritualSpells: readonly [UnitRecord["id"], UnitRecord["id"]];
  readonly spellcastingFocus: "book_of_shadows";
};
export type CharacterBuildSpellSlotPools = {
  readonly spellcasting?: CharacterBuildSpellcastingSlotPool;
  readonly pactMagic?: CharacterBuildPactMagicSlotPool;
};
export type CharacterBuildSpellcastingSlotPool = {
  readonly kind: "spellcasting";
  readonly slots: readonly CharacterBuildSpellSlotCapacity[];
};
export type CharacterBuildPactMagicSlotPool = {
  readonly kind: "pactMagic";
  readonly slotLevel: CharacterBuildSpellLevel;
  readonly count: CharacterBuildSpellSlotCount;
};
export type CharacterBuildSpellcastingFocus =
  | WizardSpellcastingCreation["spellcastingFocuses"][number]
  | CharacterBuildBookOfShadowsSpellAccess["spellcastingFocus"]
  | Extract<
      ClassSpellcastingCreation,
      {
        readonly kind:
          | "list_prepared_spellcasting_creation"
          | "list_prepared_spellcasting_progression_creation";
      }
    >["spellcastingFocus"]
  | Extract<
      ClassSpellcastingCreation,
      {
        readonly kind: "pact_magic_spellcasting_creation";
      }
    >["spellcastingFocus"];
export type CharacterBuildSpellLevel =
  WizardSpellcastingCreation["spellbookAccess"]["spells"][number]["spellLevel"];
export type CharacterBuildSpellSlotCount =
  WizardSpellcastingCreation["spellSlotProjection"]["slots"][number]["count"];
export type CharacterBuildSpellSlotCapacity = {
  readonly spellLevel: CharacterBuildSpellLevel;
  readonly count: CharacterBuildSpellSlotCount;
};
export type CharacterBuildLoadout = {
  readonly heldItem?: HeldOwnedItem;
  readonly armor?: CharacterEquipmentItemId<"armor">;
  readonly shield?: CharacterEquipmentItemId<"shield">;
  readonly weapon?: CharacterBuildHeldWeapon;
  readonly offHandWeapon?: {
    readonly itemId: CharacterEquipmentItemId<"off">;
  };
};
export declare const CHARACTER_SPELLCASTING_FOCUS_KINDS: readonly ["arcane"];
export type CharacterSpellcastingFocusKind =
  (typeof CHARACTER_SPELLCASTING_FOCUS_KINDS)[number];
export type CharacterBuildHeldWeapon = {
  readonly itemId: CharacterEquipmentItemId<"main">;
  readonly grip: WeaponGrip;
};
export type CharacterBuildCatalogEquipmentItem = {
  readonly kind: "catalogItem";
  readonly itemId: CharacterEquipmentItemId;
  readonly quantity: PositiveIntegerType;
};
export declare function characterBuildCatalogEquipmentItem(input: {
  readonly itemId: CharacterEquipmentItemId;
  readonly quantity?: PositiveIntegerType;
}): CharacterBuildCatalogEquipmentItem;
export type CharacterBuildAuthoredStartingEquipmentItem = {
  readonly kind: "authoredStartingItem";
  readonly itemName: string;
  readonly quantity: PositiveIntegerType;
};
export type CharacterBuildAuthoredCatalogEquipmentItem = {
  readonly kind: "authoredCatalogItem";
  readonly itemId: CharacterEquipmentItemId;
  readonly authoredItemId: string;
  readonly spellcastingFocusKind: CharacterSpellcastingFocusKind;
  readonly quantity: PositiveIntegerType;
};
export type CharacterBuildSelectedToolEquipmentItem = {
  readonly kind: "selectedToolItem";
  readonly toolProficiencyId: ToolProficiencyId;
  readonly quantity: PositiveIntegerType;
};
export type CharacterBuildOwnedItemInstance =
  typeof OwnedItemInstanceSchema.Type;
export type CharacterBuildOwnedEquipmentItem =
  | CharacterBuildOwnedItemInstance
  | CharacterBuildCatalogEquipmentItem
  | CharacterBuildAuthoredCatalogEquipmentItem
  | CharacterBuildAuthoredStartingEquipmentItem
  | CharacterBuildSelectedToolEquipmentItem;
export type CharacterBuildEquipment = {
  /** Coin value left when creation applied the selected starting-equipment purchases; this is not a live adventuring purse. */
  readonly startingEquipmentCurrencyRemainderCp: CopperPieceAmount;
  readonly owned: readonly CharacterBuildOwnedEquipmentItem[];
  readonly loadout: CharacterBuildLoadout;
};
export type CharacterBuildClassFeatureLanguage =
  | {
      readonly kind: "classFeatureLanguageGrant";
      readonly sourceUnitId: UnitRecord["id"];
      readonly language: Language;
    }
  | {
      readonly kind: "classFeatureLanguageChoice";
      readonly sourceUnitId: UnitRecord["id"];
      readonly language: Language;
    };
export type CharacterBuild = CharacterBuildProjection & {
  readonly development: CharacterDevelopment;
};
export type CharacterBuildProjection = {
  readonly progression: CharacterBuildProgression;
  readonly background: UnitRecord["id"];
  readonly species: UnitRecord["id"];
  readonly speciesSize?: CharacterSpeciesSizeSelection;
  readonly speciesChoiceFacts?: CharacterBuildSpeciesChoiceFacts;
  readonly originLanguages: CharacterStartingLanguages;
  readonly classFeatureLanguages: readonly CharacterBuildClassFeatureLanguage[];
  readonly alignment: CharacterAlignment;
  readonly abilityScores: CharacterBuildAbilityScores;
  readonly proficiencyChoices: readonly CharacterBuildProficiencyChoiceSubject[];
  readonly features: readonly CharacterBuildFeature[];
  readonly spellcasting?: CharacterBuildSpellcasting;
  readonly magicInitiateSpellAccesses: readonly CharacterBuildMagicInitiateSpellAccess[];
  readonly equipment: CharacterBuildEquipment;
};
export type CreationFinalizationResult =
  | {
      readonly tag: "ready";
      readonly build: CharacterBuild;
    }
  | {
      readonly tag: "incomplete";
      readonly holes: NonEmptyReadonlyArray<CreationHole>;
    }
  | {
      readonly tag: "invalid";
      readonly issues: NonEmptyReadonlyArray<CreationFinalizationIssue>;
    };
