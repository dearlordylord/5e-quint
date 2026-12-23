import { Result, Schema } from "effect";
import { expect, test } from "vitest";

import {
  OriginLanguagesSchema,
  RetainedCharacterEquipmentSchema,
} from "./character-build-value-schemas.ts";
import { parseCharacterEquipmentItemId } from "./types.ts";

test("publishes the distinct three-language origin constraint", () => {
  const document = Schema.toJsonSchemaDocument(OriginLanguagesSchema);
  expect(JSON.stringify(document)).toContain('"uniqueItems":true');
  const decode = Schema.decodeUnknownResult(OriginLanguagesSchema);
  expect(decode(["Common", "Elvish", "Dwarvish"])._tag).toBe("Success");
  expect(decode(["Common", "Elvish", "Elvish"])._tag).toBe("Failure");
});

test("publishes and enforces the equipment identifier pattern for armor", () => {
  const document = Schema.toJsonSchemaDocument(
    RetainedCharacterEquipmentSchema,
  );
  expect(JSON.stringify(document)).toContain("^(?:armor):");
  const decode = Schema.decodeUnknownResult(RetainedCharacterEquipmentSchema);
  expect(decode({ owned: [], loadout: { armor: "armor:test" } })._tag).toBe(
    "Success",
  );
  expect(decode({ owned: [], loadout: { armor: "shield:test" } })._tag).toBe(
    "Failure",
  );
});

test.each([
  ["main:weapon_longsword", true],
  ["main:weapon_longsword+magic_item_weapon_plus_1", true],
  ["main:weapon_longsword+a+b", true],
  ["main:w", true],
  ["main:weapon:custom blade", true],
  ["main:", false],
  ["main: weapon_longsword", false],
  ["main:weapon_longsword ", false],
  ["main:weapon_longsword+", false],
  ["main:weapon_longsword+ ", false],
  ["main:weapon_longsword+ a", false],
  ["main:weapon_longsword +a", false],
  ["main:+magic_item_weapon_plus_1", false],
])("the schema and the parser agree on item id %j", (itemId, valid) => {
  const decoded = Schema.decodeUnknownResult(RetainedCharacterEquipmentSchema)({
    owned: [],
    loadout: { weapon: { itemId, grip: "one_handed" } },
  });
  expect(Result.isSuccess(decoded)).toBe(valid);
  expect(Result.isSuccess(parseCharacterEquipmentItemId(itemId))).toBe(valid);
});
