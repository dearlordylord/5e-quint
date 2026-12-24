import { statBlockId, unitId } from "@dnd/shared/game-facts";

import { creationChoiceOptionId, type UnitChoiceKey } from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import {
  testUnitChoiceSourceKey,
  type PreferredSupportedFillOptionIdsBySource,
} from "./supported-progression-fill.test-support.ts";

const druidClassUnitId = unitId("class_druid");
const druidChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(druidClassUnitId, choiceKey);
export const druidPreparedSpells = druidChoice(CLASS_PREPARED_SPELL_CHOICE_KEY);
export const druidCantrips = druidChoice(CLASS_CANTRIP_CHOICE_KEY);

const preparedByLevelEight = [
  "cure_wounds",
  "entangle",
  "faerie_fire",
  "healing_word",
  "thunderwave",
  "barkskin",
  "lesser_restoration",
  "moonbeam",
  "call_lightning",
  "dispel_magic",
  "conjure_woodland_beings",
  "stoneskin",
];
const preparedAtLevelNine = ["mass_cure_wounds", "revivify"];
const preparedAtLevelTen = ["greater_restoration"];

/**
 * Picks for a Druid of any level up to 10. None is a Circle Spell of any land,
 * so the land a sheet picks never prepares one of them twice.
 */
export const druidPreparedSpellPreference: PreferredSupportedFillOptionIdsBySource =
  {
    [testUnitChoiceSourceKey(
      druidClassUnitId,
      CLASS_PREPARED_SPELL_CHOICE_KEY,
    )]: [
      ...preparedByLevelEight,
      ...preparedAtLevelNine,
      ...preparedAtLevelTen,
    ].map(creationChoiceOptionId),
  };

/**
 * Eight Beast forms of Challenge Rating 1 or lower, the count a Druid knows
 * from level 8 (SRD 5.2.1 Beast Shapes table, classes.md:3543-3574).
 */
export const druidLevelEightKnownFormStatBlockIds = [
  "stat_block_rat",
  "stat_block_riding_horse",
  "stat_block_spider",
  "stat_block_wolf",
  "stat_block_cat",
  "stat_block_frog",
  "stat_block_lizard",
  "stat_block_weasel",
].map(statBlockId);

const druidResourceUnitIds = [
  unitId("druid_wild_shape"),
  unitId("druid_natural_recovery"),
];

const druidSlots = (fifthLevelSlots: number) => [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: fifthLevelSlots },
];

export const druidLevelPathScenario = {
  draftIdStem: "druid-land-level-path",
  classUnitId: druidClassUnitId,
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
        druidChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "nature",
          "perception",
        ]),
        druidChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_druid_circle_of_the_land",
        ]),
        classChoice(unitId("druid_primal_order"), "primal_order")(["magician"]),
        classChoice(
          unitId("druid_primal_order"),
          CLASS_CANTRIP_CHOICE_KEY,
        )(["guidance"]),
        druidCantrips(["druidcraft", "produce_flame", "starry_wisp"]),
        classChoice(
          unitId("druid_elemental_fury"),
          "elemental_fury",
        )(["potent_spellcasting"]),
        druidPreparedSpells(preparedByLevelEight),
        ...abilityScoreImprovementDecisions(
          unitId("druid_ability_score_improvement_l4"),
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
    9: { choices: [druidPreparedSpells(preparedAtLevelNine)] },
    10: {
      choices: [
        druidPreparedSpells(preparedAtLevelTen),
        druidCantrips(["mending"]),
      ],
    },
  },
  // SRD 5.2.1 Druid table (classes.md:3261-3296), d8 Hit Die, fixed gains,
  // Constitution 14 (+2). Magician adds one cantrip to the class's three or
  // four (classes.md:3525).
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [],
      resourceUnitIds: druidResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 4,
        preparedSpellCount: 14,
        spellSlots: druidSlots(1),
      },
    },
    10: {
      hitPointMaximum: 73,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("druid_natures_ward")],
      resourceUnitIds: druidResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 5,
        preparedSpellCount: 15,
        spellSlots: druidSlots(2),
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
