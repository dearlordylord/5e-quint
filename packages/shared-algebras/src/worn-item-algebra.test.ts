// KERNEL-COVERAGE: parity-witness BATTLE.ITEM.WORN_ITEM_BENEFITS BATTLE.ITEM.WORN_THROWN_DETONATION
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test magic-item.worn-thrown-detonation
import { unitId } from "@dnd/shared/game-facts";
import {
  DifficultyClass,
  OwnedItemInstanceIdSchema,
  abilityScore,
  movementFeet,
  resourceCount,
} from "@dnd/shared/types";
import { expect, test } from "vitest";

import {
  currentArmorClass,
  defaultArmorClassState,
  type ArmorClassState,
} from "./armor-class-algebra.ts";
import {
  abilityScoreWithWornItems,
  abilityScoresWithWornItems,
  wornItemAbilityCheckBonuses,
  wornItemArmorClassBonuses,
  wornItemChargesLeft,
  wornItemConditionImmunities,
  wornItemDamageImmunities,
  wornItemDamageResistances,
  wornItemNegatesRepeatedDamageAllocation,
  wornItemSavingThrowBonuses,
  wornItemSetsAbilityScore,
  wornItemThrownDetonation,
  wornItemWithChargesLeft,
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

const ward: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("ward:one"),
  unitId: unitId("synthetic_ward"),
  benefits: [
    { kind: "damageResistance", damageType: "force" },
    { kind: "damageImmunity", damageType: "poison" },
    { kind: "conditionImmunity", condition: "poisoned" },
    { kind: "repeatedDamageAllocationImmunity" },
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

test("a worn item adds to ability checks only if it says so", () => {
  const stone: WornItem = {
    instanceId: OwnedItemInstanceIdSchema.make("stone:one"),
    unitId: unitId("synthetic_stone"),
    benefits: [
      { kind: "abilityCheckBonus", bonus: 1 },
      { kind: "savingThrowBonus", bonus: 1 },
    ],
  };
  expect(wornItemAbilityCheckBonuses(stone)).toEqual([1]);
  expect(wornItemSavingThrowBonuses(stone)).toEqual([1]);
  expect(wornItemAbilityCheckBonuses(cloak)).toEqual([]);
  expect(wornItemAbilityCheckBonuses({ ...stone, unattuned: true })).toEqual(
    [],
  );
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

/** Everything a worn item keeps from its wearer. */
const defensesOf = (item: WornItem) => ({
  resistances: wornItemDamageResistances(item),
  immunities: wornItemDamageImmunities(item),
  conditions: wornItemConditionImmunities(item),
  negatesAllocatedDamage: wornItemNegatesRepeatedDamageAllocation(item),
});
const noDefenses = {
  resistances: [],
  immunities: [],
  conditions: [],
  negatesAllocatedDamage: false,
};

test("a worn item keeps apart what it resists and what it prevents", () => {
  expect(defensesOf(ward)).toEqual({
    resistances: ["force"],
    immunities: ["poison"],
    conditions: ["poisoned"],
    negatesAllocatedDamage: true,
  });
  expect(defensesOf(cloak)).toEqual(noDefenses);
});

test("an item its wearer isn't attuned to does nothing", () => {
  expect(defensesOf({ ...ward, unattuned: true })).toEqual(noDefenses);
  const unattuned = { ...cloak, unattuned: true } as const;
  expect(wornItemArmorClassBonuses(unattuned)).toEqual([]);
  expect(wornItemSavingThrowBonuses(unattuned)).toEqual([]);
});

// RAW: .references/srd-5.2.1/magic-items.md, "Amulet of Health": "Your
// Constitution is 19 while you wear this amulet. It has no effect on you if
// your Constitution is 19 or higher without it."
const amulet: WornItem = {
  instanceId: OwnedItemInstanceIdSchema.make("amulet:one"),
  unitId: unitId("synthetic_amulet"),
  benefits: [
    { kind: "abilityScoreFloor", ability: "con", score: abilityScore(19) },
  ],
};

test("a worn item sets its own ability's score, and only to raise it", () => {
  const con = (score: number, ...items: readonly WornItem[]) =>
    abilityScoreWithWornItems("con", score, items);
  expect(con(8, amulet)).toBe(19);
  expect(con(19, amulet)).toBe(19);
  expect(con(20, amulet)).toBe(20);
  expect(con(8, cloak)).toBe(8);
  expect(con(8, { ...amulet, unattuned: true })).toBe(8);
  expect(abilityScoreWithWornItems("str", 8, [amulet])).toBe(8);
  const own = { str: 8, dex: 14, con: 12, int: 10, wis: 16, cha: 13 };
  expect(abilityScoresWithWornItems(own, [cloak, amulet])).toEqual({
    ...own,
    con: 19,
  });
});

test("the highest of two scores set for an ability counts, in either order", () => {
  const stronger: WornItem = {
    ...amulet,
    benefits: [
      { kind: "abilityScoreFloor", ability: "con", score: abilityScore(21) },
    ],
  };
  expect(abilityScoreWithWornItems("con", 8, [amulet, stronger])).toBe(21);
  expect(abilityScoreWithWornItems("con", 8, [stronger, amulet])).toBe(21);
});

test("only an item in effect sets a score", () => {
  expect(wornItemSetsAbilityScore(amulet)).toBe(true);
  expect(wornItemSetsAbilityScore({ ...amulet, unattuned: true })).toBe(false);
  expect(wornItemSetsAbilityScore(cloak)).toBe(false);
});

test("an item's charges can be thrown while any are left and its magic works", () => {
  const beads = (remaining: number): WornItem => ({
    instanceId: OwnedItemInstanceIdSchema.make("beads:one"),
    unitId: unitId("synthetic_beads"),
    benefits: [
      { kind: "armorClassBonus", bonus: 1 },
      {
        kind: "thrownDetonation",
        detonation: {
          throwRangeFeet: movementFeet(30),
          radiusFeet: movementFeet(10),
          save: { ability: "dex", dc: DifficultyClass.make(12) },
          damage: {
            damageType: "cold",
            dieSize: 8,
            dice: 2,
            dicePerFurtherCharge: 1,
            maximumDice: 4,
          },
        },
        remaining: resourceCount(remaining),
      },
    ],
  });
  expect(wornItemThrownDetonation(beads(2))).toEqual(beads(2).benefits[1]);
  expect(wornItemThrownDetonation(beads(0))).toBeUndefined();
  expect(wornItemThrownDetonation(cloak)).toBeUndefined();
  expect(
    wornItemThrownDetonation({ ...beads(2), unattuned: true }),
  ).toBeUndefined();

  expect(wornItemChargesLeft(beads(0))).toBe(0);
  expect(wornItemChargesLeft({ ...beads(2), unattuned: true })).toBe(2);
  expect(wornItemChargesLeft(cloak)).toBeUndefined();
  expect(wornItemWithChargesLeft(beads(2), resourceCount(1))).toEqual(beads(1));
  expect(wornItemWithChargesLeft(cloak, resourceCount(1))).toEqual(cloak);
});
