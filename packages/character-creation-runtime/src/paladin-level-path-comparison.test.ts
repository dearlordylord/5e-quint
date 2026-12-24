import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { classFeaturePreparedSpellAccessesForBuild } from "./class-feature-prepared-spells.ts";
import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import type { CharacterBuild } from "./index.ts";
import {
  paladinLevelPathScenario as paladin,
  paladinPreparedSpells as preparedSpells,
} from "./paladin-level-path-scenario.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const alwaysPrepared = (build: CharacterBuild) =>
  classFeaturePreparedSpellAccessesForBuild({ build, unitLibrary }).flatMap(
    ({ spellIds }) => spellIds,
  );
const levelNineOathSpells = ["beacon_of_hope", "dispel_magic"];

describe("Paladin of Devotion 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(paladin, unitLibrary);
  });

  test("Beacon of Hope and Dispel Magic are always prepared from 9 on both paths, not at 8", () => {
    const eight = createClassLevelPathBuild(paladin, unitLibrary, 8);
    for (const spellId of levelNineOathSpells)
      expect(alwaysPrepared(eight)).not.toContain(spellId);

    const nine = Result.getOrThrow(
      advanceClassLevelPathBuild(paladin, unitLibrary, eight, 9),
    );
    for (const build of [
      nine,
      createClassLevelPathBuild(paladin, unitLibrary, 9),
      createClassLevelPathBuild(paladin, unitLibrary, 10),
    ])
      expect(alwaysPrepared(build)).toEqual(
        expect.arrayContaining(levelNineOathSpells),
      );
  });

  test("Faithful Steed keeps Find Steed always prepared at 8, 9 and 10", () => {
    for (const level of [8, 9, 10] as const)
      expect(
        alwaysPrepared(createClassLevelPathBuild(paladin, unitLibrary, level)),
      ).toContain("find_steed");
  });

  test("both paths reject a spell outside the Paladin list, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(paladin, unitLibrary, {
      level: 9,
      decision: preparedSpells(["revivify", "fireball"]),
      failure: {
        code: "invalidListPreparedSpellChoice",
        spellId: "fireball",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("both paths reject one new prepared spell instead of two", () => {
    expectInvalidDecisionRejected(paladin, unitLibrary, {
      level: 9,
      decision: preparedSpells(["revivify"]),
      failure: { code: "invalidListPreparedSpellGainCount" },
      creationFailure: { tag: "illegalFill" },
    });
  });
});
