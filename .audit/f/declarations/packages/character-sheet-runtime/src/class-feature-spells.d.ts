import {
  type CharacterBuildProjection,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { UnitRecord } from "@dnd/surface/surface/types";
import { Result } from "effect";
import { type CharacterSheetIssue } from "./sheet-types.ts";
import type {
  CharacterSheet,
  SheetBuildHistory,
  CharacterSheetClassFeatureSelectedReferenceProjection,
  CharacterSheetSpellAccess,
} from "./sheet-types.ts";
export { classFeaturePreparedSpellAccessesForBuild as characterSheetClassFeaturePreparedSpellAccessesForBuild } from "@dnd/character-creation-runtime/consumer-protocol";
export declare function characterSheetSpellAccessesForBuild(input: {
  readonly build: CharacterBuildProjection;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<readonly CharacterSheetSpellAccess[], CharacterSheetIssue>;
export declare function characterSheetClassFeatureSelectedReferenceProjection(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): CharacterSheetClassFeatureSelectedReferenceProjection;
export declare function featurePreparedSpellIdsForBuild(
  build: CharacterBuildProjection,
  unitLibrary: UnitCatalog,
): readonly UnitRecord["id"][];
