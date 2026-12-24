// KERNEL-COVERAGE: parity-witness CREATION.MULTICLASS.PREREQUISITE_ADMISSION
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Option, Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  characterCreationIssueMessage,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  progressionClassLevels,
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { multiclassPrerequisiteShortfall } from "./multiclass-prerequisites.ts";
import { CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY } from "./phase1-manifest.ts";
import { fixedProgressionForClassPath } from "./support-gates.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testAbilityScoreAssignment,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;
const rogue = classUnitId(unitId("class_rogue"));
const fighter = classUnitId(unitId("class_fighter"));
const wizard = classUnitId(unitId("class_wizard"));
const monk = classUnitId(unitId("class_monk"));
const paladin = classUnitId(unitId("class_paladin"));
const barbarian = classUnitId(unitId("class_barbarian"));

type Scores = Parameters<typeof testAbilityScoreAssignment>[0];

/** The Soldier background then adds 2 to Strength and 1 to Constitution. */
const FIGHTER_WIZARD_SCORES = {
  str: 8,
  dex: 14,
  con: 10,
  int: 13,
  wis: 12,
  cha: 15,
} as const satisfies Scores;

const WISDOM_TWELVE = {
  str: 13,
  dex: 15,
  con: 14,
  int: 10,
  wis: 12,
  cha: 8,
} as const satisfies Scores;

const ASI_SCORE_SOURCE = testUnitChoiceSourceKey(
  unitId("rogue_ability_score_improvement_l4"),
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
);
const WISDOM_PLUS_TWO = creationChoiceOptionId("ability_score:wis:+2:max20");

function finalize(
  classPath: Parameters<typeof fixedProgressionForClassPath>[0],
  standardArrayAssignment: Scores,
  preferredOptionIdsBySource: NonNullable<
    Parameters<
      typeof completeSupportedProgressionDraft
    >[0]["preferredOptionIdsBySource"]
  > = {},
) {
  return finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: "draft:multiclass-prerequisites",
      unitLibrary,
      fixtureOptionIds: manifestFixtureOptionIds,
      progression: fixedProgressionForClassPath(classPath),
      standardArrayAssignment,
      preferredOptionIdsBySource,
    }),
    unitLibrary,
  });
}

function finalizedBuild(...input: Parameters<typeof finalize>): CharacterBuild {
  const result = finalize(...input);
  if (result.tag !== "ready") {
    throw new Error(`Expected a build: ${JSON.stringify(result)}`);
  }
  return result.build;
}

function unmetPrerequisites(
  gainedClassUnitId: string,
  unmetClassUnitIds: readonly string[],
) {
  return {
    tag: "invalid",
    issues: [
      {
        tag: "illegalFinalization",
        cause: {
          tag: "multiclassPrerequisitesNotMet",
          gainedClassUnitId,
          unmetClassUnitIds,
        },
      },
    ],
  };
}

function gainLevel(
  build: CharacterBuild,
  gainedClassUnitId: typeof fighter,
  gainedChoices?: Parameters<
    typeof advanceCharacterBuildClassLevel
  >[0]["levelGain"]["gainedChoices"],
) {
  return advanceCharacterBuildClassLevel({
    build,
    unitLibrary,
    levelGain: {
      tag: "classLevelGain",
      classUnitId: gainedClassUnitId,
      hitPointRule: { tag: "fixedHigherLevelGain" },
      ...(gainedChoices === undefined ? {} : { gainedChoices }),
    },
  });
}

describe("multiclass prerequisites", () => {
  test("creation accepts a new class at a score of exactly 13", () => {
    // Fighter needs Strength or Dexterity: Dexterity 14 is enough.
    expect(
      finalizedBuild([fighter, wizard], FIGHTER_WIZARD_SCORES).abilityScores,
    ).toMatchObject({ str: 10, dex: 14, int: 13 });
  });

  test("creation rejects a new class whose primary ability is below 13", () => {
    const result = finalize([fighter, wizard], {
      ...FIGHTER_WIZARD_SCORES,
      int: 12,
      wis: 13,
    });

    expect(result).toEqual(
      unmetPrerequisites("class_wizard", ["class_wizard"]),
    );
    if (result.tag !== "invalid") return;
    expect(result.issues.map(characterCreationIssueMessage)).toEqual([
      "Gaining class_wizard as a new class requires a score of at least 13 in the primary ability of that class and of every current class. Not met for: class_wizard.",
    ]);
  });

  test("creation rejects a new class when a current class falls short", () => {
    expect(
      finalize([wizard, fighter], {
        ...FIGHTER_WIZARD_SCORES,
        int: 12,
        wis: 13,
      }),
    ).toEqual(unmetPrerequisites("class_fighter", ["class_wizard"]));
  });

  test("creation needs every primary ability of a class that has two", () => {
    expect(
      finalize([fighter, paladin], {
        str: 8,
        dex: 14,
        con: 13,
        int: 12,
        wis: 10,
        cha: 15,
      }),
    ).toEqual(unmetPrerequisites("class_paladin", ["class_paladin"]));
  });

  test("creation counts the background's ability score increase", () => {
    // Strength 12 + 2 from the background; Dexterity stays below 13.
    expect(
      finalizedBuild([fighter, wizard], {
        str: 12,
        dex: 10,
        con: 14,
        int: 15,
        wis: 13,
        cha: 8,
      }).abilityScores,
    ).toMatchObject({ str: 14, dex: 10 });
  });

  test("restoring a saved character applies the same rule", () => {
    const build = finalizedBuild([fighter, wizard], FIGHTER_WIZARD_SCORES);
    const retained = Result.getOrThrow(
      retainCharacterBuild({ build, unitLibrary }),
    );
    const { creation } = retained.development;

    expect(
      restoreCharacterBuild({
        unitLibrary,
        retained: {
          ...retained,
          development: {
            ...retained.development,
            creation: {
              ...creation,
              abilityScoreGeneration: {
                ...creation.abilityScoreGeneration,
                assignedScores: testAbilityScoreAssignment({
                  ...FIGHTER_WIZARD_SCORES,
                  int: 12,
                  wis: 13,
                }),
              },
            },
          },
        },
      }),
    ).toEqual(
      Result.fail({
        tag: "invalidCreation",
        issues: unmetPrerequisites("class_wizard", ["class_wizard"]).issues,
      }),
    );
  });

  test("creation counts the feats of the levels before a new class", () => {
    const rogueMonk = (classPath: Parameters<typeof finalize>[0]) =>
      finalize(classPath, WISDOM_TWELVE, {
        [ASI_SCORE_SOURCE]: [WISDOM_PLUS_TWO],
      });

    // Wisdom 12 rises to 14 with the feat of Rogue 4.
    expect(rogueMonk([rogue, rogue, rogue, rogue, monk])).toMatchObject({
      tag: "ready",
      build: { abilityScores: { wis: 14 } },
    });
    // The same feat comes too late for a Monk level before it.
    expect(rogueMonk([rogue, rogue, rogue, monk, rogue])).toEqual(
      unmetPrerequisites("class_monk", ["class_monk"]),
    );
  });

  test("creation reports each new class that falls short", () => {
    expect(finalize([rogue, monk, wizard], WISDOM_TWELVE)).toEqual({
      tag: "invalid",
      issues: [
        ...unmetPrerequisites("class_monk", ["class_monk"]).issues,
        ...unmetPrerequisites("class_wizard", ["class_monk", "class_wizard"])
          .issues,
      ],
    });
  });

  test("an unsupported class path isn't also called illegal", () => {
    // Restoring refuses the path before it reads the choices, so the score that
    // the level 4 feat raised isn't known.
    const retained = Result.getOrThrow(
      retainCharacterBuild({
        build: finalizedBuild([fighter], {
          ...FIGHTER_WIZARD_SCORES,
          int: 12,
          wis: 13,
        }),
        unitLibrary,
      }),
    );
    const { creation } = retained.development;

    expect(
      restoreCharacterBuild({
        unitLibrary,
        retained: {
          ...retained,
          development: {
            ...retained.development,
            creation: {
              ...creation,
              progression: fixedProgressionForClassPath([
                fighter,
                ...Array.from({ length: 10 }, () => fighter),
                wizard,
              ]),
            },
          },
        },
      }),
    ).toEqual(
      Result.fail({
        tag: "invalidCreation",
        issues: [
          {
            tag: "unsupportedFinalization",
            cause: { tag: "unsupportedProgression" },
          },
          {
            tag: "unsupportedFinalization",
            cause: { tag: "unsupportedEquipmentSelection" },
          },
        ],
      }),
    );
  });

  test("a level gain rejects a new class whose primary ability is below 13", () => {
    const build = finalizedBuild([wizard], {
      ...FIGHTER_WIZARD_SCORES,
      int: 12,
      wis: 13,
    });

    expect(gainLevel(build, barbarian)).toEqual(
      Result.fail({
        code: "multiclassPrerequisitesNotMet",
        gainedClassUnitId: "class_barbarian",
        unmetClassUnitIds: ["class_wizard", "class_barbarian"],
        message:
          "Gaining class_barbarian as a new class requires a score of at least 13 in the primary ability of that class and of every current class. Not met for: class_wizard, class_barbarian.",
      }),
    );
  });

  test("a level gain counts the feats of earlier levels", () => {
    const rogueThree = finalizedBuild([rogue, rogue, rogue], WISDOM_TWELVE);
    expect(gainLevel(rogueThree, monk)).toMatchObject(
      Result.fail({
        code: "multiclassPrerequisitesNotMet",
        unmetClassUnitIds: ["class_monk"],
      }),
    );

    const rogueFour = Result.getOrThrow(
      gainLevel(rogueThree, rogue, [
        {
          kind: "feat",
          featureUnitId: unitId("rogue_ability_score_improvement_l4"),
          grantLevel: characterClassLevel(4),
          selectedFeatUnitId: unitId("feat_ability_score_improvement"),
          abilityScoreIncreaseOptionId: WISDOM_PLUS_TWO,
        },
      ]),
    );
    expect(
      progressionClassLevels(
        Result.getOrThrow(gainLevel(rogueFour, monk)).progression,
      ),
    ).toEqual([
      { classUnitId: "class_rogue", classLevel: 4 },
      { classUnitId: "class_monk", classLevel: 1 },
    ]);
  });

  test("another level in an owned class asks nothing", () => {
    expect(
      multiclassPrerequisiteShortfall({
        abilityScores: testAbilityScoreAssignment({
          str: 8,
          dex: 8,
          con: 8,
          int: 8,
          wis: 8,
          cha: 8,
        }),
        currentClassUnitIds: [fighter, wizard],
        gainedClassUnitId: wizard,
        unitLibrary,
      }),
    ).toEqual(Option.none());
  });
});
