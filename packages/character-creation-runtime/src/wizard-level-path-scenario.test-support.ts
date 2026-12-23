import { unitId } from "@dnd/shared/game-facts";

import {
  abilityScoreImprovementDecisions,
  type ClassChoiceDecision,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import {
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WIZARD_CANTRIP_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";

const wizardClassUnitId = unitId("class_wizard");

const cantrips = (optionIds: readonly string[]): ClassChoiceDecision => ({
  unitId: wizardClassUnitId,
  choiceKey: WIZARD_CANTRIP_CHOICE_KEY,
  optionIds,
});
const spellbook = (optionIds: readonly string[]): ClassChoiceDecision => ({
  unitId: wizardClassUnitId,
  choiceKey: WIZARD_SPELLBOOK_CHOICE_KEY,
  optionIds,
});
const preparedSpells = (optionIds: readonly string[]): ClassChoiceDecision => ({
  unitId: wizardClassUnitId,
  choiceKey: WIZARD_PREPARED_SPELL_CHOICE_KEY,
  optionIds,
});

export const wizardLevelPathScenario = {
  draftIdStem: "wizard-level-path",
  classUnitId: wizardClassUnitId,
  standardArrayAssignment: {
    str: 8,
    dex: 13,
    con: 14,
    int: 15,
    wis: 12,
    cha: 10,
  },
  levels: {
    8: {
      choices: [
        {
          unitId: wizardClassUnitId,
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["arcana", "investigation"],
        },
        {
          unitId: wizardClassUnitId,
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_wizard_evoker"],
        },
        {
          unitId: unitId("wizard_scholar"),
          choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
          optionIds: ["arcana"],
        },
        ...abilityScoreImprovementDecisions(
          unitId("wizard_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:int:+2:max20" },
            {
              increaseOptionId: "ability_score:con:+2:max20",
              grantLevel: 8,
            },
          ],
        ),
        cantrips(["fire_bolt", "ray_of_frost", "mage_hand", "chill_touch"]),
        spellbook([
          "magic_missile",
          "shield",
          "mage_armor",
          "detect_magic",
          "thunderwave",
          "ray_of_sickness",
          "ice_knife",
          "sleep",
          "misty_step",
          "scorching_ray",
          "mind_spike",
          "mirror_image",
          "fireball",
          "counterspell",
          "dispel_magic",
          "fly",
          "ice_storm",
          "dimension_door",
          "phantasmal_killer",
          "wall_of_fire",
        ]),
        {
          unitId: unitId("wizard_evocation_savant"),
          choiceKey: WIZARD_SPELLBOOK_CHOICE_KEY,
          optionIds: ["acid_arrow", "shatter"],
        },
        preparedSpells([
          "magic_missile",
          "shield",
          "mage_armor",
          "thunderwave",
          "ray_of_sickness",
          "misty_step",
          "scorching_ray",
          "mind_spike",
          "fireball",
          "counterspell",
          "ice_storm",
          "wall_of_fire",
        ]),
      ],
    },
    // Advancing also accepts Evocation Savant's free spell at each new slot
    // level (5, 7, 9); direct creation does not offer it yet (#1103), so
    // neither path takes it.
    9: {
      choices: [
        spellbook(["cone_of_cold", "wall_of_force"]),
        preparedSpells(["cone_of_cold", "wall_of_force"]),
      ],
    },
    10: {
      choices: [
        cantrips(["shocking_grasp"]),
        spellbook(["telekinesis", "hold_monster"]),
        preparedSpells(["hold_monster"]),
      ],
    },
  },
  // SRD 5.2 Wizard table, d6 Hit Die, fixed gains, Constitution 17 (+3):
  // assigned 14, Soldier background +1, level-8 Ability Score Improvement +2.
  // Spellbook: six at 1, two per later level, two Evocation Savant spells.
  table: {
    9: {
      hitPointMaximum: 65,
      hitDice: 9,
      expertiseCount: 1,
      gainedFeatureUnitIds: [],
      resourceUnitIds: [],
      spellcasting: {
        kind: "wizard",
        cantripCount: 4,
        preparedSpellCount: 14,
        spellbookSpellCount: 24,
        spellSlots: [
          { spellLevel: 1, count: 4 },
          { spellLevel: 2, count: 3 },
          { spellLevel: 3, count: 3 },
          { spellLevel: 4, count: 3 },
          { spellLevel: 5, count: 1 },
        ],
      },
    },
    10: {
      hitPointMaximum: 72,
      hitDice: 10,
      expertiseCount: 1,
      gainedFeatureUnitIds: [unitId("wizard_empowered_evocation")],
      resourceUnitIds: [],
      spellcasting: {
        kind: "wizard",
        cantripCount: 5,
        preparedSpellCount: 15,
        spellbookSpellCount: 26,
        spellSlots: [
          { spellLevel: 1, count: 4 },
          { spellLevel: 2, count: 3 },
          { spellLevel: 3, count: 3 },
          { spellLevel: 4, count: 3 },
          { spellLevel: 5, count: 2 },
        ],
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
