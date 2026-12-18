import {
  type DruidWildShapeKnownFormIssue,
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import {
  DRUID_CIRCLE_LAND_CHOICES,
  type DruidCircleLandChoice,
} from "@dnd/surface/surface/types";
import { Result } from "effect";
import {
  type CharacterSheet,
  type CharacterSheetDruidCircleLand,
  type CharacterSheetDruidCircleLandPreparedSpellAccess,
  type CharacterSheetDruidWildShapeKnownForms,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetLongRestInput,
} from "./sheet-types.ts";
type DruidWildShapeKnownFormsConstructionIssue =
  | {
      readonly code:
        | "wildShapeKnownFormsUnexpected"
        | "wildShapeKnownFormsRequired"
        | "wildShapeKnownFormsInvalid";
    }
  | DruidWildShapeKnownFormIssue;
export declare function characterSheetDruidWildShapeKnownForms(
  sheet: CharacterSheet<SheetBuildHistory>,
): CharacterSheetDruidWildShapeKnownForms | undefined;
export declare function characterSheetDruidCircleLandPreparedSpellAccess(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  CharacterSheetDruidCircleLandPreparedSpellAccess | undefined,
  CharacterSheetIssue
>;
export declare function druidWildShapeKnownFormsFromInputWithStatBlockCatalog(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidWildShapeKnownFormStatBlockIds"
  > & {
    readonly statBlockCatalog: StatBlockCatalog;
  },
): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  CharacterSheetIssue
>;
export declare function druidWildShapeKnownFormsConstructionWithStatBlockCatalog(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidWildShapeKnownFormStatBlockIds"
  > & {
    readonly statBlockCatalog: StatBlockCatalog;
  },
): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  ReadonlyNonEmptyArray<DruidWildShapeKnownFormsConstructionIssue>
>;
export declare function druidCircleLandFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "build" | "unitLibrary" | "druidCircleLand"
  >,
): Result.Result<
  CharacterSheetDruidCircleLand | undefined,
  CharacterSheetIssue
>;
export declare function druidCircleLandChoicesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<
  typeof DRUID_CIRCLE_LAND_CHOICES | undefined,
  CharacterSheetIssue
>;
export declare function isDruidCircleLandChoice(
  value: unknown,
): value is DruidCircleLandChoice;
export declare function druidWildShapeKnownFormsAfterLongRestWithStatBlockCatalog(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory> & {
    readonly statBlockCatalog: StatBlockCatalog;
  };
  readonly build: CharacterBuildProjection;
}): Result.Result<
  CharacterSheetDruidWildShapeKnownForms | undefined,
  CharacterSheetIssue
>;
export declare function druidCircleLandAfterLongRest(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory>;
  readonly build: CharacterBuildProjection;
}): Result.Result<
  CharacterSheetDruidCircleLand | undefined,
  CharacterSheetIssue
>;
export declare function druidCircleLandPreparedSpellAccessForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly circleLand: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<
  CharacterSheetDruidCircleLandPreparedSpellAccess | undefined,
  CharacterSheetIssue
>;
export declare function bookOfShadowsPreparedSpellSelectionIssue(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
  readonly circleLand: CharacterSheetDruidCircleLand | undefined;
}): Result.Result<void, CharacterSheetIssue>;
export {};
