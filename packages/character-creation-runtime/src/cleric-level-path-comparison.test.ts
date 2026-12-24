import { Result } from "effect";
import { describe, expect, test } from "vitest";

import { classFeaturePreparedSpellAccessesForBuild } from "./class-feature-prepared-spells.ts";
import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import {
  clericCantrips as cantrips,
  clericLevelPathScenario as cleric,
  clericPreparedSpells as preparedSpells,
} from "./cleric-level-path-scenario.test-support.ts";
import type { CharacterBuild } from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const alwaysPrepared = (build: CharacterBuild) =>
  classFeaturePreparedSpellAccessesForBuild({ build, unitLibrary }).flatMap(
    ({ spellIds }) => spellIds,
  );
const levelNineDomainSpells = ["greater_restoration", "mass_cure_wounds"];

describe("Life Domain Cleric 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(cleric, unitLibrary);
  });

  test("Greater Restoration and Mass Cure Wounds are always prepared from 9 on both paths, not at 8", () => {
    const eight = createClassLevelPathBuild(cleric, unitLibrary, 8);
    for (const spellId of levelNineDomainSpells)
      expect(alwaysPrepared(eight)).not.toContain(spellId);

    const nine = Result.getOrThrow(
      advanceClassLevelPathBuild(cleric, unitLibrary, eight, 9),
    );
    for (const build of [
      nine,
      createClassLevelPathBuild(cleric, unitLibrary, 9),
      createClassLevelPathBuild(cleric, unitLibrary, 10),
    ])
      expect(alwaysPrepared(build)).toEqual(
        expect.arrayContaining(levelNineDomainSpells),
      );
  });

  test("both paths reject a spell outside the Cleric list, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(cleric, unitLibrary, {
      level: 9,
      decision: preparedSpells(["flame_strike", "fireball"]),
      failure: {
        code: "invalidListPreparedSpellChoice",
        spellId: "fireball",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("both paths reject a Cleric cantrip learned again at 10, keep the level-9 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(cleric, unitLibrary, {
      level: 10,
      decision: cantrips(["light"]),
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "light",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("advancing to 10 rejects the Thaumaturge cantrip learned again, keeps the level-9 sheet, and accepts a retry", () => {
    expectInvalidDecisionRejected(cleric, unitLibrary, {
      level: 10,
      decision: cantrips(["resistance"]),
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "resistance",
      },
    });
  });
});
