import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { characterClassLevel } from "@dnd/shared/game-facts";

import {
  advanceCharacterBuildClassLevel,
  characterBuildFeatureUnitIds,
  classUnitIdFromUnitId,
} from "./index.ts";
import {
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import {
  barbarianLevelPathScenario,
  barbarianWeaponMasteries,
} from "./barbarian-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

describe("Barbarian Berserker 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(barbarianLevelPathScenario, unitLibrary);
  });

  test("a Barbarian 9 does not yet have the level-10 Berserker feature", () => {
    const unitIds = characterBuildFeatureUnitIds(
      createClassLevelPathBuild(barbarianLevelPathScenario, unitLibrary, 9),
      unitLibrary,
    );
    expect(unitIds).not.toContain("barbarian_retaliation");
  });

  test("a repeated Weapon Mastery at 10 is rejected, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(barbarianLevelPathScenario, unitLibrary, {
      level: 10,
      decision: barbarianWeaponMasteries(["weapon_longsword"]),
      failure: { message: expect.stringContaining("must not duplicate") },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("advancing to 10 without the fourth Weapon Mastery is rejected", () => {
    const levelNine = createClassLevelPathBuild(
      barbarianLevelPathScenario,
      unitLibrary,
      9,
    );
    const classUnitId = classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: barbarianLevelPathScenario.classUnitId,
    });
    if (Result.isFailure(classUnitId)) throw new Error("Expected class id.");
    expect(
      advanceCharacterBuildClassLevel({
        build: levelNine,
        unitLibrary,
        levelGain: {
          tag: "classLevelGain",
          classUnitId: classUnitId.success,
          hitPointRule: { tag: "fixedHigherLevelGain" },
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "invalidWeaponMasterySelectionCount",
        classLevel: characterClassLevel(10),
        expectedCount: 4,
        actualCount: 3,
      },
    });
  });
});
