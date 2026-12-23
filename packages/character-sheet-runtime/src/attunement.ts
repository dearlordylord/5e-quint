// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.ATTUNEMENT BATTLE.ITEM.WORN_ITEM_BENEFITS
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.worn-ability-score
import {
  characterBuildAttunementIssueMessage,
  characterBuildAttunementIssues,
  equipmentIsAttunedToItem,
  equipmentWithAttunements,
  equipmentWithoutAttunement,
  type CharacterBuildProjection,
  type CharacterItemAttunement,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

import { characterSheetWithEquipment } from "./equipment-loadout.ts";
import {
  characterSheetHitPointsUnderNormalMaximum,
  characterSheetNormalHitPointMaximum,
} from "./hit-points.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetIssue,
  type SheetBuildHistory,
} from "./sheet-types.ts";

/**
 * What a Short Rest focused on one magic item does. SRD 5.2.1 equipment.md
 * "Attune during a Short Rest" and "Ending Attunement": "You can also
 * voluntarily end Attunement by spending another Short Rest focused on the item
 * unless the item is cursed." The table answers for what the sheet can't see:
 * physical contact with the item, and that this isn't the Short Rest that
 * learned its properties.
 */
export type CharacterSheetAttunementFocus = {
  readonly kind: "attune" | "endAttunement";
  readonly item: CharacterItemAttunement;
};

export function characterSheetAfterAttunementFocus<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly focus: CharacterSheetAttunementFocus | undefined;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, unitLibrary, focus } = input;
  if (focus === undefined) return Result.succeed(sheet);
  if (focus.kind === "endAttunement")
    return endCharacterSheetAttunement({
      sheet,
      unitLibrary,
      item: focus.item,
    });
  const { equipment } = sheet.build;
  const attuned = equipmentWithAttunements(equipment, [
    ...(equipment.attunements ?? []),
    focus.item,
  ]);
  const issues = characterBuildAttunementIssues({
    build: sheet.build,
    equipment: attuned,
    unitLibrary,
  });
  return issues.length === 0
    ? characterSheetAfterEquipmentChange({
        sheet,
        unitLibrary,
        equipment: attuned,
      })
    : characterSheetIssue(
        issues.map(characterBuildAttunementIssueMessage).join(" "),
      );
}

/**
 * End an Attunement outside a rest. SRD 5.2.1 equipment.md "Ending Attunement":
 * it ends "if the item has been more than 100 feet away for at least 24 hours"
 * or "if another creature attunes to the item", which the table decides. A
 * character who wants to end one spends a Short Rest; death ends them all.
 */
export function endCharacterSheetAttunement<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly item: CharacterItemAttunement;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, unitLibrary, item } = input;
  const { equipment } = sheet.build;
  return equipmentIsAttunedToItem(equipment, item)
    ? characterSheetAfterEquipmentChange({
        sheet,
        unitLibrary,
        equipment: equipmentWithoutAttunement(equipment, item),
      })
    : characterSheetIssue(
        "Ending Attunement requires an item the character is attuned to.",
      );
}

/**
 * SRD 5.2.1 equipment.md "Ending Attunement": "Your Attunement to an item ends
 * [...] if you die". A revived character "is no longer attuned to them"
 * (rules-glossary.md "Dead").
 */
export function characterSheetWithoutAttunementsIfDead<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { sheet, unitLibrary } = input;
  return sheet.build.equipment.attunements !== undefined &&
    sheet.hitPoints.tag === "zero" &&
    sheet.hitPoints.lifecycle.tag === "dead"
    ? characterSheetAfterEquipmentChange({
        sheet,
        unitLibrary,
        equipment: equipmentWithAttunements(sheet.build.equipment, []),
      })
    : Result.succeed(sheet);
}

/**
 * The sheet once the items its character wears or is attuned to change. An
 * item that sets Constitution moves the Hit Point maximum: current Hit Points
 * come down to a lower one, and don't rise with a higher one (ASSUMPTIONS.md
 * A117). The equipment has passed its own checks.
 */
export function characterSheetAfterEquipmentChange<
  History extends SheetBuildHistory,
>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly equipment: CharacterBuildProjection["equipment"];
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { unitLibrary, equipment } = input;
  const sheet = characterSheetWithEquipment(input.sheet, equipment);
  return Result.flatMap(
    characterSheetNormalHitPointMaximum({ sheet, unitLibrary }),
    (normalMaximum) =>
      characterSheetWithoutAttunementsIfDead({
        sheet: {
          ...sheet,
          ...characterSheetHitPointsUnderNormalMaximum(sheet, normalMaximum),
        },
        unitLibrary,
      }),
  );
}
