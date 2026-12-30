import {
  characterBuildEquipmentIssueMessage,
  ownedItemChargePoolDefinition,
  type CharacterBuildOwnedItemInstance,
  type UnitCatalog,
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

type RechargedItem = Pick<
  CharacterBuildOwnedItemInstance,
  "instanceId" | "definitionId" | "remaining"
>;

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
 * the table rolls for it, up to its maximum. It asks for all the rolls first and
 * changes the sheet once it has them. The table says when dawn comes; passing
 * calendar time or a Long Rest doesn't.
 */
export function characterSheetAtDawn<History extends SheetBuildHistory>(input: {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly occurrence: CheckedDawnOccurrence;
  readonly fills: readonly FilledHoleValue[];
}): Result.Result<CharacterSheetDawnResult<History>, CharacterSheetIssue> {
  const { unitLibrary, occurrence, fills } = input;
  const recharging: {
    readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
    readonly hole: CharacterSheetOwnedItemDawnRechargeHole;
  }[] = [];
  for (const { instanceId } of itemsRechargedAtDawn(input)) {
    const found = discoverCharacterSheetOwnedItemDawnRecharge({
      ...input,
      instanceId,
    });
    if (Result.isFailure(found)) return dawnIssue(found.failure);
    recharging.push({ instanceId, hole: found.success.hole });
  }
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

  let { sheet } = input;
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
    recharged: itemsRechargedAtDawn({ sheet, unitLibrary }).map(
      ({ instanceId, definitionId, remaining }) => ({
        instanceId,
        definitionId,
        remaining,
      }),
    ),
  });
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

function dawnIssue(
  issue: CharacterSheetOwnedItemDawnRechargeIssue,
): Result.Result<never, CharacterSheetIssue> {
  return characterSheetIssue(
    Match.value(issue).pipe(
      Match.when(
        { tag: "ownedItemDawnOccurrenceConsumed" },
        ({ instanceId, occurrenceId }) =>
          `Dawn ${occurrenceId} has already recharged ${instanceId}.`,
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
        ({ tag }) => `This dawn can't recharge the item: ${tag}.`,
      ),
      Match.orElse(characterBuildEquipmentIssueMessage),
    ),
  );
}
