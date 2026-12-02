import { Schema } from "effect";
import { describe, expect, test } from "vitest";

import tirelessInput from "../../content/ranger_tireless.json";
import { shortRestExhaustionActivation } from "./mechanics-admission.ts";
import {
  ActivatedAbilityMechanicsSchema,
  RangerClassFeatureRecordSchema,
} from "./schema-nonspell.ts";

const { mechanics } = Schema.decodeUnknownSync(RangerClassFeatureRecordSchema)(
  tirelessInput,
);
if (mechanics.family !== "composite") {
  throw new Error("Expected Tireless to compose its two benefits.");
}
const activation = mechanics.parts.find((part) => part.family === "activation");
const rest = mechanics.parts.find(
  (part) => part.family === "rest_triggered_exhaustion_reduction",
);
if (activation === undefined || rest === undefined) {
  throw new Error("Expected both authored Tireless components.");
}
const [phase] = activation.phases;

function decodeActivation(overrides: object) {
  return Schema.decodeUnknownSync(ActivatedAbilityMechanicsSchema)({
    ...activation,
    ...overrides,
  });
}

describe("Short Rest Exhaustion activation admission", () => {
  test("projects the temporary Hit Point action's own resource and Long Rest cadence", () => {
    expect(shortRestExhaustionActivation(mechanics)).toEqual({
      resource: {
        kind: "use_count",
        cap: { kind: "ability_modifier", ability: "wis", minimum: 1 },
      },
      resetCadence: { kind: "long_rest" },
      dieSize: 8,
      ability: "wis",
    });
  });

  test("requires both components in the same feature", () => {
    expect(shortRestExhaustionActivation(activation)).toBeUndefined();
    expect(
      shortRestExhaustionActivation({ family: "composite", parts: [rest] }),
    ).toBeUndefined();
    expect(
      shortRestExhaustionActivation({
        family: "composite",
        parts: [activation, activation],
      }),
    ).toBeUndefined();
    expect(
      shortRestExhaustionActivation({
        family: "composite",
        parts: [rest, rest],
      }),
    ).toBeUndefined();
    expect(
      shortRestExhaustionActivation({
        family: "composite",
        parts: [activation, rest, rest],
      }),
    ).toBeUndefined();
  });

  test.each([
    [
      "a different standard action",
      { activationCost: { kind: "standard_action", action: "dash" } },
    ],
    ["a Bonus Action", { activationCost: { kind: "bonus_action" } }],
    ["more than one phase", { phases: [phase, phase] }],
    [
      "a different resource kind",
      { resource: { kind: "charge_pool", cap: { kind: "fixed", uses: 3 } } },
    ],
    [
      "a fixed cap",
      { resource: { kind: "use_count", cap: { kind: "fixed", uses: 3 } } },
    ],
    [
      "a cap based on another ability",
      {
        resource: {
          kind: "use_count",
          cap: { kind: "ability_modifier", ability: "con", minimum: 1 },
        },
      },
    ],
    [
      "a different cap minimum",
      {
        resource: {
          kind: "use_count",
          cap: { kind: "ability_modifier", ability: "wis", minimum: 2 },
        },
      },
    ],
    ["a Short Rest reset", { resetCadence: { kind: "short_rest" } }],
    [
      "a different effect",
      {
        phases: [
          {
            kind: "direct",
            attachment: { kind: "self" },
            effects: [{ kind: "none" }],
          },
        ],
      },
    ],
  ])("rejects an otherwise decoded activation with %s", (_label, overrides) => {
    expect(
      shortRestExhaustionActivation({
        family: "composite",
        parts: [decodeActivation(overrides), rest],
      }),
    ).toBeUndefined();
  });

  test.each([
    ["more than one die", { dice: 2, dieSize: 8, abilityModifier: "wis" }],
    ["a different die size", { dice: 1, dieSize: 6, abilityModifier: "wis" }],
    ["a different modifier", { dice: 1, dieSize: 8, abilityModifier: "con" }],
  ])("rejects temporary Hit Points with %s", (_label, expr) => {
    const altered = decodeActivation({
      phases: [
        {
          kind: "direct",
          attachment: { kind: "self" },
          effects: [{ kind: "grant_temp_hp", amount: { kind: "fixed", expr } }],
        },
      ],
    });
    expect(
      shortRestExhaustionActivation({
        family: "composite",
        parts: [altered, rest],
      }),
    ).toBeUndefined();
  });
});
