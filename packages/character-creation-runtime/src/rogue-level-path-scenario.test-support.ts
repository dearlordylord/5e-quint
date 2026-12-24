import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const rogueClassUnitId = unitId("class_rogue");
const rogueChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(rogueClassUnitId, choiceKey);
export const rogueLevelTenAsiFeatureUnitId = unitId(
  "rogue_ability_score_improvement_l10",
);

export const rogueLevelPathScenario = {
  draftIdStem: "rogue-level-path",
  classUnitId: rogueClassUnitId,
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
        rogueChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "acrobatics",
          "investigation",
          "perception",
          "stealth",
        ]),
        rogueChoice(CLASS_SUBCLASS_CHOICE_KEY)(["subclass_rogue_thief"]),
        classChoice(
          unitId("rogue_expertise"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )(["acrobatics", "investigation", "perception", "stealth"]),
        classChoice(
          unitId("rogue_thieves_cant"),
          CLASS_FEATURE_LANGUAGE_CHOICE_KEY,
        )(["Elvish"]),
        classChoice(
          unitId("rogue_weapon_mastery"),
          WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
        )(["weapon_dagger", "weapon_shortbow"]),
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
      choices: abilityScoreImprovementDecisions(rogueLevelTenAsiFeatureUnitId, [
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
