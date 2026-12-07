import { Schema } from "effect";
import { expect, test } from "vitest";
import { AttackOutcomeFacetsSchema } from "./schema-attack-outcome.ts";

const admits = Schema.is(AttackOutcomeFacetsSchema);

test("an unarmed strike cannot require a weapon facet", () => {
  for (const facet of [
    { weaponMastery: "usable" },
    { weaponCategory: "simple" },
    { weaponUsage: "melee" },
    { weaponProperties: ["light"] },
  ]) {
    expect(admits(facet)).toBe(true);
    expect(admits({ attackSource: "weapon", ...facet })).toBe(true);
    expect(admits({ attackSource: "unarmed_strike", ...facet })).toBe(false);
  }
  expect(
    admits({ attackSource: "unarmed_strike", weaponMastery: "none" }),
  ).toBe(true);
  expect(admits({})).toBe(false);
});
