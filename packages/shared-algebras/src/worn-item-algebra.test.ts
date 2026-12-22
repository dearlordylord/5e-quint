// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS
import { unitId } from "@dnd/shared/game-facts";
import { OwnedItemInstanceIdSchema } from "@dnd/shared/types";
import { expect, test } from "vitest";

import {
  currentArmorClass,
  defaultArmorClassState,
  type ArmorClassState,
} from "./armor-class-algebra.ts";
import {
  wornItemArmorClassBonuses,
  wornItemSavingThrowBonuses,
  type WornItem,
} from "./worn-item-algebra.ts";

const cloak: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("cloak:one"),
  unitId: unitId("synthetic_cloak"),
  benefits: [
    { kind: "armorClassBonus", bonus: 1 },
    { kind: "savingThrowBonus", bonus: 1 },
  ],
};
const bracers: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("bracers:one"),
  unitId: unitId("synthetic_bracers"),
  benefits: [
    { kind: "armorClassBonus", bonus: 2, requires: "noArmorOrShield" },
  ],
};

const unarmored = defaultArmorClassState();
const armorClassWearing = (
  items: readonly WornItem[],
  state: ArmorClassState = unarmored,
) =>
  Number(
    currentArmorClass({
      ...state,
      bonuses: items.flatMap(wornItemArmorClassBonuses),
    }),
  );

test("a worn item adds to Armor Class and saving throws", () => {
  expect(armorClassWearing([cloak])).toBe(11);
  expect(wornItemSavingThrowBonuses(cloak)).toEqual([1]);
  expect(wornItemSavingThrowBonuses(bracers)).toEqual([]);
});

test("two worn items add their bonuses together", () => {
  expect(armorClassWearing([cloak, bracers])).toBe(13);
});

test("Bracers add nothing beside armor or a Shield, and a cloak still does", () => {
  const armored: ArmorClassState = {
    ...unarmored,
    base: {
      kind: "armor",
      category: "heavy",
      formula: { kind: "heavy_fixed", ac: 16 },
    },
  };
  expect(armorClassWearing([cloak, bracers], armored)).toBe(17);
  expect(
    armorClassWearing([cloak, bracers], {
      ...unarmored,
      leftHandUse: "shield",
    }),
  ).toBe(11);
});

test("an item its wearer isn't attuned to does nothing", () => {
  const unattuned = { ...cloak, unattuned: true } as const;
  expect(wornItemArmorClassBonuses(unattuned)).toEqual([]);
  expect(wornItemSavingThrowBonuses(unattuned)).toEqual([]);
});
