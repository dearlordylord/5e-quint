import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
} from "./class-level-path-comparison.test-support.ts";
import { classFeaturePreparedSpellAccessesForBuild } from "./class-feature-prepared-spells.ts";
import type { CharacterBuild } from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import { characterBuildSorcererMetamagicFacts } from "./sorcerer-metamagic.ts";
import {
  levelEightMetamagicOptions,
  levelTenMetamagicOptions,
  sorcererCantrips,
  sorcererLevelPathScenario as sorcerer,
  sorcererMetamagic,
} from "./sorcerer-level-path-scenario.test-support.ts";

function draconicSpells(build: CharacterBuild) {
  return classFeaturePreparedSpellAccessesForBuild({ build, unitLibrary }).find(
    ({ sourceUnitId }) => sourceUnitId === "sorcerer_draconic_spells",
  )?.spellIds;
}

function chosenSorcererSpells(build: CharacterBuild) {
  const source = build.spellcasting?.sources.find(
    ({ sourceUnitId }) => sourceUnitId === sorcerer.classUnitId,
  );
  return [...(source?.cantrips ?? []), ...(source?.preparedSpells ?? [])];
}

function metamagicOptions(build: CharacterBuild) {
  return Result.getOrThrow(
    characterBuildSorcererMetamagicFacts({ build, unitLibrary }),
  )?.knownOptions.map(({ optionId }) => optionId);
}

function bothPaths(level: 9 | 10) {
  const advanced = ([9, 10] as const)
    .filter((l) => l <= level)
    .reduce(
      (build, l) =>
        Result.getOrThrow(
          advanceClassLevelPathBuild(sorcerer, unitLibrary, build, l),
        ),
      createClassLevelPathBuild(sorcerer, unitLibrary, 8),
    );
  return [
    createClassLevelPathBuild(sorcerer, unitLibrary, level),
    advanced,
  ] as const;
}

describe("Sorcerer 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(sorcerer, unitLibrary);
  });

  test("Draconic Spells adds Legend Lore and Summon Dragon at 9 on both paths", () => {
    expect(
      draconicSpells(createClassLevelPathBuild(sorcerer, unitLibrary, 8)),
    ).not.toContain("legend_lore");
    for (const level of [9, 10] as const)
      for (const build of bothPaths(level)) {
        expect(draconicSpells(build)).toEqual(
          expect.arrayContaining(["legend_lore", "summon_dragon"]),
        );
        expect(
          chosenSorcererSpells(build).filter((spellId) =>
            draconicSpells(build)?.includes(spellId),
          ),
          "chosen spells that Draconic Spells already prepares",
        ).toEqual([]);
      }
  });

  test("knows two Metamagic options at 9 and two more at 10 on both paths", () => {
    for (const build of bothPaths(9))
      expect(metamagicOptions(build)).toEqual(levelEightMetamagicOptions);
    for (const build of bothPaths(10))
      expect([...(metamagicOptions(build) ?? [])].sort()).toEqual(
        [...levelEightMetamagicOptions, ...levelTenMetamagicOptions].sort(),
      );
  });
});

describe("Sorcerer 10 rejects a wrong decision, keeps the level-9 sheet, and accepts a retry", () => {
  test.each([
    {
      gain: "a Metamagic option it already knows",
      decision: sorcererMetamagic([
        levelEightMetamagicOptions[0],
        levelTenMetamagicOptions[0],
      ]),
      failure: {
        code: "duplicateSorcererMetamagicOption",
        optionId: levelEightMetamagicOptions[0],
      },
      creationCode: "duplicateChoice",
    },
    {
      gain: "one Metamagic option",
      decision: sorcererMetamagic([levelTenMetamagicOptions[0]]),
      failure: {
        code: "invalidSorcererMetamagicGainCount",
        expectedGains: 2,
        actualGains: 1,
      },
      creationCode: "tooFewChoices",
    },
    {
      gain: "a cantrip it already knows",
      decision: sorcererCantrips(["light"]),
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "light",
      },
      creationCode: "invalidChoice",
    },
  ])("$gain", ({ decision, failure, creationCode }) => {
    expectInvalidDecisionRejected(sorcerer, unitLibrary, {
      level: 10,
      decision,
      failure,
      creationFailure: { tag: "illegalFill", code: creationCode },
    });
  });
});
