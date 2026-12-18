import {
  type CharacterStartingLanguages,
  type SelectableStandardLanguage,
} from "@dnd/shared/game-facts";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { selectedChoiceOption } from "./hole-factories.ts";
import { type CharacterCreationSupportProfile } from "./support-gates.ts";
import {
  type BackgroundAbilityScoreIncreaseSelection,
  type CharacterAlignment,
  type CharacterDraft,
  type CharacterDraftSelections,
  type CharacterDraconicAncestrySelection,
  type CharacterSpeciesSizeSelection,
  type ChoiceCreationHole,
  type CreationBatchFillInput,
  type CreationBatchFillIssue,
  type CreationBatchFillResult,
  type CreationBatchIssue,
  type CreationChoiceOption,
  type CreationChoiceOptionId,
  type CreationFill,
  type CreationFillIssue,
  type CreationHole,
  type CreationHoleId,
  type DraftCreationHoleSource,
  type FillIndex,
  type LoadoutSource,
  type LoadoutSelectedChoiceOption,
  type NonEmptyReadonlyArray,
  type ProgressionCreationFill,
  type ProgressionCreationHole,
  type UnitCatalog,
  type UnitChoiceSource,
} from "./types.ts";
type ApplyCreationFillIssue = CreationFillIssue;
type ApplyCreationFillResult<T> = Result.Result<T, ApplyCreationFillIssue>;
export type CreationHoleIndex = {
  readonly holesById: ReadonlyMap<CreationHoleId, CreationHole>;
  readonly choiceOptionsByHoleId: ReadonlyMap<
    CreationHoleId,
    ReadonlyMap<CreationChoiceOptionId, CreationChoiceOption>
  >;
};
type AcceptedCreationFillEntry = {
  readonly fillIndex: FillIndex;
  readonly acceptedFill: AcceptedCreationFill;
};
type ChoiceOrAbilityScoreHole = Extract<
  CreationHole,
  {
    readonly kind: "choice" | "abilityScores";
  }
>;
type DraftSourcedChoiceCreationHole = ChoiceCreationHole & {
  readonly source: DraftCreationHoleSource;
};
type DraftSourcedAbilityScoreCreationHole = Extract<
  CreationHole,
  {
    readonly kind: "abilityScores";
  }
> & {
  readonly source: DraftCreationHoleSource;
};
type UnitSourcedChoiceCreationHole = ChoiceCreationHole & {
  readonly source: UnitChoiceSource;
};
type LoadoutSourcedChoiceCreationHole = ChoiceCreationHole & {
  readonly source: LoadoutSource;
};
export declare function fillCreationHoles(
  input: CreationBatchFillInput & {
    readonly unitLibrary: UnitCatalog;
    readonly supportProfile?: CharacterCreationSupportProfile;
  },
): CreationBatchFillResult;
export declare function creationFillIssues(
  input: CreationBatchFillInput & {
    readonly unitLibrary: UnitCatalog;
  },
  holeIndex: CreationHoleIndex,
): readonly CreationBatchFillIssue[];
export declare function fillIssuesForHole(
  fill: CreationFill,
  fillIndex: FillIndex,
  hole: ChoiceOrAbilityScoreHole,
  holeIndex?: CreationHoleIndex,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationFillIssue[];
export declare function fillKindMatchesHole(
  fill: CreationFill,
  hole: CreationHole,
): boolean;
export declare function choiceFillIssues(
  fill: ChoiceFill,
  fillIndex: FillIndex,
  hole: ChoiceCreationHole,
  optionById: ReadonlyMap<CreationChoiceOptionId, CreationChoiceOption>,
  supportProfile?: CharacterCreationSupportProfile,
): readonly CreationFillIssue[];
type ChoiceFill = Extract<
  CreationFill,
  {
    readonly kind: "choice";
  }
>;
type AbilityScoreFill = Extract<
  CreationFill,
  {
    readonly kind: "abilityScores";
  }
>;
type SingleChoiceFill = ChoiceFill & {
  readonly optionIds: readonly [CreationChoiceOptionId];
};
type AcceptedDraftFill =
  | {
      readonly tag: "initialProgression";
      readonly hole: ProgressionCreationHole;
      readonly fill: ProgressionCreationFill;
      readonly progression: NonNullable<
        CharacterDraftSelections["progression"]
      >;
    }
  | {
      readonly tag: "background";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly background: UnitRecord["id"];
    }
  | {
      readonly tag: "species";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly species: UnitRecord["id"];
    }
  | {
      readonly tag: "speciesSize";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly size: CharacterSpeciesSizeSelection;
    }
  | {
      readonly tag: "draconicAncestry";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly ancestry: CharacterDraconicAncestrySelection;
    }
  | {
      readonly tag: "abilityScoreGeneration";
      readonly hole: DraftSourcedAbilityScoreCreationHole;
      readonly fill: AbilityScoreFill;
    }
  | {
      readonly tag: "languages";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: ChoiceFill;
      readonly languages: CharacterStartingLanguages;
    }
  | {
      readonly tag: "alignment";
      readonly hole: DraftSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly alignment: CharacterAlignment;
    };
type AcceptedUnitFill =
  | {
      readonly tag: "backgroundAbilityScoreIncrease";
      readonly hole: UnitSourcedChoiceCreationHole;
      readonly fill: SingleChoiceFill;
      readonly selection: BackgroundAbilityScoreIncreaseSelection;
    }
  | {
      readonly tag: "equipmentPurchase";
      readonly hole: UnitSourcedChoiceCreationHole;
      readonly fill: ChoiceFill;
      readonly unitIds: readonly UnitRecord["id"][];
    }
  | {
      readonly tag: "unitChoice";
      readonly hole: UnitSourcedChoiceCreationHole;
      readonly fill: ChoiceFill;
      readonly options: readonly ReturnType<typeof selectedChoiceOption>[];
    };
type AcceptedLoadoutFill = {
  readonly hole: LoadoutSourcedChoiceCreationHole;
  readonly fill: SingleChoiceFill;
  readonly selectedOption: LoadoutSelectedChoiceOption;
};
type AcceptedCreationFill =
  | {
      readonly tag: "draft";
      readonly acceptedFill: AcceptedDraftFill;
    }
  | {
      readonly tag: "unitChoice";
      readonly acceptedFill: AcceptedUnitFill;
    }
  | {
      readonly tag: "loadout";
      readonly acceptedFill: AcceptedLoadoutFill;
    };
export declare function abilityScoreFillIssues(
  fill: Extract<
    CreationFill,
    {
      readonly kind: "abilityScores";
    }
  >,
  fillIndex: FillIndex,
  hole: Extract<
    CreationHole,
    {
      readonly kind: "abilityScores";
    }
  >,
): readonly CreationFillIssue[];
export declare function applyCreationFills(
  draft: CharacterDraft,
  acceptedFills: readonly AcceptedCreationFillEntry[],
): Result.Result<CharacterDraft, NonEmptyReadonlyArray<CreationBatchFillIssue>>;
export declare function getHole(
  holeIndex: CreationHoleIndex,
  fill: CreationFill,
  fillIndex: FillIndex,
): ApplyCreationFillResult<CreationHole>;
export declare function indexCreationHoles(
  holes: readonly CreationHole[],
): CreationHoleIndex;
export declare function requireChoiceOptionIndex(
  holeIndex: CreationHoleIndex,
  hole: ChoiceCreationHole,
): ReadonlyMap<CreationChoiceOptionId, CreationChoiceOption>;
export declare function applyCreationFill(
  selections: CharacterDraftSelections,
  acceptedFill: AcceptedCreationFill,
  fillIndex: FillIndex,
): ApplyCreationFillResult<CharacterDraftSelections>;
export declare function applyDraftFill(
  selections: CharacterDraftSelections,
  acceptedFill: AcceptedDraftFill,
): ApplyCreationFillResult<CharacterDraftSelections>;
export declare function applyUnitFill(
  selections: CharacterDraftSelections,
  acceptedFill: AcceptedUnitFill,
): ApplyCreationFillResult<CharacterDraftSelections>;
export declare function applyLoadoutFill(
  selections: CharacterDraftSelections,
  acceptedFill: AcceptedLoadoutFill,
  fillIndex: FillIndex,
): ApplyCreationFillResult<CharacterDraftSelections>;
export declare function isSelectableStandardLanguage(
  value: CreationChoiceOptionId | undefined,
): value is CreationChoiceOptionId & SelectableStandardLanguage;
export declare function wrongFillKindIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
  hole: CreationHole,
): CreationFillIssue;
export declare function invalidChoiceIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
  optionId: CreationChoiceOptionId,
): CreationFillIssue;
export declare function invalidAbilityScoresIssue(
  fill: Extract<
    CreationFill,
    {
      readonly kind: "abilityScores";
    }
  >,
  fillIndex: FillIndex,
): CreationFillIssue;
export declare function tooFewChoicesIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
  expectedCount: number,
): CreationFillIssue;
export declare function tooManyChoicesIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
  expectedCount: number,
): CreationFillIssue;
export declare function unsupportedChoiceIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
  optionId: CreationChoiceOptionId,
): CreationFillIssue;
export declare function staleRevisionIssue(
  input: CreationBatchFillInput,
): CreationBatchIssue;
export declare function duplicateFillIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
): CreationFillIssue;
export declare function unknownHoleIssue(
  fill: CreationFill,
  fillIndex: FillIndex,
): CreationFillIssue;
export {};
