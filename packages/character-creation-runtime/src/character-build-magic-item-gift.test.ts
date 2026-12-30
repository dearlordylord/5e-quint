import { unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  characterBuildEquipmentWithMagicItem,
  type CharacterMagicItemGift,
} from "./character-build-magic-item-gift.ts";
import {
  characterEquipmentItemUnitId,
  characterEquipmentMagicVariantId,
  type CharacterBuildProjection,
} from "./types.ts";
import { equipmentItemIdForTest } from "./magic-item.test-support.ts";
import { buildFor, unitLibrary } from "./repeated-feat-grants.test-support.ts";

const instance = (
  definitionId: string,
  more: Partial<Extract<CharacterMagicItemGift, { kind: "itemInstance" }>> = {},
): CharacterMagicItemGift => ({
  kind: "itemInstance",
  definitionId: unitId(definitionId),
  ...more,
});
const template = (
  baseUnitId: string,
  variantId: string,
): CharacterMagicItemGift => ({
  kind: "catalogItem",
  unitId: Result.getOrThrow(characterEquipmentItemUnitId(baseUnitId)),
  magicVariantId: Result.getOrThrow(
    characterEquipmentMagicVariantId(variantId),
  ),
});

/** The Fighter's build after these gifts, and the last one's outcome. */
function given(...gifts: readonly CharacterMagicItemGift[]) {
  let build: CharacterBuildProjection = buildFor("fighter", 1);
  const before = build.equipment.owned.length;
  const items = gifts.map((gift) => {
    const outcome = Result.getOrThrow(
      characterBuildEquipmentWithMagicItem({ build, unitLibrary, gift }),
    );
    build = { ...build, equipment: outcome.equipment };
    return outcome.item;
  });
  return { items, added: build.equipment.owned.slice(before) };
}
const refusal = (gift: CharacterMagicItemGift) => {
  const outcome = characterBuildEquipmentWithMagicItem({
    build: buildFor("fighter", 1),
    unitLibrary,
    gift,
  });
  if (Result.isSuccess(outcome)) throw new Error("Expected a refusal.");
  return outcome.failure.message;
};

describe("an item with a record of its own", () => {
  test("arrives with all its charges, or those the GM names", () => {
    const wand = "magic_item_wand_of_fireballs";
    expect(
      given(instance(wand), instance(wand, { remaining: resourceCount(2) })),
    ).toMatchObject({
      items: [{ instanceId: `${wand}:1` }, { instanceId: `${wand}:2` }],
      added: [
        { instanceId: `${wand}:1`, definitionId: wand, remaining: 7 },
        { instanceId: `${wand}:2`, definitionId: wand, remaining: 2 },
      ],
    });
  });

  test("is one dose of a potion, and no uses of a worn item", () => {
    expect(
      given(
        instance("potion_of_healing"),
        instance("magic_item_ring_of_protection"),
        instance("magic_item_ring_of_resistance", { damageType: "fire" }),
      ).added,
    ).toMatchObject([
      { remaining: 1 },
      { remaining: 0 },
      { remaining: 0, damageType: "fire" },
    ]);
  });

  // SRD 5.2.1 magic-items.md, "Necklace of Fireballs": "This necklace has 1d6 + 3
  // beads hanging from it."
  test("arrives with the charges that the table rolled, if its dice decide them", () => {
    const necklace = "magic_item_necklace_of_fireballs";
    expect(
      given(instance(necklace, { remaining: resourceCount(4) })).added,
    ).toMatchObject([{ definitionId: necklace, remaining: 4 }]);
    expect(refusal(instance(necklace))).toBe(
      "Say how many charges magic_item_necklace_of_fireballs has. The table rolls for them.",
    );
    expect(
      refusal(instance(necklace, { remaining: resourceCount(10) })),
    ).toContain("9");
  });

  test("is refused when its record doesn't allow it", () => {
    expect(
      refusal(
        instance("magic_item_wand_of_fireballs", {
          remaining: resourceCount(8),
        }),
      ),
    ).toContain("7");
    expect(refusal(instance("magic_item_ring_of_resistance"))).toContain(
      "fire",
    );
    expect(refusal(instance("nothing_of_the_kind"))).toContain(
      "nothing_of_the_kind",
    );
  });
});

describe("an item made by a template", () => {
  test("joins the stock of the same item", () => {
    const longsword = template("weapon_longsword", "magic_item_weapon_plus_1");
    const itemId = equipmentItemIdForTest(
      "main",
      "weapon_longsword",
      "magic_item_weapon_plus_1",
    );
    expect(given(longsword, longsword)).toEqual({
      items: [
        { kind: "catalogItem", itemId },
        { kind: "catalogItem", itemId },
      ],
      added: [{ kind: "catalogItem", itemId, quantity: 2 }],
    });
  });

  test("is a suit of armor or a Shield too", () => {
    expect(
      given(
        template("armor_chain_mail", "magic_item_armor_plus_1"),
        template("equipment_shield", "magic_item_shield_plus_1"),
      ).items,
    ).toEqual([
      {
        kind: "catalogItem",
        itemId: "armor:armor_chain_mail+magic_item_armor_plus_1",
      },
      {
        kind: "catalogItem",
        itemId: "shield:equipment_shield+magic_item_shield_plus_1",
      },
    ]);
  });

  test("needs a base item, and a variant that fits it", () => {
    expect(
      refusal(template("potion_of_healing", "magic_item_weapon_plus_1")),
    ).toContain("isn't a weapon, a suit of armor or a Shield");
    expect(
      refusal(template("weapon_longsword", "magic_item_armor_plus_1")),
    ).toContain("magic_item_armor_plus_1");
  });
});
