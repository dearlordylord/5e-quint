import {
  characterBuildEquipmentLoadoutIssueMessage,
  validateCharacterBuildEquipmentLoadout,
  type CharacterBuildEquipmentLoadoutIssue,
  type CharacterBuildProjection,
  type CharacterBuildLoadout,
  type CharacterEquipmentItemId,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";

import type { CharacterSheet, SheetBuildHistory } from "./sheet-types.ts";
import { isCharacterSheetWithSpellSlots } from "./spell-slots.ts";

/** The sheet with this equipment; its build and spell state stay paired. */
export function characterSheetWithEquipment<History extends SheetBuildHistory>(
  sheet: CharacterSheet<History>,
  equipment: CharacterBuildProjection["equipment"],
): CharacterSheet<History> {
  return isCharacterSheetWithSpellSlots(sheet)
    ? { ...sheet, build: { ...sheet.build, equipment } }
    : { ...sheet, build: { ...sheet.build, equipment } };
}

export type CharacterSheetEquipmentLoadoutPatch = {
  readonly heldItem?: NonNullable<CharacterBuildLoadout["heldItem"]> | null;
  readonly armor?: CharacterEquipmentItemId<"armor"> | null;
  readonly shield?: CharacterEquipmentItemId<"shield"> | null;
  readonly weapon?: NonNullable<CharacterBuildLoadout["weapon"]> | null;
  readonly offHandWeapon?: {
    readonly itemId: CharacterEquipmentItemId<"off">;
  } | null;
  /** Every item the character now wears, not only the ones it puts on. */
  readonly wornItems?: NonNullable<CharacterBuildLoadout["wornItems"]> | null;
};

export type CharacterSheetEquipmentLoadoutIssue =
  | { readonly tag: "emptyEquipmentLoadoutPatch" }
  | CharacterBuildEquipmentLoadoutIssue;

export type CharacterSheetEquipmentLoadoutIssues = readonly [
  CharacterSheetEquipmentLoadoutIssue,
  ...CharacterSheetEquipmentLoadoutIssue[],
];

/**
 * Apply a session-owned equipment patch after validating all selected items
 * against the build's owned inventory, the installed catalog, and the
 * character's armor training. No state is changed when any independent check
 * fails.
 */
export function setCharacterSheetEquipmentLoadout(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "progression" | "proficiencyChoices" | "equipment"
  >;
  readonly patch: CharacterSheetEquipmentLoadoutPatch;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBuildLoadout, CharacterSheetEquipmentLoadoutIssues> {
  const patchKeys = Object.keys(input.patch);
  if (patchKeys.length === 0) {
    return Result.fail([{ tag: "emptyEquipmentLoadoutPatch" }]);
  }

  const loadout = mergeEquipmentLoadout(
    input.build.equipment.loadout,
    input.patch,
  );
  return Result.map(
    validateCharacterBuildEquipmentLoadout({
      build: input.build,
      equipment: { owned: input.build.equipment.owned, loadout },
      unitLibrary: input.unitLibrary,
    }),
    () => loadout,
  );
}

export function characterSheetEquipmentLoadoutIssueMessage(
  issue: CharacterSheetEquipmentLoadoutIssue,
): string {
  return issue.tag === "emptyEquipmentLoadoutPatch"
    ? "Equipment loadout operation must change at least one slot."
    : characterBuildEquipmentLoadoutIssueMessage(issue);
}

function mergeEquipmentLoadout(
  current: CharacterBuildLoadout,
  patch: CharacterSheetEquipmentLoadoutPatch,
): CharacterBuildLoadout {
  const next = {
    heldItem: mergeEquipmentLoadoutField(
      current.heldItem,
      patch.heldItem,
      Object.prototype.hasOwnProperty.call(patch, "heldItem"),
    ),
    armor: mergeEquipmentLoadoutField(
      current.armor,
      patch.armor,
      Object.prototype.hasOwnProperty.call(patch, "armor"),
    ),
    shield: mergeEquipmentLoadoutField(
      current.shield,
      patch.shield,
      Object.prototype.hasOwnProperty.call(patch, "shield"),
    ),
    weapon: mergeEquipmentLoadoutField(
      current.weapon,
      patch.weapon,
      Object.prototype.hasOwnProperty.call(patch, "weapon"),
    ),
    offHandWeapon: mergeEquipmentLoadoutField(
      current.offHandWeapon,
      patch.offHandWeapon,
      Object.prototype.hasOwnProperty.call(patch, "offHandWeapon"),
    ),
    wornItems: mergeEquipmentLoadoutField(
      current.wornItems,
      patch.wornItems,
      Object.prototype.hasOwnProperty.call(patch, "wornItems"),
    ),
  };
  return {
    ...(next.heldItem === undefined ? {} : { heldItem: next.heldItem }),
    ...(next.armor === undefined ? {} : { armor: next.armor }),
    ...(next.shield === undefined ? {} : { shield: next.shield }),
    ...(next.weapon === undefined ? {} : { weapon: next.weapon }),
    ...(next.offHandWeapon === undefined
      ? {}
      : { offHandWeapon: next.offHandWeapon }),
    ...(next.wornItems === undefined ? {} : { wornItems: next.wornItems }),
  };
}

function mergeEquipmentLoadoutField<Value>(
  currentValue: Value | undefined,
  patchValue: Value | null | undefined,
  patchHasField: boolean,
): Value | undefined {
  if (!patchHasField || patchValue === undefined) return currentValue;
  return patchValue === null ? undefined : patchValue;
}
