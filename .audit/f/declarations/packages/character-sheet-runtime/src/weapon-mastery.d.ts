import { type UnitCatalog } from "@dnd/character-creation-runtime";
import { Result } from "effect";
import type { UnitRecord } from "@dnd/surface/surface/types";
import {
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetWeaponMasterySelectedReferenceProjection,
} from "./sheet-types.ts";
export declare function characterSheetWeaponMasterySelectedReferenceProjection(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly featureUnitId: UnitRecord["id"];
}): Result.Result<
  CharacterSheetWeaponMasterySelectedReferenceProjection,
  CharacterSheetIssue
>;
