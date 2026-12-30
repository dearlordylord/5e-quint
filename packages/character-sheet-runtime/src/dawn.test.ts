import {
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  DawnOccurrenceIdSchema,
} from "@dnd/character-creation-runtime";
import {
  equipmentWithSpentWeaponDawnUses,
  type CharacterMagicItemGift,
} from "@dnd/character-creation-runtime/consumer-protocol";
import { unitId } from "@dnd/shared/game-facts";
import { DieRollResult, resourceCount } from "@dnd/shared/types";
import type { FilledHoleValue } from "@dnd/shared-algebras/runtime-hole-algebra";
import { Result, Schema } from "effect";
import { expect, test } from "vitest";

import { equipmentItemIdForTest } from "../../character-creation-runtime/src/magic-item.test-support.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { characterSheetAtDawn } from "./dawn.ts";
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

const WAND = "magic_item_wand_of_fireballs";
const STAFF = "magic_item_staff_of_healing";
const JAVELIN = equipmentItemIdForTest(
  "main",
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
const catalogItem = (
  definitionId: string,
  magicVariantId: string,
): CharacterMagicItemGift => ({
  kind: "catalogItem",
  unitId: requireSuccess(characterEquipmentItemUnitId(definitionId)),
  magicVariantId: requireSuccess(
    characterEquipmentMagicVariantId(magicVariantId),
  ),
});
const javelin = catalogItem(
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
const instance = (
  definitionId: string,
  remaining: number,
): CharacterMagicItemGift => ({
  kind: "itemInstance",
  definitionId: unitId(definitionId),
  remaining: resourceCount(remaining),
});

const dawn = (day: number) => ({
  origin: "localDawn" as const,
  occurrenceId: Schema.decodeUnknownSync(DawnOccurrenceIdSchema)(`dawn:${day}`),
});

function sheetWith(...gifts: readonly CharacterMagicItemGift[]) {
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

const atDawn = (
  sheet: CharacterSheet,
  fills: readonly FilledHoleValue[],
  day = 1,
) => characterSheetAtDawn({ sheet, unitLibrary, occurrence: dawn(day), fills });
const asked = (sheet: CharacterSheet, day = 1) => {
  const result = requireSuccess(atDawn(sheet, [], day));
  if (result.tag !== "needsHoles") throw new Error("Expected charge rolls.");
  return result.holes;
};
const passed = (result: ReturnType<typeof atDawn>) => {
  const dawned = requireSuccess(result);
  if (dawned.tag !== "resolved") throw new Error("Expected no charge rolls.");
  return dawned;
};
const rolled = (
  hole: ReturnType<typeof asked>[number],
  face: number,
): FilledHoleValue => ({
  kind: "rolledDice",
  holeId: hole.holeId,
  value: [{ results: [DieRollResult(face)] }],
});
const refusal = (result: ReturnType<typeof atDawn>) => {
  if (Result.isSuccess(result)) throw new Error("Expected a refusal.");
  return result.failure.message;
};

test("a dawn asks for every item's roll, then returns the charges up to the maximum", () => {
  const sheet = sheetWith(
    instance(WAND, 1),
    instance("potion_of_healing", 1),
    instance(STAFF, 4),
    catalogItem("weapon_dagger", "magic_item_weapon_plus_1"),
  );
  const [wand, staff, ...others] = asked(sheet);
  if (staff === undefined) throw new Error("Expected the staff's roll.");
  expect(others).toEqual([]);

  const half = requireSuccess(atDawn(sheet, [rolled(wand, 2)]));
  expect(half).toEqual({ tag: "needsHoles", holes: [staff] });

  expect(
    passed(atDawn(sheet, [rolled(staff, 6), rolled(wand, 2)])),
  ).toMatchObject({
    tag: "resolved",
    recharged: [
      { instanceId: `${WAND}:1`, definitionId: WAND, remaining: 4 },
      { instanceId: `${STAFF}:1`, definitionId: STAFF, remaining: 10 },
    ],
  });
});

test("one dawn recharges an item once, and the next one again", () => {
  const sheet = sheetWith(instance(WAND, 0));
  const [first] = asked(sheet);
  const recharged = passed(atDawn(sheet, [rolled(first, 1)])).sheet;
  expect(refusal(atDawn(recharged, [rolled(first, 1)]))).toContain("already");
  const [second] = asked(recharged, 2);
  expect(
    requireSuccess(atDawn(recharged, [rolled(second, 1)], 2)),
  ).toMatchObject({ recharged: [{ remaining: 4 }] });
});

test("a dawn refuses a roll it didn't ask for and a roll that can't be", () => {
  const sheet = sheetWith(instance(WAND, 0));
  const [hole] = asked(sheet);
  expect(refusal(atDawn(sheet, [rolled(hole, 1)], 2))).toContain(
    "doesn't ask for the roll",
  );
  expect(refusal(atDawn(sheet, [rolled(hole, 7)]))).toContain("invalid");
  expect(refusal(atDawn(sheet, [rolled(hole, 1), rolled(hole, 3)]))).toContain(
    "two answers",
  );
  expect(
    refusal(
      atDawn(sheet, [
        { kind: "savingThrowOutcome", holeId: hole.holeId, value: [] },
      ]),
    ),
  ).toContain("needs the roll");
});

test("a dawn asks a character without such items for nothing", () => {
  const sheet = sheetWith(instance("potion_of_healing", 1));
  expect(requireSuccess(atDawn(sheet, []))).toEqual({
    tag: "resolved",
    sheet,
    recharged: [],
  });
});

test("a gift the character can't own is refused", () => {
  const result = giveCharacterSheetMagicItem({
    sheet: sheetWith(),
    unitLibrary,
    gift: instance(WAND, 8),
  });
  expect(Result.isFailure(result) && result.failure.message).toContain("7");
});

// SRD 5.2.1 magic-items.md, "Javelin of Lightning": "This property can't be used
// again until the next dawn."
test("a dawn gives every copy of a javelin its bolt back without a roll, once", () => {
  const two = sheetWith(javelin, javelin);
  const spent = (sheet: CharacterSheet, copies: number) =>
    characterSheetWithEquipment(
      sheet,
      equipmentWithSpentWeaponDawnUses(sheet.build.equipment, JAVELIN, copies),
    );
  const returned = passed(atDawn(spent(two, 2), []));
  expect(returned.recharged).toEqual([{ itemId: JAVELIN, readyCopies: 2 }]);
  expect(returned.sheet.build.equipment.weaponDawnUses).toEqual([
    {
      itemId: JAVELIN,
      spentCopies: 0,
      consumedOccurrenceIds: ["dawn:1"],
    },
  ]);

  const again = spent(returned.sheet, 1);
  expect(refusal(atDawn(again, []))).toBe(
    `Dawn dawn:1 has already recharged ${JAVELIN}.`,
  );
  expect(passed(atDawn(again, [], 2)).recharged).toEqual([
    { itemId: JAVELIN, readyCopies: 2 },
  ]);
});

test("a javelin gets its bolt back once the wand's charges are rolled", () => {
  const sheet = sheetWith(javelin, instance(WAND, 0));
  const [wand, ...others] = asked(sheet);
  expect(others).toEqual([]);
  expect(passed(atDawn(sheet, [rolled(wand, 1)])).recharged).toEqual([
    { instanceId: `${WAND}:1`, definitionId: WAND, remaining: 2 },
    { itemId: JAVELIN, readyCopies: 1 },
  ]);
});
