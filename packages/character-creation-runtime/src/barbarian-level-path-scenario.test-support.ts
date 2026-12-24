import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  EQUIPMENT_PURCHASE_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const barbarianClassUnitId = unitId("class_barbarian");
const barbarianChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(barbarianClassUnitId, choiceKey);
export const barbarianWeaponMasteries = classChoice(
  unitId("barbarian_weapon_mastery"),
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
);

export const barbarianLevelPathScenario = {
  draftIdStem: "barbarian-berserker-level-path",
  classUnitId: barbarianClassUnitId,
  standardArrayAssignment: {
    str: 15,
    dex: 14,
    con: 13,
    int: 8,
    wis: 12,
    cha: 10,
  },
  levels: {
    8: {
      choices: [
        barbarianChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "athletics",
          "perception",
        ]),
        barbarianChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_barbarian_path_of_the_berserker",
        ]),
        barbarianChoice(EQUIPMENT_PURCHASE_CHOICE_KEY)(["weapon_longsword"]),
        barbarianWeaponMasteries([
          "weapon_longsword",
          "weapon_spear",
          "weapon_greataxe",
        ]),
        ...abilityScoreImprovementDecisions(
          unitId("barbarian_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:str:+2:max20" },
            { increaseOptionId: "ability_score:con:+2:max20", grantLevel: 8 },
          ],
        ),
      ],
    },
    9: { choices: [] },
    10: { choices: [barbarianWeaponMasteries(["weapon_flail"])] },
  },
  // SRD 5.2 Barbarian table, d12 Hit Die, fixed gains, Constitution 16 (+3).
  table: {
    9: {
      hitPointMaximum: 95,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("barbarian_brutal_strike")],
      resourceUnitIds: [unitId("barbarian_rage")],
      spellcasting: { kind: "none" },
    },
    10: {
      hitPointMaximum: 105,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("barbarian_retaliation")],
      resourceUnitIds: [unitId("barbarian_rage")],
      spellcasting: { kind: "none" },
    },
  },
} as const satisfies ClassLevelPathScenario;
