import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  BLESSED_STRIKES_CHOICE_KEY,
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  DIVINE_ORDER_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const clericClassUnitId = unitId("class_cleric");
const clericChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(clericClassUnitId, choiceKey);
export const clericPreparedSpells = clericChoice(
  CLASS_PREPARED_SPELL_CHOICE_KEY,
);
export const clericCantrips = clericChoice(CLASS_CANTRIP_CHOICE_KEY);
const divineOrder = (choiceKey: UnitChoiceKey) =>
  classChoice(unitId("cleric_divine_order"), choiceKey);

const clericSlots = (fifthLevelSlots: number) => [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: fifthLevelSlots },
];

export const clericLevelPathScenario = {
  draftIdStem: "cleric-life-level-path",
  classUnitId: clericClassUnitId,
  standardArrayAssignment: {
    str: 8,
    dex: 14,
    con: 13,
    int: 10,
    wis: 15,
    cha: 12,
  },
  levels: {
    8: {
      choices: [
        clericChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "insight",
          "medicine",
        ]),
        clericChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_cleric_life_domain",
        ]),
        divineOrder(DIVINE_ORDER_CHOICE_KEY)(["thaumaturge"]),
        divineOrder(CLASS_CANTRIP_CHOICE_KEY)(["resistance"]),
        clericCantrips(["guidance", "light", "sacred_flame", "thaumaturgy"]),
        clericPreparedSpells([
          "command",
          "guiding_bolt",
          "healing_word",
          "shield_of_faith",
          "hold_person",
          "prayer_of_healing",
          "spiritual_weapon",
          "beacon_of_hope",
          "dispel_magic",
          "spirit_guardians",
          "banishment",
          "guardian_of_faith",
        ]),
        classChoice(
          unitId("cleric_blessed_strikes"),
          BLESSED_STRIKES_CHOICE_KEY,
        )(["potent_spellcasting"]),
        ...abilityScoreImprovementDecisions(
          unitId("cleric_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:wis:+2:max20" },
            {
              increaseOptionId: "ability_score:dex:+2:max20",
              grantLevel: 8,
            },
          ],
        ),
      ],
    },
    9: {
      choices: [clericPreparedSpells(["flame_strike", "freedom_of_movement"])],
    },
    10: {
      choices: [
        clericPreparedSpells(["contagion"]),
        clericCantrips(["mending"]),
      ],
    },
  },
  // SRD 5.2.1 Cleric table (classes.md:1975-2006), d8 Hit Die, fixed gains.
  // Thaumaturge adds one Cleric cantrip (classes.md:2211).
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [],
      resourceUnitIds: [unitId("cleric_channel_divinity")],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 5,
        preparedSpellCount: 14,
        spellSlots: clericSlots(1),
      },
    },
    10: {
      hitPointMaximum: 73,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("cleric_divine_intervention")],
      resourceUnitIds: [
        unitId("cleric_channel_divinity"),
        unitId("cleric_divine_intervention"),
      ],
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 6,
        preparedSpellCount: 15,
        spellSlots: clericSlots(2),
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
