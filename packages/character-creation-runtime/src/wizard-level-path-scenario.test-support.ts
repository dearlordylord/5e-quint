import { unitId } from "@dnd/shared/game-facts";

import type {
  ClassChoiceDecision,
  ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import { creationChoiceOptionId } from "./index.ts";
import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  WIZARD_CANTRIP_CHOICE_KEY,
  WIZARD_PREPARED_SPELL_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";

const wizardClassUnitId = unitId("class_wizard");
const evocationSavantUnitId = unitId("wizard_evocation_savant");

type WizardSpellChoices = {
  readonly cantrips: readonly string[];
  readonly spellbook: readonly string[];
  readonly savantSpellbook: readonly string[];
  readonly prepared: readonly string[];
};

/**
 * The spells an Evoker learns through 8, then gains at 9 and 10. Advancing
 * submits only a level's gain; creating at a level submits everything so far.
 */
const spellGains = {
  8: {
    cantrips: ["fire_bolt", "ray_of_frost", "mage_hand", "chill_touch"],
    spellbook: [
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
    ],
    savantSpellbook: ["acid_arrow", "shatter"],
    prepared: [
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
    ],
  },
  9: {
    cantrips: [],
    spellbook: ["cone_of_cold", "wall_of_force"],
    // Advancing also accepts Evocation Savant's free spell for the new
    // level-5 slots; direct creation does not offer it yet (#1103), so neither
    // path takes it.
    savantSpellbook: [],
    prepared: ["cone_of_cold", "wall_of_force"],
  },
  10: {
    cantrips: ["shocking_grasp"],
    spellbook: ["telekinesis", "hold_monster"],
    savantSpellbook: [],
    prepared: ["hold_monster"],
  },
} as const satisfies Record<8 | 9 | 10, WizardSpellChoices>;

function spellChoicesThrough(level: 8 | 9 | 10): WizardSpellChoices {
  const gains = ([8, 9, 10] as const)
    .filter((gainLevel) => gainLevel <= level)
    .map((gainLevel) => spellGains[gainLevel]);
  return {
    cantrips: gains.flatMap(({ cantrips }) => cantrips),
    spellbook: gains.flatMap(({ spellbook }) => spellbook),
    savantSpellbook: gains.flatMap(({ savantSpellbook }) => savantSpellbook),
    prepared: gains.flatMap(({ prepared }) => prepared),
  };
}

function spellDecisions(spells: WizardSpellChoices): ClassChoiceDecision[] {
  const decisions: ClassChoiceDecision[] = [
    {
      unitId: wizardClassUnitId,
      choiceKey: WIZARD_CANTRIP_CHOICE_KEY,
      optionIds: spells.cantrips,
    },
    {
      unitId: wizardClassUnitId,
      choiceKey: WIZARD_SPELLBOOK_CHOICE_KEY,
      optionIds: spells.spellbook,
    },
    {
      unitId: evocationSavantUnitId,
      choiceKey: WIZARD_SPELLBOOK_CHOICE_KEY,
      optionIds: spells.savantSpellbook,
    },
    {
      unitId: wizardClassUnitId,
      choiceKey: WIZARD_PREPARED_SPELL_CHOICE_KEY,
      optionIds: spells.prepared,
    },
  ];
  return decisions.filter(({ optionIds }) => optionIds.length > 0);
}

const wizardSpellSlots = {
  9: [
    { spellLevel: 1, count: 4 },
    { spellLevel: 2, count: 3 },
    { spellLevel: 3, count: 3 },
    { spellLevel: 4, count: 3 },
    { spellLevel: 5, count: 1 },
  ],
  10: [
    { spellLevel: 1, count: 4 },
    { spellLevel: 2, count: 3 },
    { spellLevel: 3, count: 3 },
    { spellLevel: 4, count: 3 },
    { spellLevel: 5, count: 2 },
  ],
} as const;

/** A School of Evocation Wizard compared at 9 and 10 (issue #966). */
export const wizardLevelPathScenario = {
  name: "wizard-level-path",
  classUnitId: wizardClassUnitId,
  standardArrayAssignment: {
    str: 8,
    dex: 13,
    con: 14,
    int: 15,
    wis: 12,
    cha: 10,
  },
  throughLevelEight: {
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
      {
        unitId: unitId("wizard_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
        optionIds: ["feat_ability_score_improvement"],
      },
      {
        unitId: unitId("wizard_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        optionIds: ["ability_score:int:+2:max20"],
      },
      {
        unitId: unitId("wizard_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_FEAT_CHOICE_KEY,
        grantLevel: 8,
        optionIds: ["feat_ability_score_improvement"],
      },
      {
        unitId: unitId("wizard_ability_score_improvement_l4"),
        choiceKey: CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        grantLevel: 8,
        optionIds: ["ability_score:con:+2:max20"],
      },
      ...spellDecisions(spellChoicesThrough(8)),
    ],
  },
  // Creation reads each level's choices as the whole list so far; the level
  // gain below submits only what that level adds.
  levels: {
    9: { choices: spellDecisions(spellChoicesThrough(9)) },
    10: { choices: spellDecisions(spellChoicesThrough(10)) },
  },
  levelGain: ({ level, defaultGain }) => {
    const [first, ...rest] = spellDecisions(spellGains[level]).map(
      (decision) => ({
        kind: "unitChoice" as const,
        featureUnitId: decision.unitId,
        choiceKey: decision.choiceKey,
        optionIds: decision.optionIds.map(creationChoiceOptionId),
      }),
    );
    if (first === undefined) throw new Error(`Wizard ${level} gains spells.`);
    return { ...defaultGain, gainedChoices: [first, ...rest] };
  },
  // SRD 5.2 Wizard table, d6 Hit Die, fixed gains, Constitution 16 (+3).
  // Spellbook: six at 1, two per later level, two Evocation Savant spells.
  table: {
    9: {
      proficiencyBonus: 4,
      hitPointMaximum: 65,
      hitDice: 9,
      expertiseCount: 1,
      gainedFeatureUnitIds: [],
      resourceUnitIds: [],
      preparedSpellCount: 14,
      cantripCount: 4,
      spellbookSpellCount: 24,
      spellSlots: wizardSpellSlots[9],
    },
    10: {
      proficiencyBonus: 4,
      hitPointMaximum: 72,
      hitDice: 10,
      expertiseCount: 1,
      gainedFeatureUnitIds: [unitId("wizard_empowered_evocation")],
      resourceUnitIds: [],
      preparedSpellCount: 15,
      cantripCount: 5,
      spellbookSpellCount: 26,
      spellSlots: wizardSpellSlots[10],
    },
  },
} as const satisfies ClassLevelPathScenario;
