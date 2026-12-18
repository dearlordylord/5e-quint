import { Result } from "effect";
import {
  type CharacterSheet,
  type CharacterSheetFontOfMagicSlotToSorceryPointsInput,
  type CharacterSheetFontOfMagicSorceryPointsToSpellSlotInput,
  type CharacterSheetIssue,
  type SheetBuildHistory,
} from "./sheet-types.ts";
/**
 * Expend a Spell Slot for Sorcery Points equal to its level: the Font of Magic
 * record's Spell Slot exchange, made by the shared resource exchange.
 */
export declare function convertFontOfMagicSpellSlotToSorceryPoints<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetFontOfMagicSlotToSorceryPointsInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
/**
 * Spend Sorcery Points to create a Spell Slot of the given level: the Font of
 * Magic record's point exchange, priced by its cost table. The caller owns the
 * Bonus Action the record names; the Character Sheet has no action economy.
 */
export declare function convertFontOfMagicSorceryPointsToSpellSlot<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetFontOfMagicSorceryPointsToSpellSlotInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue>;
