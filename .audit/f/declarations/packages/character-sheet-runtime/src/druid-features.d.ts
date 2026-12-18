import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import type {
  CharacterSheetInput,
  CharacterSheetLongRestInput,
  SheetBuildHistory,
} from "./sheet-types.ts";
export {
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  druidCircleLandAfterLongRest,
  druidCircleLandChoicesForBuild,
  druidCircleLandFromInput,
  isDruidCircleLandChoice,
  bookOfShadowsPreparedSpellSelectionIssue,
} from "./druid-features-core.ts";
export declare function druidWildShapeStatBlockCatalogFromInput(
  statBlockCatalog: StatBlockCatalog | undefined,
): StatBlockCatalog;
type DruidWildShapeKnownFormsInput = Pick<
  CharacterSheetInput<SheetBuildHistory>,
  | "build"
  | "unitLibrary"
  | "druidWildShapeKnownFormStatBlockIds"
  | "statBlockCatalog"
>;
export declare function druidWildShapeKnownFormsFromInput(
  input: DruidWildShapeKnownFormsInput,
): import("effect/Result").Result<
  import("./sheet-types.ts").CharacterSheetDruidWildShapeKnownForms | undefined,
  {
    readonly tag: "characterSheetIssue";
    readonly message: string;
  }
>;
export declare function druidWildShapeKnownFormsConstruction(
  input: DruidWildShapeKnownFormsInput,
): import("effect/Result").Result<
  import("./sheet-types.ts").CharacterSheetDruidWildShapeKnownForms | undefined,
  import("@dnd/shared/non-empty-array.js").ReadonlyNonEmptyArray<
    | {
        readonly code:
          | "wildShapeKnownFormsUnexpected"
          | "wildShapeKnownFormsRequired"
          | "wildShapeKnownFormsInvalid";
      }
    | import("@dnd/character-creation-runtime").DruidWildShapeKnownFormIssue
  >
>;
export declare function druidWildShapeKnownFormsAfterLongRest(input: {
  readonly input: CharacterSheetLongRestInput<SheetBuildHistory>;
  readonly build: CharacterSheetLongRestInput<SheetBuildHistory>["completion"]["startedRest"]["sheet"]["build"];
}): import("effect/Result").Result<
  import("./sheet-types.ts").CharacterSheetDruidWildShapeKnownForms | undefined,
  {
    readonly tag: "characterSheetIssue";
    readonly message: string;
  }
>;
