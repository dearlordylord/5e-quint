import { unitId } from "@dnd/shared/game-facts";
import { resourceCount } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { characterBuildMonksFocusFacts } from "./monk-focus.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const monk = {
  draftIdStem: "monk-level-path",
  classUnitId: unitId("class_monk"),
  standardArrayAssignment: {
    str: 8,
    dex: 15,
    con: 14,
    int: 12,
    wis: 13,
    cha: 10,
  },
  levels: {
    8: {
      choices: [
        {
          unitId: unitId("class_monk"),
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["acrobatics", "insight"],
        },
        {
          unitId: unitId("class_monk"),
          choiceKey: CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["tool:tool_lute"],
        },
        {
          unitId: unitId("class_monk"),
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_monk_warrior_of_the_open_hand"],
        },
        ...abilityScoreImprovementDecisions(
          unitId("monk_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:dex:+2:max20" },
            { increaseOptionId: "ability_score:wis:+2:max20", grantLevel: 8 },
          ],
        ),
      ],
    },
    9: { choices: [] },
    10: { choices: [] },
  },
  // SRD 5.2 Monk table, d8 Hit Die, fixed gains, Constitution 15 (14, +1 from
  // Soldier).
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("monk_acrobatic_movement")],
      resourceUnitIds: [
        unitId("monk_monks_focus"),
        unitId("monk_wholeness_of_body"),
      ],
      spellcasting: { kind: "none" },
    },
    10: {
      hitPointMaximum: 73,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [
        unitId("monk_heightened_focus"),
        unitId("monk_self_restoration"),
      ],
      resourceUnitIds: [
        unitId("monk_monks_focus"),
        unitId("monk_wholeness_of_body"),
      ],
      spellcasting: { kind: "none" },
    },
  },
} as const satisfies ClassLevelPathScenario;

describe("Monk 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(monk, unitLibrary);
  });

  test.each([9, 10] as const)(
    "a level-%i Monk has one Focus Point per Monk level",
    (level) => {
      const facts = characterBuildMonksFocusFacts({
        build: createClassLevelPathBuild(monk, unitLibrary, level),
        unitLibrary,
      });
      if (Result.isFailure(facts)) throw new Error(facts.failure.message);

      expect(facts.success?.focusPointUseCount.maximum).toBe(
        resourceCount(level),
      );
    },
  );
});
