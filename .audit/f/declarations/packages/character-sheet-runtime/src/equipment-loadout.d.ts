import {
  type CharacterBuildEquipmentLoadoutIssue,
  type CharacterBuildProjection,
  type CharacterBuildLoadout,
  type CharacterEquipmentItemId,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { Result } from "effect";
export type CharacterSheetEquipmentLoadoutPatch = {
  readonly heldItem?: NonNullable<CharacterBuildLoadout["heldItem"]> | null;
  readonly armor?: CharacterEquipmentItemId<"armor"> | null;
  readonly shield?: CharacterEquipmentItemId<"shield"> | null;
  readonly weapon?: NonNullable<CharacterBuildLoadout["weapon"]> | null;
  readonly offHandWeapon?: {
    readonly itemId: CharacterEquipmentItemId<"off">;
  } | null;
};
export type CharacterSheetEquipmentLoadoutIssue =
  | {
      readonly tag: "emptyEquipmentLoadoutPatch";
    }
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
export declare function setCharacterSheetEquipmentLoadout(input: {
  readonly build: Pick<
    CharacterBuildProjection,
    "progression" | "proficiencyChoices" | "equipment"
  >;
  readonly patch: CharacterSheetEquipmentLoadoutPatch;
  readonly unitLibrary: UnitCatalog;
}): Result.Result<CharacterBuildLoadout, CharacterSheetEquipmentLoadoutIssues>;
export declare function characterSheetEquipmentLoadoutIssueMessage(
  issue: CharacterSheetEquipmentLoadoutIssue,
): string;
