import {
  characterEquipmentItemId,
  parseCharacterEquipmentItemId,
  type CharacterEquipmentItemId,
} from "@dnd/character-creation-runtime";
import {
  characterSheetAfterEquipmentChange,
  characterSheetEquipmentLoadoutIssueMessage,
  setCharacterSheetEquipmentLoadout,
  type CharacterSheetEquipmentLoadoutIssue,
  type CharacterSheetEquipmentLoadoutPatch,
  type CharacterSheetId,
} from "@dnd/character-sheet-runtime";
import type { HeldOwnedItem, WeaponGrip } from "@dnd/shared/types";
import { Match, Result } from "effect";

import type { McpPlaySessionRoot } from "./composition-root.ts";
import type { ApplyCharacterSessionOperationToolInput } from "./character-session-operation-tool-input.ts";
import type { CharacterToolResult } from "./character-tools.ts";
import type { AvailableCharacterSession } from "./session-store.ts";
import { errorContent } from "./tool-content.ts";
import { availableSessionWithRitual } from "./character-session-registry.ts";

type EquipmentLoadoutPatchInput = {
  readonly heldItem?: HeldOwnedItem | null;
  readonly armor?: string | null;
  readonly shield?: string | null;
  readonly weapon?: {
    readonly itemId: string;
    readonly grip: WeaponGrip;
  } | null;
  readonly offHandWeapon?: { readonly itemId: string } | null;
  readonly wornItems?: CharacterSheetEquipmentLoadoutPatch["wornItems"];
};

type EquipmentLoadoutOperationIssue =
  | {
      readonly tag: "equipmentItemReferenceInvalid";
      readonly slot: "armor" | "shield" | "main" | "off";
      readonly itemId: string;
    }
  | {
      readonly tag: "equipmentItemReferenceSlotMismatch";
      readonly slot: "armor" | "shield" | "main" | "off";
      readonly itemId: string;
    };

type CommitAvailableCharacterSheetOperation = (
  root: McpPlaySessionRoot,
  input: {
    readonly characterId: CharacterSheetId;
    readonly sheet: AvailableCharacterSession;
  },
) => CharacterToolResult;

export function applySetEquipmentLoadoutOperation(
  root: McpPlaySessionRoot,
  input: {
    readonly characterId: CharacterSheetId;
    readonly session: AvailableCharacterSession;
    readonly operation: Extract<
      ApplyCharacterSessionOperationToolInput["operation"],
      { readonly kind: "setEquipmentLoadout" }
    >;
  },
  commit: CommitAvailableCharacterSheetOperation,
): CharacterToolResult {
  const patch = parseEquipmentLoadoutPatch(input.operation.loadout);
  if (Result.isFailure(patch)) {
    return characterSessionEquipmentOperationInvalid(
      input.characterId,
      patch.failure,
    );
  }
  const loadout = setCharacterSheetEquipmentLoadout({
    build: input.session.build,
    patch: patch.success,
    unitLibrary: root.unitLibrary,
  });
  if (Result.isFailure(loadout)) {
    return characterSessionEquipmentOperationInvalid(
      input.characterId,
      loadout.failure,
    );
  }
  const sheet = characterSheetAfterEquipmentChange({
    sheet: input.session,
    unitLibrary: root.unitLibrary,
    equipment: {
      ...input.session.build.equipment,
      loadout: loadout.success,
    },
  });
  /* v8 ignore start -- @preserve -- Malformed session/catalog correlation: a sheet whose loadout was just admitted must still yield its Hit Point maximum. */
  if (Result.isFailure(sheet))
    return errorContent("Character session operation failed.", {
      code: "CHARACTER_SESSION_OPERATION_INVALID",
      characterId: input.characterId,
      message: sheet.failure.message,
    });
  /* v8 ignore stop -- @preserve */
  return commit(root, {
    characterId: input.characterId,
    sheet: availableSessionWithRitual(input.session, sheet.success),
  });
}

function parseEquipmentLoadoutPatch(
  input: EquipmentLoadoutPatchInput,
): Result.Result<
  CharacterSheetEquipmentLoadoutPatch,
  readonly [EquipmentLoadoutOperationIssue, ...EquipmentLoadoutOperationIssue[]]
> {
  const issues: EquipmentLoadoutOperationIssue[] = [];
  const armor = parseEquipmentLoadoutItemId(input.armor, "armor", issues);
  const shield = parseEquipmentLoadoutItemId(input.shield, "shield", issues);
  const weaponItemId = parseEquipmentLoadoutItemId(
    input.weapon?.itemId,
    "main",
    issues,
  );
  const weapon =
    input.weapon == null || weaponItemId === undefined
      ? undefined
      : { itemId: weaponItemId, grip: input.weapon.grip };
  const offHandWeaponItemId = parseEquipmentLoadoutItemId(
    input.offHandWeapon?.itemId,
    "off",
    issues,
  );
  if (issues.length > 0) {
    return Result.fail([issues[0], ...issues.slice(1)]);
  }

  const patch: CharacterSheetEquipmentLoadoutPatch = {
    ...equipmentLoadoutPatchProperty(
      "heldItem",
      Object.prototype.hasOwnProperty.call(input, "heldItem"),
      input.heldItem,
    ),
    ...equipmentLoadoutPatchProperty(
      "armor",
      Object.prototype.hasOwnProperty.call(input, "armor"),
      equipmentLoadoutPatchValue(input.armor, armor, (itemId) => itemId),
    ),
    ...equipmentLoadoutPatchProperty(
      "shield",
      Object.prototype.hasOwnProperty.call(input, "shield"),
      equipmentLoadoutPatchValue(input.shield, shield, (itemId) => itemId),
    ),
    ...equipmentLoadoutPatchProperty(
      "weapon",
      Object.prototype.hasOwnProperty.call(input, "weapon"),
      equipmentLoadoutPatchValue(input.weapon, weapon, (held) => held),
    ),
    ...equipmentLoadoutPatchProperty(
      "offHandWeapon",
      Object.prototype.hasOwnProperty.call(input, "offHandWeapon"),
      equipmentLoadoutPatchValue(
        input.offHandWeapon,
        offHandWeaponItemId,
        (itemId) => ({ itemId }),
      ),
    ),
    ...equipmentLoadoutPatchProperty(
      "wornItems",
      Object.prototype.hasOwnProperty.call(input, "wornItems"),
      input.wornItems,
    ),
  };
  return Result.succeed(patch);
}

function equipmentLoadoutPatchValue<Value, Parsed>(
  rawValue: unknown,
  parsedValue: Parsed | undefined,
  map: (parsedValue: Parsed) => Value,
): Value | null | undefined {
  if (rawValue === null) return null;
  return parsedValue === undefined ? undefined : map(parsedValue);
}

function equipmentLoadoutPatchProperty<
  Key extends keyof CharacterSheetEquipmentLoadoutPatch,
>(
  key: Key,
  present: boolean,
  value: CharacterSheetEquipmentLoadoutPatch[Key] | undefined,
): Partial<CharacterSheetEquipmentLoadoutPatch> {
  if (!present || value === undefined) return {};
  return { [key]: value } as Partial<CharacterSheetEquipmentLoadoutPatch>;
}

function parseEquipmentLoadoutItemId<
  const Slot extends "armor" | "shield" | "main" | "off",
>(
  itemId: string | null | undefined,
  slot: Slot,
  issues: EquipmentLoadoutOperationIssue[],
): CharacterEquipmentItemId<Slot> | undefined {
  if (itemId === undefined || itemId === null) return undefined;
  const parsed = parseCharacterEquipmentItemId(itemId);
  if (Result.isFailure(parsed)) {
    issues.push({ tag: "equipmentItemReferenceInvalid", slot, itemId });
    return undefined;
  }
  const acceptedSourceSlot =
    slot === "main" || slot === "off"
      ? parsed.success.slot === "main" || parsed.success.slot === "off"
      : parsed.success.slot === slot;
  if (!acceptedSourceSlot) {
    issues.push({ tag: "equipmentItemReferenceSlotMismatch", slot, itemId });
    return undefined;
  }
  return characterEquipmentItemId({ ...parsed.success, slot });
}

function characterSessionEquipmentOperationInvalid(
  characterId: CharacterSheetId,
  failure:
    | readonly [
        EquipmentLoadoutOperationIssue,
        ...EquipmentLoadoutOperationIssue[],
      ]
    | readonly [
        CharacterSheetEquipmentLoadoutIssue,
        ...CharacterSheetEquipmentLoadoutIssue[],
      ],
) {
  const issues = failure.map((issue) =>
    "message" in issue
      ? {
          ...issue,
          message: characterSheetEquipmentLoadoutIssueMessage(issue),
        }
      : issue,
  );
  const message = issues.map(equipmentLoadoutIssueMessage).join(" ");
  return errorContent("Character session operation failed.", {
    code: "CHARACTER_SESSION_OPERATION_INVALID",
    characterId,
    message,
    issues,
  });
}

function equipmentLoadoutIssueMessage(
  issue: EquipmentLoadoutOperationIssue | CharacterSheetEquipmentLoadoutIssue,
): string {
  return Match.value(issue).pipe(
    Match.when(
      { tag: "equipmentItemReferenceInvalid" },
      (matched) => `Equipment item reference ${matched.itemId} is invalid.`,
    ),
    Match.when(
      { tag: "equipmentItemReferenceSlotMismatch" },
      (matched) =>
        `Equipment item reference ${matched.itemId} cannot fill the ${matched.slot} slot.`,
    ),
    Match.orElse(characterSheetEquipmentLoadoutIssueMessage),
  );
}
