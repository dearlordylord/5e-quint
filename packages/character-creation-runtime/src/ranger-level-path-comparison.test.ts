import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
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
  advanceClassLevelPathBuild,
  classLevelSheetFacts,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  type ClassChoiceDecision,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const catalog = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalog.tag !== "ok")
  throw new Error("SRD Unit catalog test fixture must build successfully.");
const unitLibrary = catalog.catalog;

const levelEightPreparedSpells = [
  "cure_wounds",
  "ensnaring_strike",
  "goodberry",
  "longstrider",
  "aid",
  "barkskin",
  "lesser_restoration",
].map(unitId);
const levelNinePreparedSpells = [
  ...levelEightPreparedSpells,
  unitId("conjure_animals"),
  unitId("revivify"),
];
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
  name: "ranger-level-path",
  classUnitId: unitId("class_ranger"),
  standardArrayAssignment: {
    str: 13,
    dex: 15,
    con: 14,
    int: 8,
    wis: 12,
    cha: 10,
  },
  preparedSpellChoiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  throughLevelEight: {
    preparedSpells: levelEightPreparedSpells,
    choices: [
      {
        unitId: unitId("class_ranger"),
        choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
        optionIds: ["animal_handling", "perception", "survival"],
      },
      {
        unitId: unitId("class_ranger"),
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
      {
        unitId: unitId("ranger_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
        optionIds: ["feat_ability_score_improvement"],
      },
      {
        unitId: unitId("ranger_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        optionIds: ["ability_score:dex:+2:max20"],
      },
      {
        unitId: unitId("ranger_ability_score_improvement_l8"),
        choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
        optionIds: ["feat_ability_score_improvement"],
      },
      {
        unitId: unitId("ranger_ability_score_improvement_l8"),
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        optionIds: ["ability_score:wis:+2:max20"],
      },
    ],
  },
  levels: {
    9: {
      preparedSpells: levelNinePreparedSpells,
      choices: [levelNineExpertise],
    },
    10: { preparedSpells: levelNinePreparedSpells, choices: [] },
  },
  // SRD 5.2 Ranger table, d10 Hit Die, fixed gains, Constitution 14 (+2).
  table: {
    9: {
      proficiencyBonus: 4,
      hitPointMaximum: 76,
      hitDice: 9,
      expertiseCount: 3,
      gainedFeatureUnitIds: [unitId("ranger_expertise")],
      resourceUnitIds: [],
      preparedSpellCount: 9,
      spellSlots: rangerSpellSlots,
    },
    10: {
      proficiencyBonus: 4,
      hitPointMaximum: 84,
      hitDice: 10,
      expertiseCount: 3,
      gainedFeatureUnitIds: [unitId("ranger_tireless")],
      resourceUnitIds: [unitId("ranger_tireless")],
      preparedSpellCount: 9,
      spellSlots: rangerSpellSlots,
    },
  },
} as const satisfies ClassLevelPathScenario;

describe("Ranger 9 and 10: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(ranger, unitLibrary);
  });

  test("Expertise in an unproficient skill is rejected, the level-8 sheet is unchanged, and a valid retry matches direct creation", () => {
    const levelEight = createClassLevelPathBuild(ranger, unitLibrary, 8);
    const levelEightSnapshot = structuredClone(levelEight);
    const invalid = {
      ...ranger,
      levels: {
        ...ranger.levels,
        9: {
          ...ranger.levels[9],
          choices: [
            { ...levelNineExpertise, optionIds: ["perception", "arcana"] },
          ],
        },
      },
    } satisfies ClassLevelPathScenario;

    const rejected = advanceClassLevelPathBuild(
      invalid,
      unitLibrary,
      levelEight,
      9,
    );

    expect(rejected).toMatchObject({
      _tag: "Failure",
      failure: {
        code: "invalidClassLevelChoices",
        message: expect.stringContaining("legal distinct selections"),
      },
    });
    expect(levelEight).toEqual(levelEightSnapshot);

    const retried = advanceClassLevelPathBuild(
      ranger,
      unitLibrary,
      levelEight,
      9,
    );
    if (Result.isFailure(retried))
      throw new Error(JSON.stringify(retried.failure));
    expect(classLevelSheetFacts(retried.success, unitLibrary)).toEqual(
      classLevelSheetFacts(
        createClassLevelPathBuild(ranger, unitLibrary, 9),
        unitLibrary,
      ),
    );
  });
});
