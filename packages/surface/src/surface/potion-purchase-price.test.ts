import { describe, expect, test } from "vitest";
import potionInput from "../../content/magic_item_potions_of_healing.json";
import greaterInput from "../../content/magic_item_potion_of_healing_greater.json";
import { decodeMagicItemRecordSync } from "./schema.ts";

// SRD equipment.md:1092-1094 and 1594-1596: ordinary Potion of Healing costs 50 GP.
describe("authored Potion of Healing purchase price", () => {
  test("retains its ordinary price and healing mechanics", () => {
    expect(decodeMagicItemRecordSync(potionInput)).toMatchObject({
      id: "potion_of_healing",
      costGp: 50,
      mechanics: {
        family: "consumable_healing",
        amount: { expr: { dice: 2, dieSize: 4, flat: 2 } },
      },
    });
  });
  test("permits unpriced magic items without manufacturing a tier price", () => {
    expect(decodeMagicItemRecordSync(greaterInput)).not.toHaveProperty(
      "costGp",
    );
  });
  test.each([NaN, Infinity, -Infinity])(
    "rejects non-finite authored price %s",
    (costGp) => {
      expect(() =>
        decodeMagicItemRecordSync({ ...potionInput, costGp }),
      ).toThrow();
    },
  );
});
