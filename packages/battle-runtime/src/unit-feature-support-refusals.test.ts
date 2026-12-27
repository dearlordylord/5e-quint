// A mastery or species trait whose mechanics Battle only partly runs is refused
// by name. Taken without its profile, it would silently do nothing in a battle.
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { battleUnitSupportProfilesForUnit } from "./unit-feature-support.ts";
import {
  unitLibrary,
  unitMechanicsVariant,
} from "./unit-profile-admission-catalog.test-support.ts";

const attackHitTrigger = () => {
  const push = unitLibrary.requireUnit("mastery_push");
  if (push.kind !== "mastery" || push.mechanics.family !== "on_hit_trigger")
    throw new Error("Expected Push.");
  return push.mechanics.trigger;
};

describe("a Unit Battle doesn't run completely", () => {
  test.each([
    ["mastery_push", "Weapon Mastery Push", { optional: false }],
    ["mastery_sap", "Weapon Mastery Sap", { optional: true }],
    ["mastery_topple", "Weapon Mastery Topple", { optional: false }],
    ["mastery_cleave", "Weapon Mastery Cleave", { optional: false }],
    ["mastery_slow", "Weapon Mastery Slow", { optional: false }],
    ["mastery_graze", "Weapon Mastery Graze", { trigger: attackHitTrigger() }],
    ["mastery_vex", "Weapon Mastery", { optional: true }],
    ["mastery_nick", "Weapon Mastery", { family: "synthetic_family" }],
    ["species_halfling_luck", "D20 Test natural-1 reroll", { optional: false }],
    [
      "species_halfling_nimbleness",
      "creature-space movement permission",
      { canStopInOccupiedSpace: true },
    ],
    [
      "species_halfling_naturally_stealthy",
      "Hide action obscurement permission",
      { action: "search" },
    ],
    [
      "species_elf_trance",
      "sleepless",
      { sleep: { needed: true, magicCanImpose: true } },
    ],
  ])("%s is refused as %s", (unitId, hook, patch) => {
    const unit = unitLibrary.requireUnit(unitId);
    const changed = unitMechanicsVariant(unit, {
      id: `synthetic_partial_${unitId}`,
      mechanics: { ...("mechanics" in unit ? unit.mechanics : {}), ...patch },
    });

    expect(Result.isSuccess(battleUnitSupportProfilesForUnit({ unit }))).toBe(
      true,
    );
    expect(battleUnitSupportProfilesForUnit({ unit: changed })).toMatchObject(
      Result.fail({
        message: `Unsupported battle ${hook} Unit hook: ${changed.id}.`,
      }),
    );
  });
});
