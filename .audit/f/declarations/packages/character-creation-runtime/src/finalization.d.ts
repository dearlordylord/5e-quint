import type {
  CharacterCreationDecisionIssue,
  CharacterCreationDecisions,
} from "./character-development-types.ts";
import { Result } from "effect";
import type {
  Ability,
  ArmorTrainingCategory,
  UnitRecord,
} from "@dnd/surface/surface/types";
import { type CharacterProgression } from "./character-progression-algebra.ts";
import { type CharacterDefinitionClassFacts } from "./character-definition-projection.ts";
import { type CharacterCreationSupportProfile } from "./support-gates.ts";
import {
  type AbilityScoreAssignment,
  type BackgroundAbilityScoreIncreaseSelection,
  type CharacterBuild,
  type CharacterBuildEquipment,
  type CharacterBuildSpeciesChoiceFacts,
  type CharacterBuildFeature,
  type CharacterBuildHitPoints,
  type CharacterBuildProficiencies,
  type CharacterBuildProjectionIssue,
  type CharacterBuildResource,
  type CharacterBuildSpellcasting,
  type CharacterBuildSpellSlotCapacity,
  type CharacterChoiceSelection,
  type ChoiceCreationHole,
  type CharacterDraft,
  type CreationFinalizationIssue,
  type CreationFinalizationIllegalCause,
  type CreationFinalizationResult,
  type CreationFinalizationUnsupportedCause,
  type FinalizedCharacterSelections,
  type NonEmptyReadonlyArray,
  type UnitCatalog,
  type LoadoutSourceKey,
  type UnitChoiceSourceKey,
  type UnitChoiceSource,
  type UnitRef,
} from "./types.ts";
type UnitChoiceCreationHole = ChoiceCreationHole & {
  readonly source: UnitChoiceSource;
};
type LoadoutCreationHole = ChoiceCreationHole & {
  readonly source: Extract<
    ChoiceCreationHole["source"],
    {
      tag: "loadout";
    }
  >;
};
type UnitChoiceSelection = Extract<
  CharacterChoiceSelection,
  {
    readonly kind: "unitChoice";
  }
>;
type LoadoutChoiceSelection = Extract<
  CharacterChoiceSelection,
  {
    readonly kind: "loadout";
  }
>;
type ClassCreationFacts = CharacterDefinitionClassFacts;
type ClassFactsByUnitId = ReadonlyMap<UnitRecord["id"], ClassCreationFacts>;
type FinalizationIssues = NonEmptyReadonlyArray<CreationFinalizationIssue>;
type ProjectionIssues = NonEmptyReadonlyArray<CharacterBuildProjectionIssue>;
export declare function finalizeCharacterDraft(input: {
  readonly draft: CharacterDraft;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): CreationFinalizationResult;
export declare function finalizeCharacterDecisions(input: {
  readonly decisions: CharacterCreationDecisions;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterBuild, CharacterCreationDecisionIssue>;
export declare function finalizedSelections(
  draft: CharacterDraft,
): FinalizedCharacterSelections | undefined;
export declare function executableSupportIssues(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationFinalizationIssue[];
export declare function selectedPreparedSpellsAreInSelectedSpellbook(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): boolean;
declare const ExecutableSupportSelections: unique symbol;
type ExecutableSupportSelections = {
  readonly selections: FinalizedCharacterSelections;
  readonly progression: CharacterProgression;
  readonly unitChoices: readonly UnitChoiceSelection[];
  readonly loadoutChoices: readonly LoadoutChoiceSelection[];
  readonly [ExecutableSupportSelections]: true;
};
export declare function expectedValueIssue(
  condition: boolean,
  cause: CreationFinalizationUnsupportedCause,
): readonly CreationFinalizationIssue[];
export type CharacterBuildSpeciesChoiceFactsIssue = {
  readonly tag: "characterBuildSpeciesChoiceFactsIssue";
  readonly message: string;
};
export declare function parseCharacterBuildSpeciesChoiceFacts(input: {
  readonly species: UnitRecord["id"];
  readonly value: unknown;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterBuildSpeciesChoiceFacts | undefined,
  CharacterBuildSpeciesChoiceFactsIssue
>;
export declare function illegalFinalizationIssue(
  cause: CreationFinalizationIllegalCause,
): CreationFinalizationIssue;
export declare function unsupportedFinalizationIssue(
  cause: CreationFinalizationUnsupportedCause,
): CreationFinalizationIssue;
export declare function characterCreationIssueMessage(
  issue: CreationFinalizationIssue,
): string;
export declare function isSupportedFinalizableProgression(
  selections: Pick<FinalizedCharacterSelections, "progression">,
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function isSupportedBackgroundAbilityScoreIncrease(
  selection: BackgroundAbilityScoreIncreaseSelection,
  unitLibrary: UnitCatalog,
  backgroundUnitId: UnitRecord["id"],
  baseScores: AbilityScoreAssignment,
): boolean;
export declare function characterBuildHitPoints(
  build: Pick<
    CharacterBuild,
    "progression" | "species" | "abilityScores" | "features"
  >,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildHitPoints, ProjectionIssues>;
export declare function characterBuildProficiencies(
  build: Pick<
    CharacterBuild,
    "progression" | "background" | "proficiencyChoices"
  >,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildProficiencies, ProjectionIssues>;
export declare function characterBuildArmorTraining(
  build: Pick<CharacterBuild, "progression" | "proficiencyChoices">,
  unitLibrary: UnitCatalog,
): Result.Result<readonly ArmorTrainingCategory[], ProjectionIssues>;
export declare function characterBuildFeatureUnitIds(
  build: Pick<CharacterBuild, "features"> & {
    readonly progression: CharacterProgression;
  },
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][];
export declare function characterBuildResources(
  build: Pick<CharacterBuild, "progression" | "features">,
  unitLibrary: UnitCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CharacterBuildResource[];
export declare function characterBuildSpellcastingSlotCapacity(
  build: Pick<CharacterBuild, "spellcasting">,
): readonly CharacterBuildSpellSlotCapacity[];
export declare function allFinalizedChoicesSupported(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): boolean;
export declare function supportedChoiceHolesBySource(
  holes: readonly UnitChoiceCreationHole[],
): ReadonlyMap<UnitChoiceSourceKey, UnitChoiceCreationHole>;
export declare function supportedLoadoutHolesBySource(
  holes: readonly LoadoutCreationHole[],
): ReadonlyMap<LoadoutSourceKey, LoadoutCreationHole>;
export declare function characterBuildUnitRefs(
  build: Pick<
    CharacterBuild,
    | "progression"
    | "background"
    | "species"
    | "features"
    | "equipment"
    | "spellcasting"
    | "magicInitiateSpellAccesses"
  >,
  unitLibrary?: UnitCatalog,
): readonly UnitRef[];
export declare function finalizedClassChoiceFeatures(
  selections: FinalizedCharacterSelections,
): readonly CharacterBuildFeature[];
export declare function finalizedClassChoiceFeaturesForSupportedChoices(
  unitChoices: readonly UnitChoiceSelection[],
): readonly CharacterBuildFeature[];
/**
 * The option chosen for a class feature acquisition choice whose mechanics the
 * build cannot fold in (an on-hit trigger, a damage modifier or a composite),
 * retained as a selected class choice so that they reach the battle. A passive
 * option's grants are folded into the build where it is finalized, and nothing
 * more is retained.
 */
export declare function classFeatureAcquisitionOptionFeatures(
  unitChoices: readonly UnitChoiceSelection[],
  unitLibrary: UnitCatalog,
): readonly CharacterBuildFeature[];
export declare function finalizedBuildEquipment(
  selections: FinalizedCharacterSelections,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildEquipment, ProjectionIssues>;
export declare function finalizedBuildSpellcasting(input: {
  readonly classFactsByUnitId: ClassFactsByUnitId;
  readonly selections: FinalizedCharacterSelections;
  readonly supportedSelections: ExecutableSupportSelections;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBuildSpellcasting | undefined, FinalizationIssues>;
export declare function optionalUnitId(
  unitId: UnitRecord["id"] | undefined,
): readonly UnitRecord["id"][];
export declare function applyBackgroundAbilityScoreIncrease(
  baseScores: AbilityScoreAssignment,
  selection: BackgroundAbilityScoreIncreaseSelection,
  eligibleAbilities: readonly Ability[],
): Result.Result<AbilityScoreAssignment, CharacterBuildProjectionIssue>;
export declare function abilityModifier(score: number): number;
/**
 * Whether a choice source is a class feature acquisition choice whose every
 * option is retained in the build as a selected class choice (an on-hit
 * trigger, a damage modifier, or a composite of those), and whose options
 * carry no passive grant that the build would have to fold in. Such a choice
 * can be gained on a class level-up as it stands.
 */
export declare function isRetainedClassFeatureAcquisitionChoice(
  source: Pick<UnitChoiceSelection["source"], "unitId" | "choiceKey">,
  unitLibrary: UnitCatalog,
): boolean;
export declare function unitRefs(
  ...unitIds: readonly UnitRecord["id"][]
): readonly UnitRef[];
export declare function uniqueValues<T>(values: readonly T[]): readonly T[];
export {};
