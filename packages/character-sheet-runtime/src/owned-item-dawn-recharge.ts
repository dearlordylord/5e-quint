import {
  applyOwnedItemDawnRecharge,
  discoverOwnedItemDawnRecharge,
  type CharacterBuildOwnedItemInstance,
  type CheckedDawnOccurrence,
  type UnitCatalog,
} from "@dnd/character-creation-runtime/consumer-protocol";
import {
  holeId,
  holeInstanceKey,
  type FilledHoleValue,
  type RuntimeHole,
} from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result } from "effect";

import type { CharacterSheet, SheetBuildHistory } from "./sheet-types.ts";
import { isCharacterSheetWithSpellSlots } from "./spell-slots.ts";

export type { CheckedDawnOccurrence } from "@dnd/character-creation-runtime/consumer-protocol";

export type CharacterSheetOwnedItemDawnRechargeInput<
  History extends SheetBuildHistory,
> = {
  readonly sheet: CharacterSheet<History>;
  readonly unitLibrary: UnitCatalog;
  readonly instanceId: CharacterBuildOwnedItemInstance["instanceId"];
  readonly occurrence: CheckedDawnOccurrence;
};

type DawnRechargeRoll = Result.Result.Success<
  ReturnType<typeof discoverOwnedItemDawnRecharge>
>;

export type CharacterSheetOwnedItemDawnRechargeHole = Extract<
  RuntimeHole,
  { readonly kind: "rolledDice" }
> & {
  readonly expr: DawnRechargeRoll["expr"];
};

export type CharacterSheetOwnedItemDawnRechargeIssue =
  | Result.Result.Failure<ReturnType<typeof applyOwnedItemDawnRecharge>>
  | {
      readonly tag: "invalidOwnedItemDawnRechargeFill";
      readonly expectedHoleId: RuntimeHole["holeId"];
    };

export function discoverCharacterSheetOwnedItemDawnRecharge<
  History extends SheetBuildHistory,
>(input: CharacterSheetOwnedItemDawnRechargeInput<History>) {
  const { sheet, instanceId, occurrence, unitLibrary } = input;
  return Result.map(
    discoverOwnedItemDawnRecharge({
      equipment: sheet.build.equipment,
      unitLibrary,
      instanceId,
      occurrence,
    }),
    ({ poolId, expr }) => {
      const key = JSON.stringify([
        "character-sheet:owned-item-dawn-recharge",
        sheet.characterId,
        instanceId,
        poolId,
        occurrence.occurrenceId,
        expr.dice,
        expr.dieSize,
      ]);
      const hole: CharacterSheetOwnedItemDawnRechargeHole = {
        kind: "rolledDice",
        holeId: holeId(key),
        holeInstanceKey: holeInstanceKey(key),
        label: "Dawn charge recovery",
        expr,
      };
      return { poolId, hole };
    },
  );
}

export function applyCharacterSheetOwnedItemDawnRecharge<
  History extends SheetBuildHistory,
>(
  input: CharacterSheetOwnedItemDawnRechargeInput<History> & {
    readonly fill?: FilledHoleValue;
  },
): Result.Result<
  CharacterSheet<History>,
  CharacterSheetOwnedItemDawnRechargeIssue
> {
  const { sheet, instanceId, occurrence, unitLibrary, fill } = input;
  const discovery = discoverCharacterSheetOwnedItemDawnRecharge(input);
  if (Result.isFailure(discovery)) return Result.fail(discovery.failure);

  const { poolId, hole } = discovery.success;
  if (fill?.kind !== hole.kind || fill.holeId !== hole.holeId) {
    return Result.fail({
      tag: "invalidOwnedItemDawnRechargeFill",
      expectedHoleId: hole.holeId,
    });
  }

  return Result.map(
    applyOwnedItemDawnRecharge({
      equipment: sheet.build.equipment,
      unitLibrary,
      instanceId,
      occurrence,
      poolId,
      rolls: fill.value,
    }),
    ({ owned }) => {
      const equipment = { ...sheet.build.equipment, owned };
      return isCharacterSheetWithSpellSlots(sheet)
        ? { ...sheet, build: { ...sheet.build, equipment } }
        : { ...sheet, build: { ...sheet.build, equipment } };
    },
  );
}
