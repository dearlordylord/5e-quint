import {
  type CharacterBuild,
  type CharacterBuildPactMagicSlotPool,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { type ResourceCount, type SpellSlotLevel } from "@dnd/shared/types";
import { Result } from "effect";
import {
  type CharacterPactSlotExpenditure,
  type CharacterSheet,
  type CharacterSheetCreatedSpellSlotState,
  type CharacterSheetSpellSlotSource,
  type CharacterSheetInput,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetPactSlotState,
  type CharacterSheetRestFeatureUse,
  type CharacterSheetSpellSlotSourceState,
  type CharacterSheetSpellSlotState,
  type CharacterSheetWithSpellSlots,
  type CharacterSpellSlotExpenditure,
  type SpellcastingCharacterBuild,
} from "./sheet-types.ts";
export declare function characterSheetSpellSlots(
  sheet: CharacterSheet<SheetBuildHistory>,
): readonly CharacterSheetSpellSlotState[] | undefined;
export declare function characterSheetSpellSlotSourceState(
  sheet: CharacterSheet<SheetBuildHistory>,
): CharacterSheetSpellSlotSourceState | undefined;
export declare function replaceCharacterSheetSpellSlotSourceState<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly spellSlotState: CharacterSheetSpellSlotSourceState;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function characterSheetPactSlots(
  sheet: CharacterSheet<SheetBuildHistory>,
): CharacterSheetPactSlotState | undefined;
export declare function ordinarySpellSlotStates(
  sheet: CharacterSheetWithSpellSlots<SheetBuildHistory>,
): readonly CharacterSheetSpellSlotState[];
export declare function isCharacterSheetWithSpellSlots<
  History extends SheetBuildHistory,
>(
  sheet: CharacterSheet<History>,
): sheet is CharacterSheetWithSpellSlots<History>;
export declare function spellSlotStateFromInput(
  input: Pick<
    CharacterSheetInput<SheetBuildHistory>,
    "spellSlotExpenditures"
  > & {
    readonly build: SpellcastingCharacterBuild<SheetBuildHistory>;
    readonly unitLibrary: UnitCatalog;
  },
): Result.Result<CharacterSheetSpellSlotSourceState, CharacterSheetIssue>;
export declare function validateSpellSlotSourceState(input: {
  readonly build: SpellcastingCharacterBuild<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly spellSlotState: CharacterSheetSpellSlotSourceState;
  /** The rest feature uses that account for exchange-created Spell Slots. */
  readonly restFeatureUses: readonly CharacterSheetRestFeatureUse[];
}): Result.Result<CharacterSheetSpellSlotSourceState, CharacterSheetIssue>;
export declare function pactSlotExpenditureFromInput(
  input: Pick<CharacterSheetInput<SheetBuildHistory>, "pactSlots"> & {
    readonly build: SpellcastingCharacterBuild<SheetBuildHistory>;
  },
): Result.Result<CharacterPactSlotExpenditure | undefined, CharacterSheetIssue>;
export declare function characterBuildPactSlotCapacity(
  build: Pick<CharacterBuild, "spellcasting">,
): CharacterBuildPactMagicSlotPool | undefined;
export declare function spendCharacterSheetSpellSlot<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly spellLevel: SpellSlotLevel;
  readonly spellSlotSource: CharacterSheetSpellSlotSource | undefined;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
export declare function addCreatedSpellSlot(input: {
  readonly createdSpellSlots: readonly CharacterSheetCreatedSpellSlotState[];
  readonly spellLevel: SpellSlotLevel;
}): readonly CharacterSheetCreatedSpellSlotState[];
export declare function replaceOrdinarySpellSlotExpenditure(input: {
  expenditures: readonly CharacterSpellSlotExpenditure[];
  spellLevel: SpellSlotLevel;
  expended: ResourceCount;
}): readonly CharacterSpellSlotExpenditure[];
