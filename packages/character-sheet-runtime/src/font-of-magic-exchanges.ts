// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.font-of-magic-slot-to-sorcery-points
// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.font-of-magic-sorcery-points-to-spell-slot
import {
  characterBuildSorcererFontOfMagicFacts,
  type CharacterBuildSorcererFontOfMagicFacts,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";
import { exchangeCharacterSheetResource } from "./resource-exchange.ts";
import {
  characterSheetIssue,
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
export function convertFontOfMagicSpellSlotToSorceryPoints<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetFontOfMagicSlotToSorceryPointsInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const fontOfMagic = requiredFontOfMagicFacts(input.sheet, input.unitLibrary);
  if (Result.isFailure(fontOfMagic)) return Result.fail(fontOfMagic.failure);
  return exchangeCharacterSheetResource({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    featureUnitId: fontOfMagic.success.unitId,
    spend: {
      tag: "spellSlot",
      spellLevel: input.spellLevel,
      ...(input.spellSlotSource === undefined
        ? {}
        : { spellSlotSource: input.spellSlotSource }),
    },
  });
}

/**
 * Spend Sorcery Points to create a Spell Slot of the given level: the Font of
 * Magic record's point exchange, priced by its cost table. The caller owns the
 * Bonus Action the record names; the Character Sheet has no action economy.
 */
export function convertFontOfMagicSorceryPointsToSpellSlot<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetFontOfMagicSorceryPointsToSpellSlotInput<History>,
): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const fontOfMagic = requiredFontOfMagicFacts(input.sheet, input.unitLibrary);
  if (Result.isFailure(fontOfMagic)) return Result.fail(fontOfMagic.failure);
  return exchangeCharacterSheetResource({
    sheet: input.sheet,
    unitLibrary: input.unitLibrary,
    featureUnitId: fontOfMagic.success.unitId,
    spend: {
      tag: "classFeaturePoints",
      resourceUnitId: fontOfMagic.success.unitId,
      createdSpellSlotLevel: input.spellLevel,
    },
  });
}

function requiredFontOfMagicFacts(
  sheet: CharacterSheet<SheetBuildHistory>,
  unitLibrary: UnitCatalog,
): Result.Result<CharacterBuildSorcererFontOfMagicFacts, CharacterSheetIssue> {
  const facts = characterBuildSorcererFontOfMagicFacts({
    build: sheet.build,
    unitLibrary,
  });
  /* v8 ignore start -- @preserve -- Malformed build/catalog correlation: Font of Magic facts cannot be projected from the retained build. */
  if (Result.isFailure(facts)) {
    return characterSheetIssue(facts.failure.message);
  }
  /* v8 ignore stop -- @preserve */
  return facts.success === undefined
    ? characterSheetIssue(
        "Font of Magic exchange requires the Sorcerer Font of Magic feature.",
      )
    : Result.succeed(facts.success);
}
