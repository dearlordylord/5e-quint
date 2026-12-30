// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
import {
  equipmentAfterWeaponDawn,
  type CharacterEquipmentItemId,
  type CheckedDawnOccurrence,
  type UnitCatalog,
  type WeaponDawnResetIssue,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

import { characterSheetWithEquipment } from "./equipment-loadout.ts";
import type { CharacterSheet, SheetBuildHistory } from "./sheet-types.ts";

export type CharacterSheetWeaponDawnResetIssue = WeaponDawnResetIssue;

/**
 * An identified dawn gives every copy of an owned magic weapon its use back.
 * SRD 5.2.1 magic-items.md "Javelin of Lightning": "This property can't be used
 * again until the next dawn." No die is rolled for it.
 */
export function applyCharacterSheetWeaponDawnReset<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly itemId: CharacterEquipmentItemId;
  readonly occurrence: CheckedDawnOccurrence;
}): Result.Result<CharacterSheet<History>, CharacterSheetWeaponDawnResetIssue> {
  const { sheet, ...dawn } = input;
  return Result.map(
    equipmentAfterWeaponDawn({ ...dawn, equipment: sheet.build.equipment }),
    (equipment) => characterSheetWithEquipment(sheet, equipment),
  );
}
