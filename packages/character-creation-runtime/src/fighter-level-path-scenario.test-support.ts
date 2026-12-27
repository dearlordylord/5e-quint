import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const fighterClassUnitId = unitId("class_fighter");
const fighterChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(fighterClassUnitId, choiceKey);
export const fighterWeaponMasteries = classChoice(
  unitId("fighter_weapon_mastery"),
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
);

export const championBuildResourceUnitIds = [
  unitId("fighter_action_surge"),
  unitId("fighter_second_wind"),
  unitId("fighter_indomitable"),
];

export const fighterLevelPathScenario = {
  draftIdStem: "fighter-champion-level-path",
  classUnitId: fighterClassUnitId,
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
        fighterChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "perception",
          "survival",
        ]),
        fighterChoice(CLASS_SUBCLASS_CHOICE_KEY)(["subclass_fighter_champion"]),
        classChoice(
          unitId("fighter_fighting_style"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )(["defense"]),
        classChoice(
          unitId("fighter_additional_fighting_style"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )(["feat_archery"]),
        fighterWeaponMasteries([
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
    10: { choices: [fighterWeaponMasteries(["weapon_quarterstaff"])] },
    11: { choices: [] },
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
    11: {
      hitPointMaximum: 92,
      hitDice: 11,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("fighter_two_extra_attacks")],
      resourceUnitIds: championBuildResourceUnitIds,
      spellcasting: { kind: "none" },
    },
  },
} as const satisfies ClassLevelPathScenario;
