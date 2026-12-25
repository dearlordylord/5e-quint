import { describe, expect, test } from "vitest";

import {
  characterBuildFeatureUnitIds,
  characterBuildResources,
} from "./index.ts";
import {
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  ORC_RESOURCE_UNIT_IDS,
} from "./class-level-path-comparison.test-support.ts";
import {
  championBuildResourceUnitIds,
  fighterLevelPathScenario,
  fighterWeaponMasteries,
} from "./fighter-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

describe("Fighter Champion 9, 10 and 11: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(fighterLevelPathScenario, unitLibrary, 11);
  });

  test("a Fighter 10 without the Champion selection has no Champion feature", () => {
    const build = createClassLevelPathBuild(
      fighterLevelPathScenario,
      unitLibrary,
      10,
    );
    const withoutChampion = {
      ...build,
      features: build.features.filter(
        (feature) =>
          feature.kind !== "selectedClassChoice" ||
          feature.unitId !== "subclass_fighter_champion",
      ),
    };
    const unitIds = characterBuildFeatureUnitIds(withoutChampion, unitLibrary);
    expect(unitIds).not.toContain("fighter_heroic_warrior");
    expect(unitIds).not.toContain("fighter_improved_critical");
    expect(unitIds).toContain("fighter_indomitable");
    expect(
      characterBuildResources(withoutChampion, unitLibrary)
        .map((resource) => resource.unitId)
        .sort(),
    ).toEqual(
      [...championBuildResourceUnitIds, ...ORC_RESOURCE_UNIT_IDS].sort(),
    );
  });

  test("a repeated Weapon Mastery at 10 is rejected, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(fighterLevelPathScenario, unitLibrary, {
      level: 10,
      decision: fighterWeaponMasteries(["weapon_longsword"]),
      failure: { message: expect.stringContaining("must not duplicate") },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });
});
