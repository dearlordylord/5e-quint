import { Schema } from "effect";
import { expect, test } from "vitest";

import {
  OriginLanguagesSchema,
  RetainedCharacterEquipmentSchema,
} from "./character-build-value-schemas.ts";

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
