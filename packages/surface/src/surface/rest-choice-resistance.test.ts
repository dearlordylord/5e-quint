import { describe, expect, test } from "vitest";

import fireShieldInput from "../../content/fire_shield.json";
import fiendishResilienceInput from "../../content/warlock_fiendish_resilience.json";
import naturesWardInput from "../../content/druid_natures_ward.json";
import { decodeUnitRecordSync } from "./schema.ts";
import {
  DRUID_CIRCLE_LAND_HOLE_ID,
  FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
  fiendishResilienceDamageTypeOptions,
  restChoiceResistance,
  type DamageTypeRef,
} from "./types.ts";

function resistedDamageTypes(input: unknown): readonly DamageTypeRef[] {
  const unit = decodeUnitRecordSync(input);
  if (!("mechanics" in unit)) return [];
  const { mechanics } = unit;
  const effects =
    mechanics.family === "passive"
      ? mechanics.grants
      : mechanics.family === "ongoing_effect"
        ? mechanics.operations.map((operation) => operation.effect)
        : [];
  return effects.flatMap((effect) =>
    "kind" in effect && effect.kind === "grant_resistance"
      ? [effect.damageType]
      : [],
  );
}

function onlyResistedDamageType(input: unknown): DamageTypeRef {
  const [damageType, ...others] = resistedDamageTypes(input);
  if (damageType === undefined || others.length > 0) {
    throw new Error("Expected one granted Resistance.");
  }
  return damageType;
}

const fiendishResilience = onlyResistedDamageType(fiendishResilienceInput);
const naturesWard = onlyResistedDamageType(naturesWardInput);
const [fireShield] = resistedDamageTypes(fireShieldInput);

describe("the Resistance that a rest's choice decides", () => {
  test.each([
    {
      name: "Fiendish Resilience before a choice",
      damageType: fiendishResilience,
      choices: {},
      expected: {
        tag: "unchosen",
        holeId: FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
      },
    },
    {
      name: "Fiendish Resilience with Cold chosen",
      damageType: fiendishResilience,
      choices: { [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "cold" },
      expected: {
        tag: "chosen",
        holeId: FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
        damageType: "cold",
      },
    },
    {
      name: "Fiendish Resilience with Force, which the rule excludes",
      damageType: fiendishResilience,
      choices: { [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "force" },
      expected: {
        tag: "unmatched",
        holeId: FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID,
      },
    },
    {
      name: "Nature's Ward before a land is chosen",
      damageType: naturesWard,
      choices: { [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "cold" },
      expected: { tag: "unchosen", holeId: DRUID_CIRCLE_LAND_HOLE_ID },
    },
    ...(
      [
        ["arid", "fire"],
        ["polar", "cold"],
        ["temperate", "lightning"],
        ["tropical", "poison"],
      ] as const
    ).map(([land, resisted]) => ({
      name: `Nature's Ward in the ${land} land`,
      damageType: naturesWard,
      choices: { [DRUID_CIRCLE_LAND_HOLE_ID]: land },
      expected: {
        tag: "chosen",
        holeId: DRUID_CIRCLE_LAND_HOLE_ID,
        damageType: resisted,
      },
    })),
    {
      name: "a Resistance that names its damage type",
      damageType: "fire" as const,
      choices: { [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "cold" },
      expected: { tag: "notRestChoice" },
    },
  ] as const)("$name", ({ damageType, choices, expected }) => {
    expect(restChoiceResistance(damageType, choices)).toEqual(expected);
  });

  test("doesn't take Fire Shield's choice at the cast for a rest's choice", () => {
    if (fireShield === undefined) throw new Error("Expected Fire Shield.");
    expect(
      restChoiceResistance(fireShield, {
        [FIENDISH_RESILIENCE_DAMAGE_TYPE_HOLE_ID]: "cold",
        [DRUID_CIRCLE_LAND_HOLE_ID]: "polar",
      }),
    ).toEqual({ tag: "notRestChoice" });
  });

  test("offers every damage type except Force for Fiendish Resilience alone", () => {
    const options = fiendishResilienceDamageTypeOptions(fiendishResilience);
    expect(options).toHaveLength(12);
    expect(options).not.toContain("force");
    expect(fiendishResilienceDamageTypeOptions(naturesWard)).toBeNull();
    expect(fiendishResilienceDamageTypeOptions("fire")).toBeNull();
  });
});
