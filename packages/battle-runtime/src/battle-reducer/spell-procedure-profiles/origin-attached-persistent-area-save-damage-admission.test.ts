// The moving-Emanation profile admits a record only when its three save
// triggers give one and the same save, with whole dice of a named size.
import { PositiveInteger } from "@dnd/shared/types";
import { spellOngoingOperationEffectPath } from "@dnd/surface/surface/spell-mechanics-path";
import { describe, expect, test } from "vitest";

import conjureWoodlandBeingsInput from "../../../../surface/content/conjure_woodland_beings.json";
import spiritGuardiansInput from "../../../../surface/content/spirit_guardians.json";
import {
  decodeSpellRecordForTest,
  spellAdmissionSource,
} from "../../unit-profile-admission-spell-record.test-support.ts";
import { originAttachedPersistentAreaSaveDamageProfile } from "./origin-attached-persistent-area-save-damage.ts";

type JsonObject = { [key: string]: unknown };

function admit(input: unknown) {
  const source = spellAdmissionSource(decodeSpellRecordForTest(input));
  return originAttachedPersistentAreaSaveDamageProfile.admitMechanics({
    mechanics: source.mechanics,
    spellDefinitionRuleFacts: source.spellDefinitionRuleFacts,
  });
}

// The record with the save effect of the operation at the index changed.
function withSaveEffect(
  index: number,
  change: (effect: JsonObject) => JsonObject,
): unknown {
  const record = structuredClone(conjureWoodlandBeingsInput) as JsonObject;
  const mechanics = record["mechanics"] as JsonObject;
  const operations = mechanics["operations"] as JsonObject[];
  const operation = operations[index];
  if (operation === undefined) throw new Error("Expected the operation.");
  operations[index] = {
    ...operation,
    effect: change(operation["effect"] as JsonObject),
  };
  return record;
}

function failedAt(failedFact: string, ordinal: number) {
  return expect.objectContaining({
    tag: "unsupported",
    issues: expect.arrayContaining([
      expect.objectContaining({
        failedFact,
        mechanicsPath: spellOngoingOperationEffectPath(
          PositiveInteger(ordinal),
        ),
      }),
    ]),
  });
}

describe("moving-Emanation save admission", () => {
  test("carries whether the caster may force the save or every trigger forces it", () => {
    expect(admit(conjureWoodlandBeingsInput)).toMatchObject({
      tag: "supported",
      admitted: { facts: { lifecycle: { saveApplication: "casterMayForce" } } },
    });
    expect(admit(spiritGuardiansInput)).toMatchObject({
      tag: "supported",
      admitted: {
        facts: { lifecycle: { saveApplication: "forcedOnEveryTrigger" } },
      },
    });
  });

  test("carries authored sight and refuses inconsistent trigger sight", () => {
    expect(admit(conjureWoodlandBeingsInput)).toMatchObject({
      admitted: {
        facts: { lifecycle: { targetVisibility: "caster_can_see" } },
      },
    });
    const changed = withSaveEffect(1, (effect) => {
      const { targetVisibility, ...rest } = effect;
      void targetVisibility;
      return rest;
    });
    expect(admit(changed)).toEqual(failedAt("enterOperation", 2));
    const guardians = admit(spiritGuardiansInput);
    expect(guardians).toMatchObject({ tag: "supported" });
    if (guardians.tag === "supported")
      expect(guardians.admitted.facts.lifecycle).not.toHaveProperty(
        "targetVisibility",
      );
  });

  test("refuses a later save whose damage differs from the first save's", () => {
    const changed = withSaveEffect(2, (effect) => ({
      ...effect,
      onFail: { ...(effect["onFail"] as JsonObject), damageType: "fire" },
    }));
    expect(admit(changed)).toEqual(failedAt("endTurnOperation", 3));
  });

  test("refuses saves that mix forced and caster-forced triggers", () => {
    const changed = withSaveEffect(1, (effect) => {
      const { saveApplication, ...forced } = effect;
      void saveApplication;
      return forced;
    });
    expect(admit(changed)).toEqual(failedAt("enterOperation", 2));
  });

  test.each([
    ["no dice", { dice: 0 }],
    ["no real die", { dieSize: 0 }],
  ] as const)("refuses damage that rolls %s", (_label, change) => {
    const changed = withSaveEffect(0, (effect) => {
      const onFail = effect["onFail"] as JsonObject;
      const amount = onFail["amount"] as JsonObject;
      const base = amount["base"] as JsonObject;
      return {
        ...effect,
        onFail: {
          ...onFail,
          amount: { ...amount, base: { ...base, ...change } },
        },
      };
    });
    expect(admit(changed)).toEqual(failedAt("areaEntersSpaceOperation", 1));
  });

  test("reports a save operation with the wrong trigger once", () => {
    const record = structuredClone(conjureWoodlandBeingsInput) as JsonObject;
    const mechanics = record["mechanics"] as JsonObject;
    const operations = mechanics["operations"] as JsonObject[];
    const enter = operations[1];
    if (enter === undefined) throw new Error("Expected the enter save.");
    operations[1] = {
      ...enter,
      trigger: { kind: "on_creature_starts_turn_in_area" },
    };
    const result = admit(record);
    if (result.tag !== "unsupported") throw new Error(JSON.stringify(result));
    expect(
      result.issues.filter((issue) => issue.failedFact === "enterOperation"),
    ).toHaveLength(1);
  });
});
