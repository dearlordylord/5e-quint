import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import {
  characterBuildFeatureUnitIds,
  characterBuildResources,
} from "./index.ts";
import {
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  type ClassChoiceDecision,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const weaponMasteries = (
  optionIds: readonly string[],
): ClassChoiceDecision => ({
  unitId: unitId("fighter_weapon_mastery"),
  choiceKey: WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
  optionIds,
});

const championBuildResourceUnitIds = [
  unitId("fighter_action_surge"),
  unitId("fighter_second_wind"),
];

const fighter = {
  draftIdStem: "fighter-champion-level-path",
  classUnitId: unitId("class_fighter"),
  standardArrayAssignment: {
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 10,
    cha: 12,
  },
  levels: {
    8: {
      choices: [
        {
          unitId: unitId("class_fighter"),
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["perception", "survival"],
        },
        {
          unitId: unitId("class_fighter"),
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_fighter_champion"],
        },
        {
          unitId: unitId("fighter_fighting_style"),
          choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
          optionIds: ["defense"],
        },
        {
          unitId: unitId("fighter_additional_fighting_style"),
          choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
          optionIds: ["feat_archery"],
        },
        weaponMasteries([
          "weapon_longsword",
          "weapon_spear",
          "weapon_flail",
          "weapon_greataxe",
        ]),
        ...abilityScoreImprovementDecisions(
          unitId("fighter_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:str:+2:max20" },
            { increaseOptionId: "ability_score:int:+2:max20", grantLevel: 6 },
            { increaseOptionId: "ability_score:int:+2:max20", grantLevel: 8 },
          ],
        ),
      ],
    },
    9: { choices: [] },
    10: { choices: [weaponMasteries(["weapon_quarterstaff"])] },
  },
  // SRD 5.2 Fighter table, d10 Hit Die, fixed gains, Constitution 14 (+2).
  table: {
    9: {
      hitPointMaximum: 76,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [
        unitId("fighter_indomitable"),
        unitId("fighter_tactical_master"),
      ],
      resourceUnitIds: championBuildResourceUnitIds,
      spellcasting: { kind: "none" },
    },
    10: {
      hitPointMaximum: 84,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("fighter_heroic_warrior")],
      resourceUnitIds: championBuildResourceUnitIds,
      spellcasting: { kind: "none" },
    },
  },
} as const satisfies ClassLevelPathScenario;

const featureIds = (level: 8 | 9 | 10) =>
  characterBuildFeatureUnitIds(
    createClassLevelPathBuild(fighter, unitLibrary, level),
    unitLibrary,
  );

describe("Fighter Champion 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(fighter, unitLibrary);
  });

  test("Indomitable arrives at 9 and Heroic Warrior at 10", () => {
    expect(featureIds(8)).not.toContain("fighter_indomitable");
    expect(featureIds(8)).not.toContain("fighter_tactical_master");
    expect(featureIds(9)).not.toContain("fighter_heroic_warrior");
    expect(featureIds(10)).toEqual(
      expect.arrayContaining([
        "fighter_indomitable",
        "fighter_tactical_master",
        "fighter_heroic_warrior",
      ]),
    );
  });

  test("a Fighter 10 without the Champion selection has no Champion feature", () => {
    const build = createClassLevelPathBuild(fighter, unitLibrary, 10);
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
    expect(characterBuildResources(withoutChampion, unitLibrary)).toHaveLength(
      championBuildResourceUnitIds.length,
    );
  });

  test("a repeated Weapon Mastery at 10 is rejected, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(fighter, unitLibrary, {
      level: 10,
      decision: weaponMasteries(["weapon_longsword"]),
      failure: { message: expect.stringContaining("must not duplicate") },
    });
  });
});
