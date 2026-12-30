// KERNEL-COVERAGE: runtime-owner SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: runtime-owner magic-item.thrown-weapon-bolt
import {
  characterBuildEquipmentIssueMessage,
  characterBuildWeaponDawnUseIssueMessage,
  ownedItemChargePoolDefinition,
  type CharacterBuildOwnedItemInstance,
  type UnitCatalog,
  type WeaponWithDawnUse,
  weaponsWithDawnUse,
} from "@dnd/character-creation-runtime/consumer-protocol";
import type { FilledHoleValue } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Match, Option, Result } from "effect";

import {
  applyCharacterSheetOwnedItemDawnRecharge,
  discoverCharacterSheetOwnedItemDawnRecharge,
  type CharacterSheetOwnedItemDawnRechargeHole,
  type CharacterSheetOwnedItemDawnRechargeIssue,
  type CheckedDawnOccurrence,
} from "./owned-item-dawn-recharge.ts";
import {
  characterSheetIssue,
  type CharacterSheet,
  type CharacterSheetIssue,
  type SheetBuildHistory,
} from "./sheet-types.ts";
import {
  applyCharacterSheetWeaponDawnReset,
  type CharacterSheetWeaponDawnResetIssue,
} from "./weapon-dawn-reset.ts";

type RechargedItem =
  | Pick<
      CharacterBuildOwnedItemInstance,
      "instanceId" | "definitionId" | "remaining"
    >
  /** A weapon whose use returned, with how many copies have it now. */
  | WeaponWithDawnUse;

export type CharacterSheetDawnResult<History extends SheetBuildHistory> =
  | {
      readonly tag: "resolved";
      readonly sheet: CharacterSheet<History>;
      /** The items the dawn recharged, with the charges they now have. */
      readonly recharged: readonly RechargedItem[];
    }
  | {
      /** The charge rolls still missing. Nothing has changed yet. */
      readonly tag: "needsHoles";
      readonly holes: readonly [
        CharacterSheetOwnedItemDawnRechargeHole,
        ...CharacterSheetOwnedItemDawnRechargeHole[],
      ];
    };

/**
 * One dawn for a character: every owned item that regains charges "daily at
 * dawn" (SRD 5.2.1 magic-items.md "Wand of Magic Missiles") regains the charges
 * the table rolls for it, up to its maximum. A magic weapon that "can't be used
 * again until the next dawn" ("Javelin of Lightning") gets its use back without a
 * roll. It asks for all the rolls first and changes the sheet once it has them. A
 * dawn that already counted for one of the items is refused whole, so the table
 * learns that it named an old dawn. The table says when dawn comes; passing
 * calendar time or a Long Rest doesn't.
 */
export function characterSheetAtDawn<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly occurrence: CheckedDawnOccurrence;
  readonly fills: readonly FilledHoleValue[];
}): Result.Result<CharacterSheetDawnResult<History>, CharacterSheetIssue> {
  const { unitLibrary, occurrence, fills } = input;
  const weaponsReady = sheetWithWeaponUsesReturned(input);
  if (Result.isFailure(weaponsReady)) return Result.fail(weaponsReady.failure);
  const discovered = rechargingItems(input);
  if (Result.isFailure(discovered)) return Result.fail(discovered.failure);
  const recharging = discovered.success;
  const wrongFill = wrongFillMessage(
    fills,
    recharging.map(({ hole }) => hole),
  );
  if (wrongFill !== undefined) return characterSheetIssue(wrongFill);
  const [firstMissing, ...otherMissing] = recharging
    .map(({ hole }) => hole)
    .filter((hole) => !fills.some((fill) => fill.holeId === hole.holeId));
  if (firstMissing !== undefined)
    return Result.succeed({
      tag: "needsHoles",
      holes: [firstMissing, ...otherMissing],
    });

  let sheet = weaponsReady.success;
  for (const { instanceId, hole } of recharging) {
    const fill = fills.find(({ holeId }) => holeId === hole.holeId);
    const recharged = applyCharacterSheetOwnedItemDawnRecharge({
      sheet,
      unitLibrary,
      instanceId,
      occurrence,
      ...(fill === undefined ? {} : { fill }),
    });
    if (Result.isFailure(recharged)) return dawnIssue(recharged.failure);
    sheet = recharged.success;
  }
  return Result.succeed({
    tag: "resolved",
    sheet,
    recharged: [
      ...itemsRechargedAtDawn({ sheet, unitLibrary }).map(
        ({ instanceId, definitionId, remaining }) => ({
          instanceId,
          definitionId,
          remaining,
        }),
      ),
      ...weaponsWithDawnUse({ equipment: sheet.build.equipment, unitLibrary }),
    ],
  });
}

function sheetWithWeaponUsesReturned<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly occurrence: CheckedDawnOccurrence;
}): Result.Result<CharacterSheet<History>, CharacterSheetIssue> {
  const { unitLibrary, occurrence } = input;
  let { sheet } = input;
  const { equipment } = sheet.build;
  for (const { itemId } of weaponsWithDawnUse({ equipment, unitLibrary })) {
    const returned = applyCharacterSheetWeaponDawnReset({
      sheet,
      unitLibrary,
      itemId,
      occurrence,
    });
    if (Result.isFailure(returned)) return weaponDawnIssue(returned.failure);
    sheet = returned.success;
  }
  return Result.succeed(sheet);
}

type RechargingItem = {
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
  readonly hole: CharacterSheetOwnedItemDawnRechargeHole;
};

/** The items that regain charges, each with the roll it asks for. */
function rechargingItems(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
  readonly occurrence: CheckedDawnOccurrence;
}): Result.Result<readonly RechargingItem[], CharacterSheetIssue> {
  const recharging: RechargingItem[] = [];
  for (const { instanceId } of itemsRechargedAtDawn(input)) {
    const found = discoverCharacterSheetOwnedItemDawnRecharge({
      ...input,
      instanceId,
    });
    if (Result.isFailure(found)) return dawnIssue(found.failure);
    recharging.push({ instanceId, hole: found.success.hole });
  }
  return Result.succeed(recharging);
}

/** Why these fills don't answer the dawn's rolls once each, if they don't. */
function wrongFillMessage(
  fills: readonly FilledHoleValue[],
  holes: readonly CharacterSheetOwnedItemDawnRechargeHole[],
): string | undefined {
  const unasked = fills.find(
    (fill) => !holes.some(({ holeId }) => holeId === fill.holeId),
  );
  if (unasked !== undefined)
    return `This dawn doesn't ask for the roll ${unasked.holeId}.`;
  const repeated = fills.find(
    (fill, at) => fills.findIndex(({ holeId }) => holeId === fill.holeId) < at,
  );
  return repeated === undefined
    ? undefined
    : `This dawn has two answers to the roll ${repeated.holeId}.`;
}

function itemsRechargedAtDawn(input: {
  readonly sheet: CharacterSheet<SheetBuildHistory>;
  readonly unitLibrary: UnitCatalog;
}): readonly CharacterBuildOwnedItemInstance[] {
  return input.sheet.build.equipment.owned.flatMap((item) => {
    if (item.kind !== "itemInstance") return [];
    const unit = Option.getOrUndefined(
      input.unitLibrary.getUnit(item.definitionId),
    );
    const pool =
      unit === undefined
        ? undefined
        : ownedItemChargePoolDefinition(unit)?.mechanics.pool;
    return pool?.recharge?.kind === "dawn" ? [item] : [];
  });
}

const alreadyRecharged = (dawn: string, item: string): string =>
  `Dawn ${dawn} has already recharged ${item}.`;
const cannotRecharge = (reason: string): string =>
  `This dawn can't recharge the item: ${reason}.`;

function dawnIssue(
  issue: CharacterSheetOwnedItemDawnRechargeIssue,
): Result.Result<never, CharacterSheetIssue> {
  return characterSheetIssue(
    Match.value(issue).pipe(
      Match.when(
        { tag: "ownedItemDawnOccurrenceConsumed" },
        ({ instanceId, occurrenceId }) =>
          alreadyRecharged(occurrenceId, instanceId),
      ),
      Match.when(
        { tag: "invalidOwnedItemDawnRechargeRoll" },
        ({ reason }) => `A dawn charge roll is invalid: ${reason}`,
      ),
      Match.when(
        { tag: "invalidOwnedItemDawnRechargeFill" },
        ({ expectedHoleId }) => `This dawn needs the roll ${expectedHoleId}.`,
      ),
      Match.whenOr(
        { tag: "invalidOwnedItemDawnOccurrence" },
        { tag: "ownedItemInstanceMissing" },
        { tag: "ownedItemDawnRechargeUnsupported" },
        { tag: "ownedItemDawnPoolMismatch" },
        ({ tag }) => cannotRecharge(tag),
      ),
      Match.orElse(characterBuildEquipmentIssueMessage),
    ),
  );
}

function weaponDawnIssue(
  issue: CharacterSheetWeaponDawnResetIssue,
): Result.Result<never, CharacterSheetIssue> {
  return characterSheetIssue(
    Match.value(issue).pipe(
      Match.when(
        { tag: "weaponDawnOccurrenceConsumed" },
        ({ itemId, occurrenceId }) => alreadyRecharged(occurrenceId, itemId),
      ),
      Match.when({ tag: "invalidWeaponDawnOccurrence" }, ({ tag }) =>
        cannotRecharge(tag),
      ),
      Match.orElse(characterBuildWeaponDawnUseIssueMessage),
    ),
  );
}
