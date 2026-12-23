import { describe, expect, test } from "vitest";

import { CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY } from "./phase1-manifest.ts";
import {
  classChoice,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  finalizeClassLevelPathDraft,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  rogueLevelPathScenario,
  rogueLevelTenAsiFeatureUnitId,
} from "./rogue-level-path-scenario.test-support.ts";

describe("Rogue 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(rogueLevelPathScenario, unitLibrary);
  });

  test("an Ability Score Improvement past 20 is rejected by both paths, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    const pastTwenty = classChoice(
      rogueLevelTenAsiFeatureUnitId,
      CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
    )(["ability_score:dex:+2:max20"]);
    expectInvalidDecisionRejected(rogueLevelPathScenario, unitLibrary, {
      level: 10,
      decision: pastTwenty,
      failure: { code: "invalidFeatChoiceGains" },
    });
    // Creation accepts the fill and rejects only at finalize, which
    // `creationFailure` cannot express.
    const invalid = {
      ...rogueLevelPathScenario,
      levels: {
        ...rogueLevelPathScenario.levels,
        10: {
          choices: rogueLevelPathScenario.levels[10].choices.map((choice) =>
            choice.choiceKey === pastTwenty.choiceKey ? pastTwenty : choice,
          ),
        },
      },
    } satisfies ClassLevelPathScenario;
    expect(finalizeClassLevelPathDraft(invalid, unitLibrary, 10)).toMatchObject(
      {
        tag: "invalid",
        issues: [
          {
            tag: "characterBuildProjection",
            cause: { tag: "abilityScoreCapExceeded", ability: "dex" },
          },
        ],
      },
    );
  });
});
