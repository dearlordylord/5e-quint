import { battleObjectId } from "@dnd/battle-runtime/consumer-protocol";
import { expect, test } from "vitest";

import {
  equipmentItemIdForTest,
  ownedWeapon,
} from "../../character-creation-runtime/src/magic-item.test-support.ts";
import {
  ownedItemIdOfWeapon,
  ownedWeaponCopyObjectId,
} from "./owned-weapon-object-id.ts";

const javelins = equipmentItemIdForTest("main", "weapon_javelin");
const equipment = { owned: [ownedWeapon(javelins, 3)] };

test("every copy leads back to its owned item, whichever hand names it", () => {
  for (const copy of [1, 2, 3])
    expect(
      ownedItemIdOfWeapon(equipment, ownedWeaponCopyObjectId(javelins, copy)),
    ).toBe(javelins);
  expect(
    ownedItemIdOfWeapon(
      equipment,
      equipmentItemIdForTest("off", "weapon_javelin"),
    ),
  ).toBe(javelins);
});

test("another weapon, or an object that isn't an item, leads to none", () => {
  for (const objectId of [
    equipmentItemIdForTest("main", "weapon_dagger"),
    equipmentItemIdForTest(
      "main",
      "weapon_javelin",
      "magic_item_weapon_plus_1",
    ),
    battleObjectId("boulder"),
    undefined,
  ])
    expect(ownedItemIdOfWeapon(equipment, objectId)).toBeUndefined();
});
