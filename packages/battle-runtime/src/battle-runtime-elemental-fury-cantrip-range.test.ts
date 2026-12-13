// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test unit-feature.class-cantrip-damage-modifier
import { movementFeet } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";
import { testCharacterD20Statistics } from "./battle-runtime-test-d20-statistics.ts";
import { battleResolutionHolesForTest } from "./battle-runtime.test-support.ts";
import { chosenElementalFury } from "./elemental-fury.test-support.ts";
import {
  sacredFlameUnitId,
  spellCasterId,
  spellTargetId,
} from "./unit-profile-admission-catalog.test-support.ts";
import { requireHole } from "./unit-profile-admission-creature-fixture.test-support.ts";
import { spellBattle } from "./unit-profile-admission-spell-battle.test-support.ts";
import {
  spellAct,
  spellTargetFill,
} from "./unit-profile-admission-spell-fill.test-support.ts";
import { spellRecord } from "./unit-profile-admission-spell-record.test-support.ts";
import { resolveBattleSubject } from "./unit-profile-admission.test-support.ts";

const POISON_SPRAY_UNIT_ID = "poison_spray";

function potentSpellcastingDruid(druidLevel: number, cantripId: string) {
  const casterClassLevels = [
    { className: "druid", level: druidLevel },
  ] as const;
  const fury = chosenElementalFury("potent_spellcasting", casterClassLevels);
  return spellBattle({
    cantrips: [spellRecord(cantripId)],
    casterClassLevels,
    casterSpellcastingSourceClassName: "druid",
    casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
    casterUnitRefs: [fury.unitRef],
    casterUnitFeatures: [fury.feature],
  });
}

/** Poison Spray aimed at a target 200 feet away: its next holes, or "invalid". */
function poisonSprayAt200Feet(druidLevel: number): string {
  const session = potentSpellcastingDruid(druidLevel, POISON_SPRAY_UNIT_ID);
  const act = spellAct({ session, spellId: POISON_SPRAY_UNIT_ID });
  const fill = spellTargetFill(
    requireHole(act.initialHoles, "targetChoice"),
    POISON_SPRAY_UNIT_ID,
    spellCasterId,
    spellTargetId,
  );
  const result = resolveBattleSubject({
    state: session.state,
    subject: act.subject,
    fills: [
      {
        ...fill,
        spatialFacts: (fill.spatialFacts ?? []).map((fact) =>
          fact.kind === "spellTarget"
            ? { ...fact, distanceFeet: movementFeet(200) }
            : fact,
        ),
      },
    ],
  });
  return result.tag === "needsHoles"
    ? battleResolutionHolesForTest(result)
        .map((hole) => hole.kind)
        .join(",")
    : result.tag;
}

/**
 * The range a target of the cantrip must be within, for a Druid of the given
 * level who chose the given Elemental Fury option, casting through the named
 * class's spellcasting (with a level in it if it is not Druid).
 */
function cantripTargetRangeFeet(input: {
  readonly druidLevel: number;
  readonly optionId: Parameters<typeof chosenElementalFury>[0];
  readonly cantripId: string;
  readonly spellcastingClassName: "druid" | "cleric";
}): number | undefined {
  const druid = { className: "druid", level: input.druidLevel } as const;
  const casterClassLevels =
    input.spellcastingClassName === "druid"
      ? ([druid] as const)
      : ([druid, { className: "cleric", level: 1 }] as const);
  const fury = chosenElementalFury(input.optionId, casterClassLevels);
  const session = spellBattle({
    cantrips: [spellRecord(input.cantripId)],
    casterClassLevels,
    casterSpellcastingSourceClassName: input.spellcastingClassName,
    casterD20Statistics: testCharacterD20Statistics({ wis: 16 }),
    casterUnitRefs: [fury.unitRef],
    casterUnitFeatures: [fury.feature],
  });
  const act = spellAct({ session, spellId: input.cantripId });
  return requireHole(act.initialHoles, "targetChoice")
    .spellTargetSpatialFactRequest?.rangeFeet;
}

describe("Improved Elemental Fury: Potent Spellcasting range", () => {
  test("a Druid 15 who chose Potent Spellcasting casts Poison Spray at 330 feet", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 15,
        optionId: "potent_spellcasting",
        cantripId: POISON_SPRAY_UNIT_ID,
        spellcastingClassName: "druid",
      }),
    ).toBe(330);
  });

  test.each([
    { druidLevel: 14, optionId: "potent_spellcasting" as const },
    { druidLevel: 15, optionId: "primal_strike" as const },
  ])(
    "a Druid $druidLevel who chose $optionId casts Poison Spray at 30 feet",
    ({ druidLevel, optionId }) => {
      expect(
        cantripTargetRangeFeet({
          druidLevel,
          optionId,
          cantripId: POISON_SPRAY_UNIT_ID,
          spellcastingClassName: "druid",
        }),
      ).toBe(30);
    },
  );

  test("a cantrip cast through another class's spellcasting keeps its range", () => {
    expect(
      cantripTargetRangeFeet({
        druidLevel: 15,
        optionId: "potent_spellcasting",
        cantripId: sacredFlameUnitId,
        spellcastingClassName: "cleric",
      }),
    ).toBe(60);
  });

  test("the increased range admits a target 200 feet away only from Druid level 15", () => {
    expect(poisonSprayAt200Feet(15)).toBe("attackRoll");
    expect(poisonSprayAt200Feet(14)).toBe("invalid");
  });
});
