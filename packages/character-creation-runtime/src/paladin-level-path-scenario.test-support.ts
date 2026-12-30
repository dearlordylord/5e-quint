import { unitId } from "@dnd/shared/game-facts";

import { creationChoiceOptionId, type UnitChoiceKey } from "./index.ts";
import {
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  PALADIN_FIGHTING_STYLE_CHOICE_KEY,
  WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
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

const paladinClassUnitId = unitId("class_paladin");
const paladinChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(paladinClassUnitId, choiceKey);
export const paladinPreparedSpells = paladinChoice(
  CLASS_PREPARED_SPELL_CHOICE_KEY,
);

const preparedByLevelEight = [
  "bless",
  "command",
  "cure_wounds",
  "divine_favor",
  "heroism",
  "lesser_restoration",
  "magic_weapon",
];
const preparedAtLevelNine = ["revivify", "magic_circle"];
const preparedAtLevelEleven = ["daylight"];

/** Picks for a Paladin of any level up to 11: none is a spell it always has prepared. */
export const paladinPreparedSpellPreference: PreferredSupportedFillOptionIdsBySource =
  {
    [testUnitChoiceSourceKey(
      paladinClassUnitId,
      CLASS_PREPARED_SPELL_CHOICE_KEY,
    )]: [
      ...preparedByLevelEight,
      ...preparedAtLevelNine,
      ...preparedAtLevelEleven,
    ].map(creationChoiceOptionId),
  };

const paladinResourceUnitIds = [
  unitId("paladin_channel_divinity"),
  unitId("paladin_lay_on_hands"),
];

const paladinSpellSlots = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 2 },
];
const paladinElevenSpellSlots = [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
];

export const paladinLevelPathScenario = {
  draftIdStem: "paladin-devotion-level-path",
  classUnitId: paladinClassUnitId,
  standardArrayAssignment: {
    str: 15,
    dex: 10,
    con: 13,
    int: 8,
    wis: 12,
    cha: 14,
  },
  levels: {
    8: {
      choices: [
        paladinChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "athletics",
          "persuasion",
        ]),
        paladinChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_paladin_oath_of_devotion",
        ]),
        classChoice(
          unitId("paladin_fighting_style"),
          PALADIN_FIGHTING_STYLE_CHOICE_KEY,
        )(["fighting_style_feat"]),
        classChoice(
          unitId("paladin_fighting_style"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )(["defense"]),
        classChoice(
          unitId("paladin_weapon_mastery"),
          WEAPON_MASTERY_OPTIONS_CHOICE_KEY,
        )(["weapon_longsword", "weapon_spear"]),
        paladinPreparedSpells(preparedByLevelEight),
        ...abilityScoreImprovementDecisions(
          unitId("paladin_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:str:+2:max20" },
            {
              increaseOptionId: "ability_score:cha:+2:max20",
              grantLevel: 8,
            },
          ],
        ),
      ],
    },
    9: { choices: [paladinPreparedSpells(preparedAtLevelNine)] },
    10: { choices: [] },
    11: { choices: [paladinPreparedSpells(preparedAtLevelEleven)] },
  },
  // SRD 5.2.1 Paladin table (classes.md:5473-5508), d10 Hit Die, fixed gains,
  // Constitution 14 (+2).
  table: {
    9: {
      hitPointMaximum: 76,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("paladin_abjure_foes")],
      resourceUnitIds: paladinResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 0,
        preparedSpellCount: 9,
        spellSlots: paladinSpellSlots,
      },
    },
    10: {
      hitPointMaximum: 84,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("paladin_aura_of_courage")],
      resourceUnitIds: paladinResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 0,
        preparedSpellCount: 9,
        spellSlots: paladinSpellSlots,
      },
    },
    11: {
      hitPointMaximum: 92,
      hitDice: 11,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("paladin_radiant_strikes")],
      resourceUnitIds: paladinResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 0,
        preparedSpellCount: 10,
        spellSlots: paladinElevenSpellSlots,
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
