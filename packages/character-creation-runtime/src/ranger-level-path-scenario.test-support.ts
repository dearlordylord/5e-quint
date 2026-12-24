import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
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
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const rangerClassUnitId = unitId("class_ranger");
const rangerChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(rangerClassUnitId, choiceKey);
const preparedSpells = rangerChoice(CLASS_PREPARED_SPELL_CHOICE_KEY);
const rangerSpellSlots = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 2 },
];

export const rangerLevelNineExpertise = classChoice(
  unitId("ranger_expertise"),
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
)(["perception", "survival"]);

export const rangerLevelPathScenario = {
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
        rangerChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "animal_handling",
          "perception",
          "survival",
        ]),
        rangerChoice(CLASS_SUBCLASS_CHOICE_KEY)(["subclass_ranger_hunter"]),
        classChoice(
          unitId("ranger_deft_explorer"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )(["athletics"]),
        classChoice(
          unitId("ranger_deft_explorer"),
          CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
        )(["Elvish", "Gnomish"]),
        classChoice(
          unitId("ranger_fighting_style"),
          RANGER_FIGHTING_STYLE_CHOICE_KEY,
        )(["druidic_warrior"]),
        classChoice(
          unitId("ranger_fighting_style"),
          CLASS_CANTRIP_CHOICE_KEY,
        )(["guidance", "starry_wisp"]),
        classChoice(
          unitId("ranger_weapon_mastery"),
          WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
        )(["weapon_longsword", "weapon_spear"]),
        classChoice(
          unitId("ranger_hunters_prey"),
          HUNTERS_PREY_CHOICE_KEY,
        )(["colossus_slayer"]),
        classChoice(
          unitId("ranger_defensive_tactics"),
          "attack_roll_defense_choice",
        )(["multiattack_defense"]),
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
        rangerLevelNineExpertise,
      ],
    },
    10: { choices: [] },
  },
  // SRD 5.2 Ranger table, d10 Hit Die, fixed gains, Constitution 15 (+2)
  // after Soldier's +1; the two cantrips are Druidic Warrior's.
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
