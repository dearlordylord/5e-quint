import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";

import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
  RANGER_FIGHTING_STYLE_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  type ClassChoiceDecision,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";

const rangerClassUnitId = unitId("class_ranger");
const preparedSpells = (optionIds: readonly string[]): ClassChoiceDecision => ({
  unitId: rangerClassUnitId,
  choiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  optionIds,
});
const rangerSpellSlots = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 2 },
];

const levelNineExpertise = {
  unitId: unitId("ranger_expertise"),
  choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  optionIds: ["perception", "survival"],
} satisfies ClassChoiceDecision;

const ranger = {
  draftIdStem: "ranger-level-path",
  classUnitId: rangerClassUnitId,
  standardArrayAssignment: {
    str: 13,
    dex: 15,
    con: 14,
    int: 8,
    wis: 12,
    cha: 10,
  },
  preparedSpellChoiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  levels: {
    8: {
      choices: [
        preparedSpells([
          "cure_wounds",
          "ensnaring_strike",
          "goodberry",
          "longstrider",
          "aid",
          "barkskin",
          "lesser_restoration",
        ]),
        {
          unitId: rangerClassUnitId,
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["animal_handling", "perception", "survival"],
        },
        {
          unitId: rangerClassUnitId,
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_ranger_hunter"],
        },
        {
          unitId: unitId("ranger_deft_explorer"),
          choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
          optionIds: ["athletics"],
        },
        {
          unitId: unitId("ranger_deft_explorer"),
          choiceKey: CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
          optionIds: ["Elvish", "Gnomish"],
        },
        {
          unitId: unitId("ranger_fighting_style"),
          choiceKey: RANGER_FIGHTING_STYLE_CHOICE_KEY,
          optionIds: ["druidic_warrior"],
        },
        {
          unitId: unitId("ranger_fighting_style"),
          choiceKey: CLASS_CANTRIP_CHOICE_KEY,
          optionIds: ["guidance", "starry_wisp"],
        },
        {
          unitId: unitId("ranger_weapon_mastery"),
          choiceKey: WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
          optionIds: ["weapon_longsword", "weapon_spear"],
        },
        {
          unitId: unitId("ranger_hunters_prey"),
          choiceKey: HUNTERS_PREY_CHOICE_KEY,
          optionIds: ["colossus_slayer"],
        },
        {
          unitId: unitId("ranger_defensive_tactics"),
          choiceKey: "attack_roll_defense_choice",
          optionIds: ["multiattack_defense"],
        },
        ...abilityScoreImprovementDecisions(
          unitId("ranger_ability_score_improvement_l4"),
          [{ increaseOptionId: "ability_score:dex:+2:max20" }],
        ),
        ...abilityScoreImprovementDecisions(
          unitId("ranger_ability_score_improvement_l8"),
          [{ increaseOptionId: "ability_score:wis:+2:max20" }],
        ),
      ],
    },
    9: {
      choices: [
        preparedSpells(["conjure_animals", "revivify"]),
        levelNineExpertise,
      ],
    },
    10: { choices: [] },
  },
  // SRD 5.2 Ranger table, d10 Hit Die, fixed gains, Constitution 14 (+2);
  // the two cantrips are Druidic Warrior's.
  table: {
    9: {
      hitPointMaximum: 76,
      hitDice: 9,
      expertiseCount: 3,
      gainedFeatureUnitIds: [unitId("ranger_expertise")],
      resourceUnitIds: [],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 2,
        preparedSpellCount: 9,
        spellSlots: rangerSpellSlots,
      },
    },
    10: {
      hitPointMaximum: 84,
      hitDice: 10,
      expertiseCount: 3,
      gainedFeatureUnitIds: [unitId("ranger_tireless")],
      resourceUnitIds: [unitId("ranger_tireless")],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 2,
        preparedSpellCount: 9,
        spellSlots: rangerSpellSlots,
      },
    },
  },
} as const satisfies ClassLevelPathScenario;

describe("Ranger 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(ranger, unitLibrary);
  });

  test("Expertise in an unproficient skill is rejected, the level-8 sheet is unchanged, and a valid retry matches direct creation", () => {
    expectInvalidDecisionRejected(ranger, unitLibrary, {
      level: 9,
      decision: { ...levelNineExpertise, optionIds: ["perception", "arcana"] },
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining("legal distinct selections"),
      },
    });
  });
});
