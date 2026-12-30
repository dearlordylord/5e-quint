import {
  characterBuildEquipmentWithMagicItem,
  type CharacterItemAttunement,
  type CharacterMagicItemGift,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

import { characterSheetWithEquipment } from "./equipment-loadout.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetIssue,
  type SheetBuildHistory,
} from "./sheet-types.ts";

/**
 * Give the character a magic item that the GM decides they get. It joins what
 * the character owns; wearing it, holding it and attuning to it are steps of
 * their own.
 */
export function giveCharacterSheetMagicItem<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly gift: CharacterMagicItemGift;
}): Result.Result<
  {
    readonly sheet: CharacterSheet<History>;
    /** Names the item in a loadout and an Attunement. */
    readonly item: CharacterItemAttunement;
  },
  CharacterSheetIssue
> {
  const { sheet, unitLibrary, gift } = input;
  const given = characterBuildEquipmentWithMagicItem({
    build: sheet.build,
    unitLibrary,
    gift,
  });
  return Result.isFailure(given)
    ? characterSheetIssue(given.failure.message)
    : Result.succeed({
        sheet: characterSheetWithEquipment(sheet, given.success.equipment),
        item: given.success.item,
      });
}
