import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const monkClassUnitId = unitId("class_monk");
const monkChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(monkClassUnitId, choiceKey);

export const monkLevelPathScenario = {
  draftIdStem: "monk-level-path",
  classUnitId: monkClassUnitId,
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
        monkChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "acrobatics",
          "insight",
        ]),
        monkChoice(CLASS_TOOL_PROFICIENCY_CHOICE_KEY)(["tool:tool_lute"]),
        monkChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_monk_warrior_of_the_open_hand",
        ]),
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
