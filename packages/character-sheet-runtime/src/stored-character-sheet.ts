import {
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
};

export function retainCharacterSheetState({
  sheet,
  unitLibrary,
}: RetainCharacterSheetInput): StoredCharacterSheet {
  const { build, ...state } = sheet;
  return { ...state, build: retainCharacterBuild({ build, unitLibrary }) };
}

export function retainCharacterSheet(
  input: RetainCharacterSheetInput,
): CharacterSheetSave {
  return {
    formatVersion: CHARACTER_SHEET_SAVE_FORMAT_VERSION,
    sheet: retainCharacterSheetState(input),
  };
}
