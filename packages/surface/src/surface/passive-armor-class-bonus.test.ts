import { describe, expect, test } from "vitest";

import { passiveArmorClassBonusProfileForUnit } from "./passive-armor-class-bonus.ts";
import type { FeatRecord, UnitRecord } from "./types.ts";
import { srdUnitCollection } from "./unit-catalog.ts";

type PassiveMechanics = Extract<
  FeatRecord["mechanics"],
  { readonly family: "passive" }
>;

const units: readonly UnitRecord[] = srdUnitCollection.units;

function shippedDefense() {
  const unit = units.find(({ id }) => id === "defense");
  if (unit?.kind !== "feat" || unit.mechanics.family !== "passive")
    throw new Error("Expected the passive Defense feat.");
  const [grant] = unit.mechanics.grants;
  if (grant?.kind !== "modify_ac")
    throw new Error("Expected Defense to change Armor Class.");
  return { unit, mechanics: unit.mechanics, grant };
}

const { unit: defense, mechanics, grant } = shippedDefense();
const plusOne = {
  kind: "fixed_dice",
  dice: 1,
  dieSize: 1,
  sign: "+",
} as const;
const anyArmor = ["light", "medium", "heavy"] as const;

const { condition: _condition, ...unconditional } = mechanics;

describe("passive Armor Class bonus reader", () => {
  test("Defense is the one shipped feature that gives +1 in any armor", () => {
    expect(
      units.flatMap((unit) => {
        const profile = passiveArmorClassBonusProfileForUnit(unit);
        return profile === null ? [] : [{ unitId: unit.id, profile }];
      }),
    ).toEqual([
      {
        unitId: "defense",
        profile: {
          bonus: 1,
          condition: { kind: "wearingArmor", categories: anyArmor },
        },
      },
    ]);
  });

  test.each<readonly [string, PassiveMechanics]>([
    ["gives nothing", { ...mechanics, grants: [] }],
    ["gives a second benefit", { ...mechanics, grants: [grant, grant] }],
    ["has no condition", unconditional],
    [
      "asks for no armor",
      {
        ...mechanics,
        condition: { kind: "not_wearing_armor", categories: anyArmor },
      },
    ],
    [
      "leaves out Heavy armor",
      {
        ...mechanics,
        condition: { kind: "wearing_armor", categories: ["light", "medium"] },
      },
    ],
    [
      "names one category twice",
      {
        ...mechanics,
        condition: {
          kind: "wearing_armor",
          categories: ["light", "medium", "medium"],
        },
      },
    ],
    [
      "takes 1 away",
      {
        ...mechanics,
        grants: [{ ...grant, delta: { ...plusOne, sign: "-" } }],
      },
    ],
    [
      "gives 2",
      { ...mechanics, grants: [{ ...grant, delta: { ...plusOne, dice: 2 } }] },
    ],
    [
      "gives an amount that isn't dice",
      {
        ...mechanics,
        grants: [
          { ...grant, delta: { kind: "fixed_number", amount: 1, sign: "+" } },
        ],
      },
    ],
  ])("reads no bonus from a feat that %s", (_name, changed) => {
    expect(
      passiveArmorClassBonusProfileForUnit({ ...defense, mechanics: changed }),
    ).toBeNull();
  });
});
