import { Result } from "effect";
import type { CharacterCreationSupportProfile } from "@dnd/character-creation-runtime";
import {
  type CharacterDevelopmentIssue,
  type StoredCharacterBuild,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type {
  CharacterSheet,
  CharacterSheetIssue,
  CharacterSheetZeroHpLifecycleInput,
} from "./sheet-types.ts";
export declare const CHARACTER_SHEET_SAVE_FORMAT_VERSION = 1;
type SpellcastingSheet = Extract<
  CharacterSheet,
  {
    readonly spellSlotExpenditures: readonly unknown[];
  }
>;
type NonSpellcastingSheet = Exclude<CharacterSheet, SpellcastingSheet>;
export type StoredCharacterSheetHitPoints =
  | Exclude<
      CharacterSheet["hitPoints"],
      {
        readonly tag: "zero";
      }
    >
  | (Omit<
      Extract<
        CharacterSheet["hitPoints"],
        {
          readonly tag: "zero";
        }
      >,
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
  {
    readonly tag: "invalidCharacterSheetDevelopment";
  }
>;
export declare function characterSheetDevelopmentIssue(
  cause: CharacterDevelopmentIssue,
): RetainIssue;
export declare function retainCharacterSheetState({
  sheet,
  ...rules
}: RetainCharacterSheetInput): Result.Result<StoredCharacterSheet, RetainIssue>;
export declare function retainCharacterSheet(
  input: RetainCharacterSheetInput,
): Result.Result<CharacterSheetSave, RetainIssue>;
export declare function characterDevelopmentIssueMessage(
  cause: CharacterDevelopmentIssue,
): string;
export {};
