import type { CharacterCreationSupportProfile } from "@dnd/character-creation-runtime";
import { type UnitCatalog } from "@dnd/character-creation-runtime/consumer-protocol";
import { type ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type { StatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog-contract";
import { Result } from "effect";
import {
  type CharacterSheet,
  type CharacterSheetConstructionIssue,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetRebuildInput,
  type CharacterSheetIssue,
  type CharacterSheetSpellSlotSourceState,
} from "./sheet-types.ts";
import { type FreshCharacterSheet } from "./fresh-character-sheet.ts";
import {
  type CharacterSheetRestoreIssue,
  type CharacterSheetSaveIssue,
  type StoredCharacterSheet,
} from "./stored-character-sheet.ts";
export declare function createFreshCharacterSheet(
  input: CharacterSheetInput,
): Result.Result<
  FreshCharacterSheet,
  ReadonlyNonEmptyArray<CharacterSheetConstructionIssue>
>;
export declare function rebuildCharacterSheet<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetRebuildInput<History>,
  storedSpellSlotState?: CharacterSheetSpellSlotSourceState,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function parseCharacterSheet(
  value: unknown,
  unitLibrary: UnitCatalog,
  statBlockCatalog?: StatBlockCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): Result.Result<CharacterSheet, CharacterSheetSaveIssue>;
export declare function restoreCharacterSheet(input: {
  readonly retained: StoredCharacterSheet;
  readonly unitLibrary: UnitCatalog;
  readonly statBlockCatalog?: StatBlockCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
}): Result.Result<CharacterSheet, CharacterSheetRestoreIssue>;
export declare function parseFreshCharacterSheet(
  value: unknown,
  unitLibrary: UnitCatalog,
  statBlockCatalog?: StatBlockCatalog,
  supportProfile?: CharacterCreationSupportProfile,
): Result.Result<FreshCharacterSheet, CharacterSheetIssue>;
