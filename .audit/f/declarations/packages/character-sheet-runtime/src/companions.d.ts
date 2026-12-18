import { type Hp as HpType } from "@dnd/shared/types";
import { spawnedCompanionFormEligibilityForSpell } from "@dnd/surface/surface/find-familiar-forms";
import { Result } from "effect";
import {
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetCompanion,
  type CharacterSheetIssue,
  type CharacterSheetRetainedCompanionCreationInput,
  type CharacterSheetRetainedCompanionCurrentHitPoints,
} from "./sheet-types.ts";
export declare function characterSheetCompanion(
  sheet: CharacterSheet<SheetBuildHistory>,
): CharacterSheetCompanion;
export declare function replaceCharacterSheetCompanion<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly companion: CharacterSheetCompanion;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function companionAfterLongRest(
  companion: CharacterSheetCompanion,
): CharacterSheetCompanion;
export declare function createRetainedFamiliarLikeCompanion<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetRetainedCompanionCreationInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function settleWizardSpellbookFamiliar<
  History extends SheetBuildHistory,
>(
  input: Omit<CharacterSheetRetainedCompanionCreationInput<History>, "source">,
  spell: Parameters<typeof spawnedCompanionFormEligibilityForSpell>[0],
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function companionFromInput(
  companion: CharacterSheetCompanion,
): Result.Result<CharacterSheetCompanion, CharacterSheetIssue>;
export declare function parseStoredCharacterSheetCompanion(
  value: unknown,
): Result.Result<CharacterSheetCompanion, CharacterSheetIssue>;
export declare function parseCharacterSheetRetainedCompanionCurrentHitPoints(
  hp: HpType,
): Result.Result<
  CharacterSheetRetainedCompanionCurrentHitPoints,
  CharacterSheetIssue
>;
