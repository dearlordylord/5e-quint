import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  bardCantrips,
  bardExpertise,
  bardLevelPathScenario as bard,
  bardLevelTenSwap as levelTenSwap,
  bardPreparedSpells as preparedSpells,
  bardPreparedSpellSwap as preparedSpellSwap,
} from "./bard-level-path-scenario.test-support.ts";
import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  type ClassChoiceReplacement,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import {
  createCharacterDraft,
  discoverCreationHoles,
  fillCreationHoles,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

function bardSource(build: CharacterBuild) {
  return build.spellcasting?.sources.find(
    (source) => source.sourceUnitId === "class_bard",
  );
}

function advancedToNine(): CharacterBuild {
  return Result.getOrThrow(
    advanceClassLevelPathBuild(
      bard,
      unitLibrary,
      createClassLevelPathBuild(bard, unitLibrary, 8),
      9,
    ),
  );
}

const bardTenWith = (
  gainedSpell: string,
  replacements: readonly ClassChoiceReplacement[] = [levelTenSwap],
) =>
  ({
    ...bard,
    levels: {
      ...bard.levels,
      10: {
        choices: [preparedSpells([gainedSpell]), bard.levels[10].choices[1]],
        replacements,
      },
    },
  }) satisfies ClassLevelPathScenario;

describe("Bard 9: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(bard, unitLibrary, 9);
  });

  test("both paths reject a spell outside the Bard list, keep the level-8 sheet, and accept a retry", () => {
    expectInvalidDecisionRejected(bard, unitLibrary, {
      level: 9,
      decision: preparedSpells(["major_image", "fireball"]),
      failure: {
        code: "invalidListPreparedSpellChoice",
        spellId: "fireball",
      },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });

  test("both paths reject an Expertise skill already chosen at level 2", () => {
    expectInvalidDecisionRejected(bard, unitLibrary, {
      level: 9,
      decision: bardExpertise(["performance", "insight"], 9),
      failure: { code: "invalidClassLevelChoices" },
      creationFailure: { tag: "illegalFill", code: "invalidChoice" },
    });
  });
});

describe("Bard 10 direct creation: Magical Secrets", () => {
  test("both paths agree through 10, including the fourth cantrip, before and after retain/restore", () => {
    expectClassLevelPathsAgree(bard, unitLibrary, 10);
  });

  test.each([
    {
      gain: "no cantrip",
      optionIds: [],
      failure: {
        code: "invalidListPreparedCantripGainCount",
        expectedGains: 1,
        actualGains: 0,
      },
      creationCode: "tooFewChoices",
    },
    {
      gain: "two cantrips",
      optionIds: ["mage_hand", "prestidigitation"],
      failure: {
        code: "invalidListPreparedCantripGainCount",
        expectedGains: 1,
        actualGains: 2,
      },
      creationCode: "tooManyChoices",
    },
    {
      gain: "a cantrip it already knows",
      optionIds: ["light"],
      failure: {
        code: "duplicateListPreparedCantripSelection",
        cantripId: "light",
      },
      creationCode: "invalidChoice",
    },
    {
      gain: "a cantrip outside the Bard list",
      optionIds: ["eldritch_blast"],
      failure: {
        code: "invalidListPreparedCantripChoice",
        cantripId: "eldritch_blast",
      },
      creationCode: "invalidChoice",
    },
  ])(
    "both paths reject $gain at 10, keep the level-9 sheet, and accept a retry",
    ({ optionIds, failure, creationCode }) => {
      expectInvalidDecisionRejected(bard, unitLibrary, {
        level: 10,
        decision: bardCantrips(optionIds),
        failure,
        creationFailure: { tag: "illegalFill", code: creationCode },
      });
    },
  );

  test.each(["fireball", "cone_of_cold"])(
    "prepares %s and Revivify as Bard spells, matching advancement",
    (gainedSpell) => {
      const scenario = bardTenWith(gainedSpell);
      const direct = createClassLevelPathBuild(scenario, unitLibrary, 10);
      const advanced = Result.getOrThrow(
        advanceClassLevelPathBuild(scenario, unitLibrary, advancedToNine(), 10),
      );
      const restored = Result.getOrThrow(
        restoreCharacterBuild({
          retained: Result.getOrThrow(
            retainCharacterBuild({ build: advanced, unitLibrary }),
          ),
          unitLibrary,
        }),
      );

      const expected = [...(bardSource(direct)?.preparedSpells ?? [])].sort();
      expect(expected).toEqual(
        expect.arrayContaining([gainedSpell, "revivify"]),
      );
      expect(expected).not.toContain("sleep");
      for (const build of [advanced, restored])
        expect([...(bardSource(build)?.preparedSpells ?? [])].sort()).toEqual(
          expected,
        );
    },
  );

  test("rejects a spell outside the four lists", () => {
    expect(() =>
      createClassLevelPathBuild(bardTenWith("hex"), unitLibrary, 10),
    ).toThrow("Not enough supported options");
  });

  test("the question says how many spells may come from the other lists, from level 10 on", () => {
    const limitAt = (classLevel: 9 | 10) => {
      const created = createCharacterDraft({ unitLibrary });
      const [progression] = discoverCreationHoles({
        draft: created,
        unitLibrary,
      });
      if (progression === undefined) throw new Error("Expected a class path.");
      return fillCreationHoles({
        draft: created,
        unitLibrary,
        expectedRevision: created.revision,
        fills: [
          {
            kind: "progression",
            holeId: progression.holeId,
            classPath: [
              bard.classUnitId,
              ...Array<typeof bard.classUnitId>(classLevel - 1).fill(
                bard.classUnitId,
              ),
            ],
          },
        ],
      }).holes.flatMap((hole) =>
        hole.kind === "choice" && hole.addedSpellListOptions !== undefined
          ? [hole.addedSpellListOptions]
          : [],
      );
    };
    expect(limitAt(9)).toEqual([]);
    expect(limitAt(10)).toEqual([
      {
        max: 2,
        optionIds: expect.arrayContaining([
          "fireball",
          "revivify",
          "goodberry",
        ]),
      },
    ]);
    expect(limitAt(10)[0]?.optionIds).not.toContain("sleep");
  });

  test("rejects more added-list spells than one gain and one replacement", () => {
    expect(() =>
      createClassLevelPathBuild(
        bardTenWith("fireball", [
          levelTenSwap,
          preparedSpellSwap("charm_person", "counterspell"),
        ]),
        unitLibrary,
        10,
      ),
    ).toThrow("expected at most 2, got 3");
  });
});
