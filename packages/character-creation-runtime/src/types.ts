import type { OwnedItemInstanceSchema } from "./character-build-value-schemas.ts";
import {
  AttackRollDefenseSelectionSchema,
  CharacterClassLevelSchema,
} from "@dnd/shared/game-facts";
import { UnitId as UnitIdSchema } from "@dnd/shared/game-facts";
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
  SORCERER_METAMAGIC_OPTION_IDS,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "@dnd/surface/surface/schema";
import {
  Index,
  NonNegativeInteger,
  PositiveInteger,
  copperPieceAmount,
  isCopperPieceAmount,
  type AbilityScore as AbilityScoreValue,
  type CopperPieceAmount,
  type HeldOwnedItem,
  type HP,
  type Index as IndexType,
  type NonNegativeInteger as NonNegativeIntegerType,
  type OwnedItemInstanceId,
  type PositiveInteger as PositiveIntegerType,
  type WeaponGrip,
} from "@dnd/shared/types";

// KERNEL-COVERAGE: runtime-owner CREATION.EQUIPMENT.STARTING_CURRENCY_FINALIZATION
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
  SpeciesAncestryBenefitId,
  SpeciesLineageChoiceMechanics,
  PointPoolResource,
  Skill,
  Size,
  UnitRecord,
  WeaponProficiency,
  WeaponProficiencyCategory,
  WizardSpellcastingCreation,
} from "@dnd/surface/surface/types";
import { RolledHigherLevelClassHitPointRuleSchema } from "./character-progression-types.ts";
import type { MulticlassPrerequisiteShortfall } from "./multiclass-prerequisites.ts";
import type { EldritchInvocationPrerequisite } from "./eldritch-invocations.ts";
import type {
  CharacterBuildProgression,
  CharacterProgression,
  ClassUnitId,
  ConstitutionModifierAtGainAboveCurrent,
  ConstitutionModifierAtGainBelowEarlier,
  RolledHitDieResultAboveHitDie,
} from "./character-progression-types.ts";

import type {
  CharacterDevelopment,
  RetainedCharacterEquipment,
} from "./character-development-types.ts";

export { SUPPORTED_ABILITY_SCORE_METHODS, abilityScoreAssignment };
export type { SupportedAbilityScoreMethod };
export type { UnitCatalog } from "@dnd/surface/surface/unit-catalog";

export type CreationSessionId = string & Brand.Brand<"CreationSessionId">;
const CreationSessionId = Brand.nominal<CreationSessionId>();
export const creationSessionId: (value: string) => CreationSessionId =
  CreationSessionId;

export type CharacterDraftId = string & Brand.Brand<"CharacterDraftId">;
const CharacterDraftId = Brand.nominal<CharacterDraftId>();
export const characterDraftId: (value: string) => CharacterDraftId =
  CharacterDraftId;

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

export const INITIAL_PROGRESSION_DRAFT_PATH = "draft.progression.initial";
export const CHARACTER_DRAFT_PATHS = [
  INITIAL_PROGRESSION_DRAFT_PATH,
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
] as const;
export type CharacterDraftPath = (typeof CHARACTER_DRAFT_PATHS)[number];
export const ABILITY_SCORE_GENERATION_DRAFT_PATH =
  "draft.abilityScoreGeneration" as const satisfies CharacterDraftPath;
export const CHARACTER_DRAFT_CHOICE_PATHS = [
  "draft.background",
  "draft.species",
  "draft.speciesSize",
  "draft.draconicAncestry",
  "draft.languages",
  "draft.alignment",
] as const satisfies ReadonlyArray<
  Exclude<
    CharacterDraftPath,
    | typeof ABILITY_SCORE_GENERATION_DRAFT_PATH
    | typeof INITIAL_PROGRESSION_DRAFT_PATH
  >
>;
export type CharacterDraftChoicePath =
  (typeof CHARACTER_DRAFT_CHOICE_PATHS)[number];

export const UNIT_CHOICE_KEYS = [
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
  "giant_ancestry",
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
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
  "weapon_mastery_options",
  "class_cantrip_choices",
  "class_prepared_spell_choices",
  "wizard_cantrip_choices",
  "wizard_spellbook_choices",
  "wizard_prepared_spell_choices",
] as const;
export type UnitChoiceKey = (typeof UNIT_CHOICE_KEYS)[number];

export type EldritchInvocationId = string & Brand.Brand<"EldritchInvocationId">;
const EldritchInvocationId = Brand.nominal<EldritchInvocationId>();
export const eldritchInvocationId: (value: string) => EldritchInvocationId =
  EldritchInvocationId;

export type SorcererMetamagicOptionId = string &
  Brand.Brand<"SorcererMetamagicOptionId">;
const SorcererMetamagicOptionId = Brand.nominal<SorcererMetamagicOptionId>();

export type SorcererMetamagicOptionIdIssue = {
  readonly tag: "unsupportedSorcererMetamagicOptionId";
  readonly value: string;
};

export function sorcererMetamagicOptionId(
  value: string,
): Result.Result<SorcererMetamagicOptionId, SorcererMetamagicOptionIdIssue> {
  return SORCERER_METAMAGIC_OPTION_IDS.some((optionId) => optionId === value)
    ? Result.succeed(SorcererMetamagicOptionId(value))
    : Result.fail({ tag: "unsupportedSorcererMetamagicOptionId", value });
}

export const LOADOUT_SLOTS = ["armor", "shield", "weapon"] as const;
export type LoadoutSlot = (typeof LOADOUT_SLOTS)[number];

export type UnitChoiceKeyIssue = {
  readonly tag: "unsupportedUnitChoiceKey";
  readonly value: string;
};

export function unitChoiceKey(
  value: string,
): Result.Result<UnitChoiceKey, UnitChoiceKeyIssue> {
  const key = UNIT_CHOICE_KEYS.find((candidate) => candidate === value);
  return key === undefined
    ? Result.fail({ tag: "unsupportedUnitChoiceKey", value })
    : Result.succeed(key);
}

export type CreationChoiceOptionId = string &
  Brand.Brand<"CreationChoiceOptionId">;
const CreationChoiceOptionId = Brand.nominal<CreationChoiceOptionId>();
export const creationChoiceOptionId: (value: string) => CreationChoiceOptionId =
  CreationChoiceOptionId;
export const CreationChoiceOptionIdSchema = Schema.String.pipe(
  Schema.brand("CreationChoiceOptionId"),
);

export type ChoiceCount = number & Brand.Brand<"ChoiceCount">;
const ChoiceCount = Brand.nominal<ChoiceCount>();
export type ChoiceMinimumCount = NonNegativeIntegerType &
  Brand.Brand<"ChoiceMinimumCount">;
const ChoiceMinimumCount = Brand.all(
  NonNegativeInteger,
  Brand.nominal<ChoiceMinimumCount>(),
);

export type DraftRevision = NonNegativeIntegerType &
  Brand.Brand<"DraftRevision">;
const DraftRevision = Brand.all(
  NonNegativeInteger,
  Brand.nominal<DraftRevision>(),
);
export const draftRevision: (value: number) => DraftRevision = DraftRevision;

export type FillIndex = IndexType & Brand.Brand<"FillIndex">;
const FillIndex = Brand.all(Index, Brand.nominal<FillIndex>());
export const creationFillIndex: (value: number) => FillIndex = FillIndex;

export type HitDieSize = PositiveIntegerType & Brand.Brand<"HitDieSize">;
const HitDieSize = Brand.all(PositiveInteger, Brand.nominal<HitDieSize>());
export const hitDieSize: (value: number) => HitDieSize = HitDieSize;

export type HitDieTotal = PositiveIntegerType & Brand.Brand<"HitDieTotal">;
const HitDieTotal = Brand.all(PositiveInteger, Brand.nominal<HitDieTotal>());
export const hitDieTotal: (value: number) => HitDieTotal = HitDieTotal;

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

export function exactChoiceCardinality(
  count: number,
): ChoiceCardinality | undefined {
  if (!Number.isInteger(count) || count < 1) {
    return undefined;
  }

  return { tag: "exactly", count: ChoiceCount(count) };
}

export function boundedChoiceCardinality(input: {
  readonly min: number;
  readonly max: number;
}): ChoiceCardinality | undefined {
  if (
    !Number.isInteger(input.min) ||
    !Number.isInteger(input.max) ||
    input.min < 0 ||
    input.max < 1 ||
    input.max < input.min
  ) {
    return undefined;
  }

  if (input.min === input.max) {
    return exactChoiceCardinality(input.max);
  }

  return {
    tag: "between",
    min: ChoiceMinimumCount(input.min),
    max: ChoiceCount(input.max),
  };
}

export function choiceCardinalityBounds(cardinality: ChoiceCardinality): {
  readonly min: ChoiceMinimumCount | ChoiceCount;
  readonly max: ChoiceCount;
} {
  return cardinality.tag === "exactly"
    ? { min: cardinality.count, max: cardinality.count }
    : { min: cardinality.min, max: cardinality.max };
}

export function choiceCardinalityMax(cardinality: ChoiceCardinality): number {
  return choiceCardinalityBounds(cardinality).max;
}

export type CreationHoleSource =
  | { readonly tag: "draft"; readonly path: CharacterDraftPath }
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
  { readonly tag: "unitChoice" }
>;
export type LoadoutSource = Extract<
  CreationHoleSource,
  { readonly tag: "loadout" }
>;
export type DraftCreationHoleSource = Extract<
  CreationHoleSource,
  { readonly tag: "draft" }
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
const UnitChoiceSourceUnitId = Brand.nominal<UnitChoiceSourceUnitId>();
export const unitChoiceSourceUnitIdFromUnitId = (
  value: UnitRecord["id"],
): UnitChoiceSourceUnitId => UnitChoiceSourceUnitId(value);

export type UnitChoiceSourceUnitIdIssue = {
  readonly tag: "unitChoiceSourceUnitIdEmpty";
  readonly value: string;
};

export function unitChoiceSourceUnitId(
  value: string,
): Result.Result<UnitChoiceSourceUnitId, UnitChoiceSourceUnitIdIssue> {
  const unitId = Schema.decodeUnknownResult(UnitIdSchema)(value);
  return Result.isSuccess(unitId)
    ? Result.succeed(UnitChoiceSourceUnitId(unitId.success))
    : Result.fail({ tag: "unitChoiceSourceUnitIdEmpty", value });
}

export type LoadoutEquipmentUnitId = UnitRecord["id"] &
  Brand.Brand<"LoadoutEquipmentUnitId">;
const LoadoutEquipmentUnitId = Brand.nominal<LoadoutEquipmentUnitId>();
export const loadoutEquipmentUnitIdFromUnitId = (
  value: UnitRecord["id"],
): LoadoutEquipmentUnitId => LoadoutEquipmentUnitId(value);

export type LoadoutEquipmentUnitIdIssue = {
  readonly tag: "loadoutEquipmentUnitIdEmpty";
  readonly value: string;
};

export function loadoutEquipmentUnitId(
  value: string,
): Result.Result<LoadoutEquipmentUnitId, LoadoutEquipmentUnitIdIssue> {
  const unitId = Schema.decodeUnknownResult(UnitIdSchema)(value);
  return Result.isSuccess(unitId)
    ? Result.succeed(LoadoutEquipmentUnitId(unitId.success))
    : Result.fail({ tag: "loadoutEquipmentUnitIdEmpty", value });
}

export type UnitChoiceSourceKeyText =
  | `u:${number}:${UnitChoiceSourceUnitId}:c:${UnitChoiceKey}`
  | `u:${number}:${UnitChoiceSourceUnitId}:c:${UnitChoiceKey}:g:${CharacterClassLevel}`;
export type UnitChoiceSourceKey = UnitChoiceSourceKeyText &
  Brand.Brand<"UnitChoiceSourceKey">;
const UnitChoiceSourceKey = Brand.nominal<UnitChoiceSourceKey>();

export type UnitChoiceSourceKeyIssue =
  | {
      readonly tag: "unitChoiceSourceKeyPrefixMismatch";
      readonly value: string;
    }
  | { readonly tag: "unitChoiceSourceKeyMissingLength"; readonly value: string }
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

export function unitChoiceSourceKey(
  source: UnitChoiceSource,
): UnitChoiceSourceKey {
  // Template evidence is local to the source/key isomorphism.
  return UnitChoiceSourceKey(
    `u:${source.unitId.length}:${source.unitId}:c:${source.choiceKey}${source.grantLevel === undefined ? "" : `:g:${source.grantLevel}`}` as UnitChoiceSourceKeyText,
  );
}

export function parseUnitChoiceSourceKey(
  value: string,
): Result.Result<UnitChoiceSource, UnitChoiceSourceKeyIssue> {
  const prefix = "u:";
  if (!value.startsWith(prefix)) {
    return Result.fail({ tag: "unitChoiceSourceKeyPrefixMismatch", value });
  }

  const lengthStart = prefix.length;
  const lengthEnd = value.indexOf(":", lengthStart);
  if (lengthEnd < 0) {
    return Result.fail({ tag: "unitChoiceSourceKeyMissingLength", value });
  }

  const lengthText = value.slice(lengthStart, lengthEnd);
  const unitIdLength = Number(lengthText);
  if (
    !Number.isInteger(unitIdLength) ||
    unitIdLength < 1 ||
    String(unitIdLength) !== lengthText
  ) {
    return Result.fail({
      tag: "unitChoiceSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }

  const unitIdStart = lengthEnd + 1;
  const unitIdEnd = unitIdStart + unitIdLength;
  const unitId = value.slice(unitIdStart, unitIdEnd);
  if (unitId.length !== unitIdLength) {
    return Result.fail({
      tag: "unitChoiceSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }
  const sourceUnitId = unitChoiceSourceUnitId(unitId);
  if (Result.isFailure(sourceUnitId)) {
    return Result.fail({
      tag: "unitChoiceSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }

  const choicePrefix = ":c:";
  if (!value.startsWith(choicePrefix, unitIdEnd)) {
    return Result.fail({
      tag: "unitChoiceSourceKeyMissingChoicePrefix",
      value,
    });
  }

  return parseUnitChoiceOccurrence(
    value,
    value.slice(unitIdEnd + choicePrefix.length),
    sourceUnitId.success,
  );
}

function parseUnitChoiceOccurrence(
  value: string,
  choiceText: string,
  sourceUnitId: UnitChoiceSource["unitId"],
): Result.Result<UnitChoiceSource, UnitChoiceSourceKeyIssue> {
  const occurrenceParts = choiceText.split(":g:");
  const choiceKey = occurrenceParts[0];
  const grantLevelText = occurrenceParts[1];
  const grantLevelValue =
    grantLevelText === undefined ? undefined : Number(grantLevelText);
  if (
    occurrenceParts.length > 2 ||
    (grantLevelValue !== undefined &&
      (!CHARACTER_CLASS_LEVELS.some((level) => level === grantLevelValue) ||
        String(grantLevelValue) !== grantLevelText))
  ) {
    return Result.fail({
      tag: "unitChoiceSourceKeyUnsupportedChoiceKey",
      value,
      choiceKey: choiceText,
    });
  }
  if (!UNIT_CHOICE_KEYS.some((unitChoiceKey) => unitChoiceKey === choiceKey)) {
    return Result.fail({
      tag: "unitChoiceSourceKeyUnsupportedChoiceKey",
      value,
      choiceKey,
    });
  }

  return Result.succeed({
    tag: "unitChoice",
    unitId: sourceUnitId,
    // UNIT_CHOICE_KEYS membership check above establishes the literal union.
    choiceKey: choiceKey as UnitChoiceKey,
    ...(grantLevelValue === undefined
      ? {}
      : { grantLevel: characterClassLevel(grantLevelValue) }),
  });
}

export type LoadoutSourceKeyText =
  `e:${number}:${LoadoutEquipmentUnitId}:s:${LoadoutSlot}`;
export type LoadoutSourceKey = LoadoutSourceKeyText &
  Brand.Brand<"LoadoutSourceKey">;
const LoadoutSourceKey = Brand.nominal<LoadoutSourceKey>();

export type LoadoutSourceKeyIssue =
  | {
      readonly tag: "loadoutSourceKeyPrefixMismatch";
      readonly value: string;
    }
  | { readonly tag: "loadoutSourceKeyMissingLength"; readonly value: string }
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

export function loadoutSourceKey(source: LoadoutSource): LoadoutSourceKey {
  // Template evidence is local to the source/key isomorphism.
  return LoadoutSourceKey(
    `e:${source.equipmentUnitId.length}:${source.equipmentUnitId}:s:${source.slot}` as LoadoutSourceKeyText,
  );
}

export function parseLoadoutSourceKey(
  value: string,
): Result.Result<LoadoutSource, LoadoutSourceKeyIssue> {
  const prefix = "e:";
  if (!value.startsWith(prefix)) {
    return Result.fail({ tag: "loadoutSourceKeyPrefixMismatch", value });
  }

  const lengthStart = prefix.length;
  const lengthEnd = value.indexOf(":", lengthStart);
  if (lengthEnd < 0) {
    return Result.fail({ tag: "loadoutSourceKeyMissingLength", value });
  }

  const lengthText = value.slice(lengthStart, lengthEnd);
  const equipmentUnitIdLength = Number(lengthText);
  if (
    !Number.isInteger(equipmentUnitIdLength) ||
    equipmentUnitIdLength < 1 ||
    String(equipmentUnitIdLength) !== lengthText
  ) {
    return Result.fail({
      tag: "loadoutSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }

  const equipmentUnitIdStart = lengthEnd + 1;
  const equipmentUnitIdEnd = equipmentUnitIdStart + equipmentUnitIdLength;
  const equipmentUnitIdText = value.slice(
    equipmentUnitIdStart,
    equipmentUnitIdEnd,
  );
  if (equipmentUnitIdText.length !== equipmentUnitIdLength) {
    return Result.fail({
      tag: "loadoutSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }
  const equipmentUnitId = loadoutEquipmentUnitId(equipmentUnitIdText);
  if (Result.isFailure(equipmentUnitId)) {
    return Result.fail({
      tag: "loadoutSourceKeyInvalidLength",
      value,
      lengthText,
    });
  }

  const slotPrefix = ":s:";
  if (!value.startsWith(slotPrefix, equipmentUnitIdEnd)) {
    return Result.fail({ tag: "loadoutSourceKeyMissingSlotPrefix", value });
  }

  const slot = value.slice(equipmentUnitIdEnd + slotPrefix.length);
  if (!LOADOUT_SLOTS.some((candidate) => candidate === slot)) {
    return Result.fail({
      tag: "loadoutSourceKeyUnsupportedSlot",
      value,
      slot,
    });
  }

  return Result.succeed({
    tag: "loadout",
    equipmentUnitId: equipmentUnitId.success,
    // LOADOUT_SLOTS membership check above establishes the literal union.
    slot: slot as LoadoutSlot,
  });
}

export type CreationHoleIdText =
  | `cc:draft:${CharacterDraftPath}`
  | `cc:unit-source:${UnitChoiceSourceKeyText}`
  | `cc:loadout-source:${LoadoutSourceKeyText}`;

export type CreationHoleId = CreationHoleIdText & Brand.Brand<"CreationHoleId">;
const CreationHoleId = Brand.nominal<CreationHoleId>();
export const creationHoleId: (value: CreationHoleIdText) => CreationHoleId =
  CreationHoleId;

export function unitChoiceSourceHoleIdText(
  source: UnitChoiceSource,
): CreationHoleIdText {
  // CreationHoleIdText composes the branded source/key isomorphism with a fixed prefix.
  return `cc:unit-source:${unitChoiceSourceKey(source)}` as CreationHoleIdText;
}

export function loadoutSourceHoleIdText(
  source: LoadoutSource,
): CreationHoleIdText {
  // CreationHoleIdText composes the branded source/key isomorphism with a fixed prefix.
  return `cc:loadout-source:${loadoutSourceKey(source)}` as CreationHoleIdText;
}

export function parseCreationHoleId(value: string): CreationHoleId | null {
  const text = parseCreationHoleIdText(value);
  return text == null ? null : creationHoleId(text);
}

function parseCreationHoleIdText(value: string): CreationHoleIdText | null {
  const draftPrefix = "cc:draft:";
  if (value.startsWith(draftPrefix)) {
    const path = value.slice(draftPrefix.length);
    return CHARACTER_DRAFT_PATHS.some((draftPath) => draftPath === path)
      ? `cc:draft:${path as CharacterDraftPath}`
      : null;
  }

  const unitPrefix = "cc:unit-source:";
  if (value.startsWith(unitPrefix)) {
    const source = parseUnitChoiceSourceKey(value.slice(unitPrefix.length));
    return Result.isSuccess(source)
      ? unitChoiceSourceHoleIdText(source.success)
      : null;
  }

  const loadoutPrefix = "cc:loadout-source:";
  if (!value.startsWith(loadoutPrefix)) return null;
  const source = parseLoadoutSourceKey(value.slice(loadoutPrefix.length));
  return Result.isSuccess(source)
    ? loadoutSourceHoleIdText(source.success)
    : null;
}

export const CHARACTER_EQUIPMENT_ITEM_SLOTS = [
  "armor",
  "shield",
  "main",
  "off",
] as const;
export type CharacterEquipmentItemSlot =
  (typeof CHARACTER_EQUIPMENT_ITEM_SLOTS)[number];

export type CharacterEquipmentItemUnitId = UnitRecord["id"] &
  Brand.Brand<"CharacterEquipmentItemUnitId">;
const CharacterEquipmentItemUnitId =
  Brand.nominal<CharacterEquipmentItemUnitId>();

export type CharacterEquipmentItemUnitIdIssue = {
  readonly tag:
    | "characterEquipmentItemUnitIdEmpty"
    /** "+" starts an item id's magic variant, so a Unit id can't hold one. */
    | "characterEquipmentItemUnitIdHasVariantSeparator";
  readonly value: string;
};

export function characterEquipmentItemUnitId(
  value: string,
): Result.Result<
  CharacterEquipmentItemUnitId,
  CharacterEquipmentItemUnitIdIssue
> {
  const unitId = Schema.decodeUnknownResult(UnitIdSchema)(value);
  if (Result.isFailure(unitId))
    return Result.fail({ tag: "characterEquipmentItemUnitIdEmpty", value });
  return value.includes("+")
    ? Result.fail({
        tag: "characterEquipmentItemUnitIdHasVariantSeparator",
        value,
      })
    : Result.succeed(CharacterEquipmentItemUnitId(unitId.success));
}

export function characterEquipmentItemUnitIdFromLoadoutEquipmentUnitId(
  value: LoadoutEquipmentUnitId,
): CharacterEquipmentItemUnitId {
  return CharacterEquipmentItemUnitId(value);
}

export const ARTISAN_TOOL_PROFICIENCY_IDS = [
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
] as const;
export const GAMING_SET_TOOL_PROFICIENCY_IDS = [
  "tool_dice_set",
  "tool_dragonchess_set",
  "tool_playing_card_set",
  "tool_three_dragon_ante_set",
] as const;
export const MUSICAL_INSTRUMENT_TOOL_PROFICIENCY_IDS = [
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
] as const;
export const OTHER_TOOL_PROFICIENCY_IDS = [
  "disguise_kit",
  "forgery_kit",
  "herbalism_kit",
  "navigators_tools",
  "poisoners_kit",
  "thieves_tools",
] as const;
export const CHARACTER_BUILD_TOOL_PROFICIENCY_IDS = [
  ...ARTISAN_TOOL_PROFICIENCY_IDS,
  ...GAMING_SET_TOOL_PROFICIENCY_IDS,
  ...MUSICAL_INSTRUMENT_TOOL_PROFICIENCY_IDS,
  ...OTHER_TOOL_PROFICIENCY_IDS,
] as const;
export type ToolProficiencyIdText =
  (typeof CHARACTER_BUILD_TOOL_PROFICIENCY_IDS)[number];
export type ToolProficiencyId = ToolProficiencyIdText &
  Brand.Brand<"ToolProficiencyId">;
const ToolProficiencyId = Brand.nominal<ToolProficiencyId>();
export function isCharacterBuildToolProficiencyId(
  value: string,
): value is ToolProficiencyIdText {
  return CHARACTER_BUILD_TOOL_PROFICIENCY_IDS.some(
    (candidate) => candidate === value,
  );
}
export function toolProficiencyId(
  value: ToolProficiencyIdText,
): ToolProficiencyId {
  return ToolProficiencyId(value);
}

/**
 * The id of a magic template variant applied to a base item, such as
 * `magic_item_weapon_plus_1` ("Weapon, +1") on a Longsword.
 */
export type CharacterEquipmentMagicVariantId = string &
  Brand.Brand<"CharacterEquipmentMagicVariantId">;
const CharacterEquipmentMagicVariantId =
  Brand.nominal<CharacterEquipmentMagicVariantId>();

export function characterEquipmentMagicVariantId(value: string): Result.Result<
  CharacterEquipmentMagicVariantId,
  {
    readonly tag: "characterEquipmentMagicVariantIdEmpty";
    readonly value: string;
  }
> {
  return Result.isSuccess(Schema.decodeUnknownResult(UnitIdSchema)(value))
    ? Result.succeed(CharacterEquipmentMagicVariantId(value))
    : Result.fail({ tag: "characterEquipmentMagicVariantIdEmpty", value });
}

export type CharacterEquipmentItemSource<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> = {
  readonly slot: Slot;
  readonly unitId: CharacterEquipmentItemUnitId;
  /** Omission means the item is the base item, with no magic template. */
  readonly magicVariantId?: CharacterEquipmentMagicVariantId;
};

/**
 * An owned item's id: its slot and base Unit, then `+` and the magic template
 * variant it carries, if any (`main:weapon_longsword+magic_item_weapon_plus_1`).
 * Owned quantities, loadout references and Battle objects all key on it, so a
 * +1 Longsword and a plain Longsword are separate items.
 */
export type CharacterEquipmentItemIdText<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> =
  | `${Slot}:${CharacterEquipmentItemUnitId}`
  | `${Slot}:${CharacterEquipmentItemUnitId}+${CharacterEquipmentMagicVariantId}`;
export type CharacterEquipmentItemId<
  Slot extends CharacterEquipmentItemSlot = CharacterEquipmentItemSlot,
> = CharacterEquipmentItemIdText<Slot> &
  Brand.Brand<"CharacterEquipmentItemId">;
const CharacterEquipmentItemId = Brand.nominal<CharacterEquipmentItemId>();

export type CharacterEquipmentItemIdIssue =
  | {
      readonly tag: "characterEquipmentItemIdSlotUnsupported";
      readonly value: string;
    }
  | {
      readonly tag: "characterEquipmentItemIdUnitIdEmpty";
      readonly value: string;
      readonly slot: CharacterEquipmentItemSlot;
    }
  | {
      readonly tag: "characterEquipmentItemIdMagicVariantEmpty";
      readonly value: string;
      readonly slot: CharacterEquipmentItemSlot;
    };

export function characterEquipmentItemId<
  const Slot extends CharacterEquipmentItemSlot,
>(source: CharacterEquipmentItemSource<Slot>): CharacterEquipmentItemId<Slot> {
  // Template evidence is local to the source/key isomorphism: slot is narrowed
  // to the item slot literal and unitId is already branded non-empty.
  return CharacterEquipmentItemId(
    `${source.slot}:${characterEquipmentItemStockKey(source)}` as CharacterEquipmentItemIdText<Slot>,
  ) as CharacterEquipmentItemId<Slot>;
}

/**
 * What one owned item is, whatever slot names it: its base Unit and any magic
 * template variant. A main-hand and an off-hand reference to the same weapon
 * draw on one stock.
 */
export function characterEquipmentItemStockKey(
  source: Omit<CharacterEquipmentItemSource, "slot">,
): string {
  return source.magicVariantId === undefined
    ? source.unitId
    : `${source.unitId}+${source.magicVariantId}`;
}

export function parseCharacterEquipmentItemId(
  value: string,
): Result.Result<CharacterEquipmentItemSource, CharacterEquipmentItemIdIssue> {
  const slot = CHARACTER_EQUIPMENT_ITEM_SLOTS.find((candidate) =>
    value.startsWith(`${candidate}:`),
  );
  if (slot == null) {
    return Result.fail({
      tag: "characterEquipmentItemIdSlotUnsupported",
      value,
    });
  }

  const itemText = value.slice(slot.length + 1);
  const variantSeparator = itemText.indexOf("+");
  const unitIdText =
    variantSeparator === -1 ? itemText : itemText.slice(0, variantSeparator);
  const unitId = characterEquipmentItemUnitId(unitIdText);
  if (Result.isFailure(unitId))
    return Result.fail({
      tag: "characterEquipmentItemIdUnitIdEmpty",
      value,
      slot,
    });
  if (variantSeparator === -1)
    return Result.succeed({ slot, unitId: unitId.success });
  const magicVariantId = characterEquipmentMagicVariantId(
    itemText.slice(variantSeparator + 1),
  );
  return Result.isSuccess(magicVariantId)
    ? Result.succeed({
        slot,
        unitId: unitId.success,
        magicVariantId: magicVariantId.success,
      })
    : Result.fail({
        tag: "characterEquipmentItemIdMagicVariantEmpty",
        value,
        slot,
      });
}

export function characterEquipmentItemSourceFromId(
  itemId: CharacterEquipmentItemId,
): CharacterEquipmentItemSource {
  const source = parseCharacterEquipmentItemId(itemId);
  if (Result.isSuccess(source)) {
    return source.success;
  }

  // Branded ids are only produced by characterEquipmentItemId or an explicit
  // unsafe cast, so this is an invariant failure rather than caller validation.
  throw new Error(
    `CharacterEquipmentItemId invariant violated: ${String(itemId)}`,
  );
}

export type UnitRef = {
  readonly unitId: UnitRecord["id"];
  readonly selectedOption?: UnitRefSelectedOption;
};

export const HUNTERS_PREY_SELECTIONS = [
  "woundedTargetWeaponDamage",
  "nearbyDifferentTargetSameWeaponAttack",
] as const;
export const UnitRefSelectedOptionSchema = Schema.Union([
  Schema.Struct({
    kind: Schema.Literal("huntersPrey"),
    selection: Schema.Literals(HUNTERS_PREY_SELECTIONS),
  }),
  Schema.Struct({
    kind: Schema.Literal("attackRollDefense"),
    selection: AttackRollDefenseSelectionSchema,
  }),
  // The option chosen when a class feature with an acquisition choice was
  // gained, retained by its authored id for the battle to resolve against the
  // same record.
  Schema.Struct({
    kind: Schema.Literal("classFeatureOption"),
    optionId: CreationChoiceOptionIdSchema,
  }),
]);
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

export const CHARACTER_SPECIES_SIZE_SELECTIONS = [
  "medium",
  "small",
] as const satisfies ReadonlyArray<Size>;
export type CharacterSpeciesSizeSelection =
  (typeof CHARACTER_SPECIES_SIZE_SELECTIONS)[number];
export function isCharacterSpeciesSizeSelection(
  value: string | undefined,
): value is CharacterSpeciesSizeSelection {
  return CHARACTER_SPECIES_SIZE_SELECTIONS.some((size) => size === value);
}

export type CharacterDraconicAncestrySelection = string &
  Brand.Brand<"CharacterDraconicAncestrySelection">;
const CharacterDraconicAncestrySelection =
  Brand.nominal<CharacterDraconicAncestrySelection>();
export const characterDraconicAncestrySelection = (
  value: string,
): CharacterDraconicAncestrySelection =>
  CharacterDraconicAncestrySelection(value);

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

/** The Giant Ancestry benefit chosen with the Goliath species. */
export type CharacterBuildGiantAncestryFact = {
  readonly kind: "giantAncestry";
  readonly benefitId: SpeciesAncestryBenefitId;
};

export type CharacterBuildSpeciesChoiceFacts =
  | {
      readonly draconicAncestry: CharacterBuildDraconicAncestryFact;
      readonly speciesLineage?: never;
      readonly giantAncestry?: never;
    }
  | {
      readonly speciesLineage: CharacterBuildSpeciesLineageFact;
      readonly draconicAncestry?: never;
      readonly giantAncestry?: never;
    }
  | {
      readonly giantAncestry: CharacterBuildGiantAncestryFact;
      readonly draconicAncestry?: never;
      readonly speciesLineage?: never;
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
  // Optimistic concurrency token for fill batches against this draft identity.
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

export const ProgressionCapabilitiesSchema = Schema.Struct({
  /** The highest supported level in each class; a class path may mix them. */
  classLevelFrontiers: Schema.Array(
    Schema.Struct({
      classUnitId: UnitIdSchema,
      throughClassLevel: CharacterClassLevelSchema,
    }),
  ),
});
export type ProgressionCapabilities = typeof ProgressionCapabilitiesSchema.Type;

export const CreationProgressionClassFactSchema = Schema.Struct({
  classUnitId: UnitIdSchema,
  hitPointDie: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
});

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

/**
 * The options that a feature takes from other classes' spell lists, and how many
 * of them may be among the chosen ones.
 */
export type AddedSpellListOptions = {
  readonly max: number;
  readonly optionIds: readonly CreationChoiceOptionId[];
};

export type CreationHole =
  | ProgressionCreationHole
  | {
      readonly kind: "choice";
      readonly holeId: CreationHoleId;
      readonly source: ChoiceCreationHoleSource;
      readonly cardinality: ChoiceCardinality;
      readonly options: readonly CreationChoiceOption[];
      readonly addedSpellListOptions?: AddedSpellListOptions;
    }
  | {
      readonly kind: "abilityScores";
      readonly holeId: CreationHoleId;
      readonly source: AbilityScoreGenerationSource;
      readonly methods: readonly SupportedAbilityScoreMethod[];
    };

export type ChoiceCreationHole = Extract<
  CreationHole,
  { readonly kind: "choice" }
>;

export const RolledCreationClassLevelSchema = Schema.Struct({
  classUnitId: UnitIdSchema,
  hitPointRule: RolledHigherLevelClassHitPointRuleSchema,
});

export const CreationClassPathSchema = Schema.TupleWithRest(
  Schema.Tuple([UnitIdSchema]),
  [Schema.Union([UnitIdSchema, RolledCreationClassLevelSchema])],
);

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

// Creation fill issues stay package-owned because this protocol validates
// atomic mutations to durable draft state. Runtime and battle hole fills are
// transient action-resolution inputs: they can share hole-shape algebras, but
// not this batch/error vocabulary without losing domain precision.
export const CREATION_FILL_ISSUE_CODES = [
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
] as const;
export type CreationFillIssueCode = (typeof CREATION_FILL_ISSUE_CODES)[number];

export type CreationFillIssue = {
  readonly tag: "illegalFill";
  readonly holeId: CreationHoleId;
  readonly fillIndex: FillIndex;
  readonly code: CreationFillIssueCode;
  readonly message: string;
};

export const CREATION_BATCH_ISSUE_CODES = ["staleRevision"] as const;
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
  | { readonly tag: "draftIncomplete" }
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
  | { readonly tag: "multiplePactMagicSlotPools" }
  | ({
      readonly tag: "multiclassPrerequisitesNotMet";
    } & MulticlassPrerequisiteShortfall);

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
      readonly tag: "invalidEldritchInvocationSelectionCount";
      readonly featureUnitId: UnitRecord["id"];
      readonly warlockLevel: PositiveIntegerType;
      readonly expectedCount: NonNegativeIntegerType;
      readonly actualCount: NonNegativeIntegerType;
    }
  | {
      readonly tag: "unmetEldritchInvocationPrerequisite";
      readonly invocationId: EldritchInvocationId;
      readonly prerequisite: EldritchInvocationPrerequisite;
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
        { readonly code: SurfaceReadIssueCode },
        ...{ readonly code: SurfaceReadIssueCode }[],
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
  | { readonly tag: "unsupportedBackground" }
  | { readonly tag: "unsupportedSpecies" }
  | { readonly tag: "speciesSizeMismatch" }
  | { readonly tag: "draconicAncestryMismatch" }
  | { readonly tag: "unsupportedProgression" }
  | { readonly tag: "unsupportedAbilityScoreGeneration" }
  | { readonly tag: "unsupportedBackgroundAbilityScoreIncrease" }
  | { readonly tag: "manifestLanguagesMismatch" }
  | { readonly tag: "manifestAlignmentMismatch" }
  | { readonly tag: "unsupportedChoices" }
  | { readonly tag: "selectedFeatPrerequisitesNotMet" }
  | { readonly tag: "duplicateMagicInitiateSpellList" }
  | { readonly tag: "missingSpellcastingFacts" }
  | { readonly tag: "preparedSpellSelectionMismatch" }
  | { readonly tag: "preparedSpellListExpansionExceeded" }
  | { readonly tag: "duplicateWizardSpellbookSelection" }
  | { readonly tag: "unsupportedEquipmentSelection" };

export type CreationChoiceOptionDecodeCause =
  | { readonly tag: "unsupportedAbility" }
  | { readonly tag: "duplicateAbilities" }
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
  | { readonly tag: "invalidAbilityScoreIncreaseEncoding" }
  | { readonly tag: "unsupportedWeaponCategory" }
  | { readonly tag: "unsupportedArmorCategory" }
  | { readonly tag: "unsupportedToolProficiencyId" }
  | { readonly tag: "invalidProficiencyEncoding" }
  | { readonly tag: "unsupportedCharacterBuildToolProficiencyId" };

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

export function nonEmptyReadonlyArray<T>(
  values: readonly T[],
): NonEmptyReadonlyArray<T> | undefined {
  const first = values[0];
  return first == null ? undefined : [first, ...values.slice(1)];
}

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

// Finalization-internal boundary: a complete draft snapshot after all
// creation-session holes have been filled and before durable CharacterBuild
// facts are derived. Do not store this shape on CharacterBuild.
export type FinalizedCharacterSelections = {
  readonly progression: CharacterProgression;
  readonly background: UnitRecord["id"];
  readonly abilityScoreGeneration: AbilityScoreGenerationSelection;
  readonly backgroundAbilityScoreIncrease: BackgroundAbilityScoreIncreaseSelection;
  readonly species: UnitRecord["id"];
  // Present only when the selected species has a size choice in Surface.
  // Absence means the species has a fixed authored size.
  readonly speciesSize?: CharacterSpeciesSizeSelection;
  // Present only when the selected species has Draconic Ancestry in Surface.
  // Absence means the species has no Draconic Ancestry choice.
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
    { readonly kind: "weapon_category_with_properties" }
  >[];
  readonly tools: readonly ToolProficiencyId[];
};

export type CharacterBuildProficiencyChoiceSubject =
  | { readonly kind: "skill"; readonly skill: Skill }
  | { readonly kind: "skill_expertise"; readonly skill: Skill }
  | {
      readonly kind: "weapon_category";
      readonly category: WeaponProficiencyCategory;
    }
  | {
      readonly kind: "armor_category";
      readonly category: ArmorTrainingCategory;
    }
  | { readonly kind: "tool"; readonly toolId: ToolProficiencyId };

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
      { readonly kind: "pact_magic_spellcasting_creation" }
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
  /**
   * The owned magic items the character wears, or has on their person if that
   * is all they ask for (Stone of Good Luck). One of those is listed here, not
   * as `heldItem`, even while it is in a hand. Omission means none.
   */
  readonly wornItems?: NonEmptyReadonlyArray<OwnedItemInstanceId>;
};

export const CHARACTER_SPELLCASTING_FOCUS_KINDS = [
  "arcane",
  "druidic",
] as const;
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

export function characterBuildCatalogEquipmentItem(input: {
  readonly itemId: CharacterEquipmentItemId;
  readonly quantity?: PositiveIntegerType;
}): CharacterBuildCatalogEquipmentItem {
  return {
    kind: "catalogItem",
    itemId: input.itemId,
    quantity: input.quantity ?? PositiveInteger(1),
  };
}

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

// The build records durable owned equipment separately from the initial loadout.
// The in-play Character Sheet owns mutable equipment state after creation.
export type CharacterBuildEquipment = {
  /** Coin value left when creation applied the selected starting-equipment purchases; this is not a live adventuring purse. */
  readonly startingEquipmentCurrencyRemainderCp: CopperPieceAmount;
  readonly owned: readonly CharacterBuildOwnedEquipmentItem[];
  readonly loadout: CharacterBuildLoadout;
  /** The owned magic items the character is attuned to. Omission means none. */
  readonly attunements?: NonNullable<RetainedCharacterEquipment["attunements"]>;
  /** The weapons whose use returns at dawn. Omission means none is spent. */
  readonly weaponDawnUses?: NonNullable<
    RetainedCharacterEquipment["weaponDawnUses"]
  >;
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

// CharacterBuild is the creation output: durable build and identity facts.
// In-play CharacterSheet state such as current HP, Temporary Hit Points, and
// Hit Dice remaining belongs to the adventuring/rest boundary, not this package.
export type CharacterBuild = CharacterBuildProjection & {
  readonly development: CharacterDevelopment;
};

export type CharacterBuildProjection = {
  readonly progression: CharacterBuildProgression;
  readonly background: UnitRecord["id"];
  readonly species: UnitRecord["id"];
  // Present only when the selected species has a size choice in Surface.
  // Absence means the species has a fixed authored size.
  readonly speciesSize?: CharacterSpeciesSizeSelection;
  // Present only when selected species choices produce durable character facts.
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
  | { readonly tag: "ready"; readonly build: CharacterBuild }
  | {
      readonly tag: "incomplete";
      readonly holes: NonEmptyReadonlyArray<CreationHole>;
    }
  | {
      readonly tag: "invalid";
      readonly issues: NonEmptyReadonlyArray<CreationFinalizationIssue>;
    };
