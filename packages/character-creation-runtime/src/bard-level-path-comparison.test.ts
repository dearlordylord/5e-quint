import { characterClassLevel } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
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
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  type CharacterCreationSupportProfile,
} from "./support-gates.ts";

function bardSource(build: CharacterBuild) {
  return build.spellcasting?.sources.find(
    (source) => source.sourceUnitId === "class_bard",
  );
}

// Standard creation stops at Bard 9: advancement to 10 does not yet grant the
// fourth cantrip (dearlordylord/5e-quint#1102).
const bardTenProfile = {
  ...CHARACTER_CREATION_SUPPORT_PROFILE,
  progressionCapabilities: {
    ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities,
    singleClassLevelFrontiers:
      CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities.singleClassLevelFrontiers.map(
        (frontier) =>
          frontier.classUnitId === bard.classUnitId
            ? { ...frontier, throughClassLevel: characterClassLevel(10) }
            : frontier,
      ),
  },
} satisfies CharacterCreationSupportProfile;

const bardThroughTen = {
  ...bard,
  supportProfile: bardTenProfile,
} satisfies ClassLevelPathScenario;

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
    ...bardThroughTen,
    levels: {
      ...bard.levels,
      10: {
        choices: [preparedSpells([gainedSpell]), bard.levels[10].choices[1]],
        replacements,
      },
    },
  }) satisfies ClassLevelPathScenario;

function withoutCantripGain(
  scenario: ReturnType<typeof bardTenWith>,
): ClassLevelPathScenario {
  const levelTen = scenario.levels[10];
  return {
    ...scenario,
    levels: {
      ...scenario.levels,
      10: { ...levelTen, choices: [levelTen.choices[0]] },
    },
  };
}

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
  test.todo(
    "replace with expectClassLevelPathsAgree through 10 once advancement gains the fourth cantrip (dearlordylord/5e-quint#1102)",
  );

  test.each(["fireball", "cone_of_cold"])(
    "prepares %s and Revivify as Bard spells, matching advancement",
    (gainedSpell) => {
      const scenario = bardTenWith(gainedSpell);
      const direct = createClassLevelPathBuild(scenario, unitLibrary, 10);
      const advanced = Result.getOrThrow(
        advanceClassLevelPathBuild(
          withoutCantripGain(scenario),
          unitLibrary,
          advancedToNine(),
          10,
        ),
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
    ).toThrow("preparedSpellListExpansionExceeded");
  });
});
