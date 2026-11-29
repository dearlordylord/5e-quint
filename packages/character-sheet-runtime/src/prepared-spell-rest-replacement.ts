// UNIT-PROFILE-COVERAGE: runtime-owner character-sheet.prepared-spell-rest-replacement
// KERNEL-COVERAGE: runtime-owner SHEET.SPELL_ACCESS.SHORT_REST_PREPARED_REPLACEMENT
import {
  replaceCharacterBuildPreparedSpell,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

import { isSpellcastingBuild } from "./character-build-shape.ts";
import { isCharacterSheetWithSpellSlots } from "./spell-slots.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type SheetBuildHistory,
  type CharacterSheetIssue,
  type CharacterSheetPreparedSpellRestReplacement,
} from "./sheet-types.ts";

export function characterSheetWithPreparedSpellRestReplacement<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly replacement: CharacterSheetPreparedSpellRestReplacement | undefined;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, replacement, unitLibrary } = input;
  if (replacement === undefined) return Result.succeed(sheet);
  if (!isCharacterSheetWithSpellSlots(sheet)) {
    return characterSheetIssue(
      "Prepared Spell replacement requires class Spellcasting.",
    );
  }
  const updated = replaceCharacterBuildPreparedSpell({
    build: sheet.build,
    unitLibrary,
    sourceUnitId: replacement.spellcastingSourceUnitId,
    removedSpellUnitId: replacement.removedSpellUnitId,
    addedSpellUnitId: replacement.addedSpellUnitId,
  });
  if (Result.isFailure(updated))
    return characterSheetIssue(updated.failure.message);
  if (!isSpellcastingBuild(updated.success)) {
    return characterSheetIssue(
      "Prepared Spell replacement requires class Spellcasting.",
    );
  }
  return Result.succeed({ ...sheet, build: updated.success });
}
