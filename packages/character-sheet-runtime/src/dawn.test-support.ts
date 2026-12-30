// A Character Sheet with magic items on the day before a dawn.
import {
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  DawnOccurrenceIdSchema,
} from "@dnd/character-creation-runtime";
import {
  equipmentWithSpentWeaponDawnUses,
  type CharacterMagicItemGift,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Schema } from "effect";

import { equipmentItemIdForTest } from "../../character-creation-runtime/src/magic-item.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { characterSheetWithEquipment } from "./equipment-loadout.ts";
import { giveCharacterSheetMagicItem } from "./magic-item-gift.ts";
import type { CharacterSheet } from "./sheet-types.ts";
import {
  Hp,
  characterSheetId,
  createFreshCharacterSheet,
  requireSuccess,
  unitLibrary,
} from "./test-support.test-support.ts";

export const JAVELIN = equipmentItemIdForTest(
  "main",
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
export const catalogItem = (
  definitionId: string,
  magicVariantId: string,
): CharacterMagicItemGift => ({
  kind: "catalogItem",
  unitId: requireSuccess(characterEquipmentItemUnitId(definitionId)),
  magicVariantId: requireSuccess(
    characterEquipmentMagicVariantId(magicVariantId),
  ),
});
export const javelin = catalogItem(
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
export const dawn = (day: number) => ({
  origin: "localDawn" as const,
  occurrenceId: Schema.decodeUnknownSync(DawnOccurrenceIdSchema)(`dawn:${day}`),
});

export function sheetWith(...gifts: readonly CharacterMagicItemGift[]) {
  const fresh: CharacterSheet = requireSuccess(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:dawn"),
      build: buildFor("wizard", 1),
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
  return gifts.reduce<CharacterSheet>(
    (sheet, gift) =>
      requireSuccess(giveCharacterSheetMagicItem({ sheet, unitLibrary, gift }))
        .sheet,
    fresh,
  );
}

/** The sheet once this many of its javelins have thrown their bolt. */
export const withBoltsSpent = (sheet: CharacterSheet, copies: number) =>
  characterSheetWithEquipment(
    sheet,
    equipmentWithSpentWeaponDawnUses(sheet.build.equipment, JAVELIN, copies),
  );
