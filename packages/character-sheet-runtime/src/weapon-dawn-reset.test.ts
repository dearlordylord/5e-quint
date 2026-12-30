// KERNEL-COVERAGE: parity-witness SHEET.ITEM.WEAPON_DAWN_USE
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.thrown-weapon-bolt
import { DawnOccurrenceIdSchema } from "@dnd/character-creation-runtime";
import { Hp, resourceCount } from "@dnd/shared/types";
import { Schema } from "effect";
import { expect, test } from "vitest";

import {
  equipmentItemIdForTest,
  ownedWeapon,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  applyCharacterSheetWeaponDawnReset,
  createFreshCharacterSheet,
  parseCharacterSheet,
  retainCharacterSheet,
} from "./index.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";
import { characterSheetId } from "./sheet-types.ts";

const itemId = equipmentItemIdForTest(
  "main",
  "weapon_javelin",
  "magic_item_javelin_of_lightning",
);
const occurrence = {
  origin: "localDawn",
  occurrenceId: Schema.decodeUnknownSync(DawnOccurrenceIdSchema)("dawn:one"),
} as const;

test("a sheet's Javelins of Lightning stay spent when it is stored, until the next dawn", () => {
  const build = buildFor("fighter", 1);
  const fresh = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:javelin-dawn"),
      build: {
        ...build,
        equipment: {
          ...build.equipment,
          owned: [...build.equipment.owned, ownedWeapon(itemId, 2)],
          weaponDawnUses: [
            {
              itemId,
              spentCopies: resourceCount(1),
              consumedOccurrenceIds: [],
            },
          ],
        },
      },
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
  const stored: unknown = JSON.parse(
    JSON.stringify(
      success(retainCharacterSheet({ sheet: fresh, unitLibrary })),
    ),
  );
  const sheet = success(parseCharacterSheet(stored, unitLibrary));
  expect(sheet.build.equipment.weaponDawnUses).toEqual(
    fresh.build.equipment.weaponDawnUses,
  );

  const input = { sheet, unitLibrary, itemId, occurrence };
  const rested = success(applyCharacterSheetWeaponDawnReset(input));
  expect(rested).toEqual({
    ...sheet,
    build: {
      ...sheet.build,
      equipment: {
        ...sheet.build.equipment,
        weaponDawnUses: [
          { itemId, spentCopies: 0, consumedOccurrenceIds: ["dawn:one"] },
        ],
      },
    },
  });
  expect(
    applyCharacterSheetWeaponDawnReset({ ...input, sheet: rested }),
  ).toMatchObject({ failure: { tag: "weaponDawnOccurrenceConsumed" } });
});
