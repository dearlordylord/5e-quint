import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const levelTenAsiFeatureUnitId = unitId("rogue_ability_score_improvement_l10");
const dexterityPastTwenty = "ability_score:dex:+2:max20";

const rogue = {
  draftIdStem: "rogue-level-path",
  classUnitId: unitId("class_rogue"),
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
          unitId: unitId("class_rogue"),
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["acrobatics", "investigation", "perception", "stealth"],
        },
        {
          unitId: unitId("class_rogue"),
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_rogue_thief"],
        },
        {
          unitId: unitId("rogue_expertise"),
          choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
          optionIds: ["acrobatics", "investigation", "perception", "stealth"],
        },
        {
          unitId: unitId("rogue_thieves_cant"),
          choiceKey: CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
          optionIds: ["Elvish"],
        },
        {
          unitId: unitId("rogue_weapon_mastery"),
          choiceKey: WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
          optionIds: ["weapon_dagger", "weapon_shortbow"],
        },
        ...abilityScoreImprovementDecisions(
          unitId("rogue_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:dex:+2:max20" },
            { increaseOptionId: "ability_score:dex:+2:max20", grantLevel: 8 },
          ],
        ),
      ],
    },
    9: { choices: [] },
    10: {
      choices: abilityScoreImprovementDecisions(levelTenAsiFeatureUnitId, [
        { increaseOptionId: "ability_score:con:+2:max20" },
      ]),
    },
  },
  // SRD 5.2 Rogue table, d8 Hit Die, fixed gains. Constitution is 15 (14, +1
  // from Soldier) until the level-10 Ability Score Improvement makes it 17,
  // which adds 1 HP for each of the ten levels.
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 4,
      gainedFeatureUnitIds: [unitId("rogue_supreme_sneak")],
      resourceUnitIds: [],
      spellcasting: { kind: "none" },
    },
    10: {
      hitPointMaximum: 83,
      hitDice: 10,
      expertiseCount: 4,
      gainedFeatureUnitIds: [unitId("rogue_ability_score_improvement_l10")],
      resourceUnitIds: [],
      spellcasting: { kind: "none" },
    },
  },
} as const satisfies ClassLevelPathScenario;

describe("Rogue 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(rogue, unitLibrary);
  });

  test("an Ability Score Improvement past 20 is rejected by both paths, the level-9 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(rogue, unitLibrary, {
      level: 10,
      decision: {
        unitId: levelTenAsiFeatureUnitId,
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        optionIds: [dexterityPastTwenty],
      },
      failure: { code: "invalidFeatChoiceGains" },
    });
    const invalid = {
      ...rogue,
      levels: {
        ...rogue.levels,
        10: {
          choices: abilityScoreImprovementDecisions(levelTenAsiFeatureUnitId, [
            { increaseOptionId: dexterityPastTwenty },
          ]),
        },
      },
    } satisfies ClassLevelPathScenario;
    expect(() => createClassLevelPathBuild(invalid, unitLibrary, 10)).toThrow(
      "abilityScoreCapExceeded",
    );
  });
});
