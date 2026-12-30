// KERNEL-COVERAGE: parity-witness SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.thrown-weapon-bolt
// RAW: .references/srd-5.2.1/magic-items.md, "Javelin of Lightning": "This
// property can't be used again until the next dawn."
import { resourceCount } from "@dnd/shared/types";
import { Result, Schema } from "effect";
import { describe, expect, test } from "vitest";

import { characterBuildEquipmentIssueMessage } from "./character-build-equipment.ts";
import { DawnOccurrenceIdSchema } from "./character-build-value-schemas.ts";
import {
  characterBuildWeaponDawnUseIssues,
  equipmentAfterWeaponDawn,
  equipmentWithSpentWeaponDawnUses,
  spentWeaponDawnUses,
  weaponsWithDawnUse,
} from "./character-build-weapon-dawn-use.ts";
import type { RetainedCharacterEquipment } from "./character-development-types.ts";
import {
  characterBuildFact,
  decodeStoredCharacterBuild,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import {
  equipmentItemIdForTest,
  ownedWeapon,
} from "./magic-item.test-support.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";

const LIGHTNING = "magic_item_javelin_of_lightning";
const javelins = equipmentItemIdForTest("main", "weapon_javelin", LIGHTNING);
const offHandJavelin = equipmentItemIdForTest(
  "off",
  "weapon_javelin",
  LIGHTNING,
);
const plusOneJavelin = equipmentItemIdForTest(
  "main",
  "weapon_javelin",
  "magic_item_weapon_plus_1",
);
const plainJavelin = equipmentItemIdForTest("main", "weapon_javelin");
const occurrenceId = Schema.decodeUnknownSync(DawnOccurrenceIdSchema);
const dawn = (name: string) => ({
  origin: "localDawn" as const,
  occurrenceId: occurrenceId(name),
});

const equipment: RetainedCharacterEquipment = {
  owned: [
    ownedWeapon(javelins, 2),
    ownedWeapon(offHandJavelin),
    ownedWeapon(plusOneJavelin),
    ownedWeapon(plainJavelin, 5),
  ],
  loadout: {},
};

type DawnUses = NonNullable<RetainedCharacterEquipment["weaponDawnUses"]>;
const spent = (
  itemId: DawnUses[number]["itemId"],
  copies: number,
): DawnUses[number] => ({
  itemId,
  spentCopies: resourceCount(copies),
  consumedOccurrenceIds: [],
});
const issues = (...weaponDawnUses: DawnUses) =>
  characterBuildWeaponDawnUseIssues({
    equipment: { ...equipment, weaponDawnUses },
    unitLibrary,
  });

const afterDawn = (
  before: RetainedCharacterEquipment,
  occurrence: ReturnType<typeof dawn>,
  itemId: DawnUses[number]["itemId"] = javelins,
) =>
  equipmentAfterWeaponDawn({
    equipment: before,
    unitLibrary,
    itemId,
    occurrence,
  });

describe("the uses a magic weapon gets back at dawn", () => {
  test("are counted over every copy, whichever hand its reference names", () => {
    expect(spentWeaponDawnUses(equipment, javelins)).toBe(0);
    const after = equipmentWithSpentWeaponDawnUses(equipment, javelins, 2);
    expect(after.weaponDawnUses).toEqual([spent(javelins, 2)]);
    expect(spentWeaponDawnUses(after, offHandJavelin)).toBe(2);
    expect(
      equipmentWithSpentWeaponDawnUses(after, offHandJavelin, 3).weaponDawnUses,
    ).toEqual([spent(javelins, 3)]);
    expect(equipmentWithSpentWeaponDawnUses(after, javelins, 2)).toBe(after);
  });

  test("are listed once for each such weapon, with the copies that still have one", () => {
    const listed = (weaponDawnUses: DawnUses) =>
      weaponsWithDawnUse({
        equipment: { ...equipment, weaponDawnUses },
        unitLibrary,
      });
    expect(listed([])).toEqual([{ itemId: javelins, readyCopies: 3 }]);
    expect(listed([spent(offHandJavelin, 2)])).toEqual([
      { itemId: javelins, readyCopies: 1 },
    ]);
    expect(
      weaponsWithDawnUse({
        equipment: { owned: [ownedWeapon(plusOneJavelin)] },
        unitLibrary,
      }),
    ).toEqual([]);
  });

  test("can't be spent by more copies than are owned, or by another item", () => {
    expect(issues(spent(javelins, 3))).toEqual([]);
    expect(issues(spent(offHandJavelin, 4))).toEqual([
      {
        tag: "weaponDawnUseAboveQuantity",
        itemId: offHandJavelin,
        spentCopies: 4,
        quantity: 3,
      },
    ]);
    expect(issues(spent(javelins, 1), spent(offHandJavelin, 1))).toEqual([
      { tag: "weaponDawnUseRepeated", itemId: offHandJavelin },
    ]);
    for (const itemId of [plusOneJavelin, plainJavelin])
      expect(issues(spent(itemId, 1))).toEqual([
        { tag: "weaponDawnUseUnsupported", itemId },
      ]);
    const dagger = equipmentItemIdForTest("main", "weapon_dagger", LIGHTNING);
    expect(issues(spent(dagger, 1))).toEqual([
      { tag: "weaponDawnUseNotOwned", itemId: dagger },
    ]);
  });

  test("say what is wrong with them", () => {
    const messages = [
      ...issues(spent(javelins, 9), spent(offHandJavelin, 1)),
      ...issues(spent(plainJavelin, 1)),
      ...issues(spent(equipmentItemIdForTest("main", "weapon_dagger"), 1)),
    ].map(characterBuildEquipmentIssueMessage);
    expect(messages).toEqual([
      `Weapon ${javelins} has 9 spent copies and quantity 3.`,
      `Weapon ${offHandJavelin} has more than one record of its use until dawn.`,
      `Item ${plainJavelin} has no use that returns at dawn.`,
      "Weapon main:weapon_dagger with a use until dawn is not owned.",
    ]);
  });

  test("come back once for each dawn", () => {
    const evening = equipmentWithSpentWeaponDawnUses(equipment, javelins, 2);
    const morning = Result.getOrThrow(afterDawn(evening, dawn("dawn:one")));
    expect(morning.weaponDawnUses).toEqual([
      { ...spent(javelins, 0), consumedOccurrenceIds: ["dawn:one"] },
    ]);
    const spentAgain = equipmentWithSpentWeaponDawnUses(morning, javelins, 1);
    expect(afterDawn(spentAgain, dawn("dawn:one"), offHandJavelin)).toEqual(
      Result.fail({
        tag: "weaponDawnOccurrenceConsumed",
        itemId: offHandJavelin,
        occurrenceId: "dawn:one",
      }),
    );
    expect(
      Result.getOrThrow(afterDawn(spentAgain, dawn("dawn:two"))).weaponDawnUses,
    ).toEqual([
      {
        ...spent(javelins, 0),
        consumedOccurrenceIds: ["dawn:two", "dawn:one"],
      },
    ]);
  });

  test("aren't given back by a dawn from before they were spent", () => {
    const morning = Result.getOrThrow(afterDawn(equipment, dawn("dawn:one")));
    const spentAfter = equipmentWithSpentWeaponDawnUses(morning, javelins, 1);
    expect(afterDawn(spentAfter, dawn("dawn:one"))).toMatchObject({
      failure: { tag: "weaponDawnOccurrenceConsumed" },
    });
  });

  test("need an attested dawn and a weapon that has them", () => {
    const { occurrenceId: idOnly } = dawn("dawn:one");
    expect(
      equipmentAfterWeaponDawn({
        equipment,
        unitLibrary,
        itemId: javelins,
        // @ts-expect-error An identifier alone cannot attest a dawn.
        occurrence: { occurrenceId: idOnly },
      }),
    ).toEqual(Result.fail({ tag: "invalidWeaponDawnOccurrence" }));
    expect(afterDawn(equipment, dawn("dawn:one"), plainJavelin)).toEqual(
      Result.fail({ tag: "weaponDawnUseUnsupported", itemId: plainJavelin }),
    );
  });
});

test("a stored build keeps the spent uses, and refuses too many", () => {
  const retained = Result.getOrThrow(
    retainCharacterBuild({ build: buildFor("fighter", 1), unitLibrary }),
  );
  const restore = (copies: number) =>
    restoreCharacterBuild({
      retained: Result.getOrThrow(
        decodeStoredCharacterBuild({
          ...retained,
          equipment: {
            ...retained.equipment,
            owned: [...retained.equipment.owned, ownedWeapon(javelins, 2)],
            weaponDawnUses: [spent(javelins, copies)],
          },
        }),
      ),
      unitLibrary,
    });
  const build = Result.getOrThrow(restore(2));
  expect(build.equipment.weaponDawnUses).toEqual([spent(javelins, 2)]);
  expect(characterBuildFact(build).equipment.weaponDawnUses).toEqual([
    spent(javelins, 2),
  ]);
  expect(
    Result.getOrThrow(retainCharacterBuild({ build, unitLibrary })).equipment
      .weaponDawnUses,
  ).toEqual([spent(javelins, 2)]);
  expect(restore(3)).toMatchObject({
    failure: {
      tag: "invalidRetainedEquipment",
      causes: [{ tag: "weaponDawnUseAboveQuantity", itemId: javelins }],
    },
  });
});
