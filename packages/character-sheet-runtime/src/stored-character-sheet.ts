import { Match, Result } from "effect";
import type { CharacterCreationSupportProfile } from "@dnd/character-creation-runtime";
import {
  characterBuildEquipmentLoadoutIssueMessage,
  characterCreationIssueMessage,
  retainCharacterBuild,
  type CharacterDevelopmentIssue,
  type StoredCharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";

import type {
  CharacterSheet,
  CharacterSheetIssue,
  CharacterSheetZeroHpLifecycleInput,
} from "./sheet-types.ts";

export const CHARACTER_SHEET_SAVE_FORMAT_VERSION = 1;

type SpellcastingSheet = Extract<
  CharacterSheet,
  { readonly spellSlotExpenditures: readonly unknown[] }
>;
type NonSpellcastingSheet = Exclude<CharacterSheet, SpellcastingSheet>;

export type StoredCharacterSheetHitPoints =
  | Exclude<CharacterSheet["hitPoints"], { readonly tag: "zero" }>
  | (Omit<
      Extract<CharacterSheet["hitPoints"], { readonly tag: "zero" }>,
      "lifecycle"
    > & {
      readonly lifecycle: CharacterSheetZeroHpLifecycleInput;
    });

type StoredSheetState<Sheet extends CharacterSheet> = Omit<
  Sheet,
  "build" | "hitPoints"
> & {
  readonly build: StoredCharacterBuild;
  readonly hitPoints: StoredCharacterSheetHitPoints;
};

export type StoredCharacterSheet =
  | StoredSheetState<SpellcastingSheet>
  | StoredSheetState<NonSpellcastingSheet>;

export type CharacterSheetSave = {
  readonly formatVersion: typeof CHARACTER_SHEET_SAVE_FORMAT_VERSION;
  readonly sheet: StoredCharacterSheet;
};

export type CharacterSheetRestoreIssue =
  | CharacterSheetIssue
  | {
      readonly tag: "invalidCharacterSheetDevelopment";
      readonly cause: CharacterDevelopmentIssue;
      readonly message: string;
    };

export type CharacterSheetSaveIssue =
  | CharacterSheetRestoreIssue
  | {
      readonly tag: "unsupportedCharacterSheetSaveFormat";
      readonly message: string;
    }
  | {
      readonly tag: "malformedCharacterSheetSave";
      readonly message: string;
    };

type RetainCharacterSheetInput = {
  readonly sheet: CharacterSheet;
  readonly unitLibrary: UnitCatalog;
  readonly supportProfile?: CharacterCreationSupportProfile;
};

type RetainIssue = Extract<
  CharacterSheetRestoreIssue,
  { readonly tag: "invalidCharacterSheetDevelopment" }
>;

export function characterSheetDevelopmentIssue(
  cause: CharacterDevelopmentIssue,
): RetainIssue {
  return {
    tag: "invalidCharacterSheetDevelopment",
    cause,
    message: characterDevelopmentIssueMessage(cause),
  };
}

export function retainCharacterSheetState({
  sheet,
  ...rules
}: RetainCharacterSheetInput): Result.Result<
  StoredCharacterSheet,
  RetainIssue
> {
  const { build, ...state } = sheet;
  return Result.map(
    Result.mapError(
      retainCharacterBuild({ build, ...rules }),
      characterSheetDevelopmentIssue,
    ),
    (retained) => ({ ...state, build: retained }),
  );
}

export function retainCharacterSheet(
  input: RetainCharacterSheetInput,
): Result.Result<CharacterSheetSave, RetainIssue> {
  return Result.map(retainCharacterSheetState(input), (sheet) => ({
    formatVersion: CHARACTER_SHEET_SAVE_FORMAT_VERSION,
    sheet,
  }));
}

export function characterDevelopmentIssueMessage(
  cause: CharacterDevelopmentIssue,
): string {
  return Match.value(cause).pipe(
    Match.when({ tag: "invalidCreation" }, ({ issues }) =>
      issues.map(characterCreationIssueMessage).join(" "),
    ),
    Match.when(
      { tag: "invalidCreationChoices" },
      ({ choices }) =>
        `Character creation has ${choices.length} invalid retained choice selections.`,
    ),
    Match.when(
      { tag: "missingCreationChoices" },
      ({ sources }) =>
        `Character creation is missing decisions for ${sources.length} choice sources.`,
    ),
    Match.when(
      { tag: "invalidLevelGain" },
      ({ characterLevel, cause }) =>
        `Character level ${characterLevel} gain is invalid (${cause.code}).`,
    ),
    Match.when(
      { tag: "invalidLevelGainPreparation" },
      ({ characterLevel, cause }) =>
        `Character level ${characterLevel} preparation for ${cause.sourceUnitId} is invalid. ${cause.message}`,
    ),
    Match.when(
      { tag: "invalidRetainedPreparation" },
      ({ cause }) =>
        `Retained preparation for ${cause.sourceUnitId} is invalid. ${cause.message}`,
    ),
    Match.when({ tag: "invalidRetainedEquipment" }, ({ causes }) =>
      causes.map(characterBuildEquipmentLoadoutIssueMessage).join(" "),
    ),
    Match.when(
      { tag: "invalidLevelGainMastery" },
      ({ characterLevel, cause }) =>
        `Character level ${characterLevel} Weapon Mastery for ${cause.featureUnitId} is invalid. ${cause.message}`,
    ),
    Match.when(
      { tag: "unexpectedLevelGainMasteryCheckpoint" },
      ({ characterLevel }) =>
        `Character level ${characterLevel} has an unexpected Weapon Mastery checkpoint.`,
    ),
    Match.when(
      { tag: "invalidRetainedFeatureSelection" },
      ({ cause }) =>
        `Retained selection for ${cause.featureUnitId} is invalid. ${cause.message}`,
    ),
    Match.when(
      { tag: "levelGainBeyondMaximum" },
      ({ gainIndex }) =>
        `Character level gain at index ${gainIndex} exceeds the maximum character level.`,
    ),
    Match.exhaustive,
  );
}
