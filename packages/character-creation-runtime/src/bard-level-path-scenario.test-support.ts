import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassChoiceReplacement,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const bardClassUnitId = unitId("class_bard");
const bardChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(bardClassUnitId, choiceKey);
export const bardPreparedSpells = bardChoice(CLASS_PREPARED_SPELL_CHOICE_KEY);
export const bardPreparedSpellSwap = (
  replaceOptionId: string,
  selectedOptionId: string,
): ClassChoiceReplacement => ({
  unitId: bardClassUnitId,
  choiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  replaceOptionId,
  selectedOptionId,
});
export const bardLevelTenSwap = bardPreparedSpellSwap("sleep", "revivify");

const bardSlots = (fifthLevelSlots: number) => [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: fifthLevelSlots },
];
export const bardExpertise = classChoice(
  unitId("bard_expertise"),
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
);

export const bardLevelPathScenario = {
  draftIdStem: "bard-level-path",
  classUnitId: bardClassUnitId,
  standardArrayAssignment: {
    str: 8,
    dex: 14,
    con: 13,
    int: 10,
    wis: 12,
    cha: 15,
  },
  levels: {
    8: {
      choices: [
        bardPreparedSpells([
          "charm_person",
          "cure_wounds",
          "faerie_fire",
          "healing_word",
          "sleep",
          "hold_person",
          "invisibility",
          "suggestion",
          "dispel_magic",
          "hypnotic_pattern",
          "fear",
          "slow",
        ]),
        bardChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "performance",
          "persuasion",
          "perception",
        ]),
        bardChoice(CLASS_TOOL_PROFICIENCY_CHOICE_KEY)([
          "tool:tool_lute",
          "tool:tool_flute",
          "tool:tool_drum",
        ]),
        bardChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_bard_college_of_lore",
        ]),
        bardChoice(CLASS_CANTRIP_CHOICE_KEY)([
          "light",
          "minor_illusion",
          "vicious_mockery",
        ]),
        bardExpertise(["performance", "persuasion"]),
        classChoice(
          unitId("bard_bonus_proficiencies"),
          CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
        )(["arcana", "history", "insight"]),
        classChoice(
          unitId("bard_magical_discoveries"),
          "chosen_prepared_spell_access",
        )(["bless", "shield"]),
        ...abilityScoreImprovementDecisions(
          unitId("bard_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:cha:+2:max20" },
            {
              increaseOptionId: "ability_score:dex:+2:max20",
              grantLevel: 8,
            },
          ],
        ),
      ],
    },
    9: {
      choices: [
        bardPreparedSpells(["major_image", "tongues"]),
        bardExpertise(["perception", "insight"], 9),
      ],
    },
    10: {
      choices: [
        bardPreparedSpells(["fireball"]),
        bardChoice(CLASS_CANTRIP_CHOICE_KEY)(["mage_hand"]),
      ],
      replacements: [bardLevelTenSwap],
    },
  },
  // SRD 5.2.1 Bard table, d8 Hit Die, fixed gains, Constitution 14 (+2).
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 4,
      gainedFeatureUnitIds: [],
      resourceUnitIds: [unitId("bard_bardic_inspiration")],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 3,
        preparedSpellCount: 14,
        spellSlots: bardSlots(1),
      },
    },
    10: {
      hitPointMaximum: 73,
      hitDice: 10,
      expertiseCount: 4,
      gainedFeatureUnitIds: [unitId("bard_magical_secrets")],
      resourceUnitIds: [unitId("bard_bardic_inspiration")],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 4,
        preparedSpellCount: 15,
        spellSlots: bardSlots(2),
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
