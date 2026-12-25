import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const sorcererClassUnitId = unitId("class_sorcerer");
const sorcererChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(sorcererClassUnitId, choiceKey);
export const sorcererPreparedSpells = sorcererChoice(
  CLASS_PREPARED_SPELL_CHOICE_KEY,
);
export const sorcererCantrips = sorcererChoice(CLASS_CANTRIP_CHOICE_KEY);
export const sorcererMetamagic = classChoice(
  unitId("sorcerer_metamagic"),
  SORCERER_METAMAGIC_OPTIONS_CHOICE_KEY,
);
export const levelEightMetamagicOptions = [
  "sorcerer_quickened_spell",
  "sorcerer_careful_spell",
] as const;
export const levelTenMetamagicOptions = [
  "sorcerer_heightened_spell",
  "sorcerer_empowered_spell",
] as const;

const sorcererResourceUnitIds = [
  unitId("sorcerer_font_of_magic"),
  unitId("sorcerer_innate_sorcery"),
];
const sorcererSlots = (fifthLevelSlots: number) => [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: fifthLevelSlots },
];

export const sorcererLevelPathScenario = {
  draftIdStem: "sorcerer-level-path",
  classUnitId: sorcererClassUnitId,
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
        sorcererChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "arcana",
          "persuasion",
        ]),
        sorcererChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_sorcerer_draconic_sorcery",
        ]),
        sorcererCantrips([
          "fire_bolt",
          "light",
          "mage_hand",
          "prestidigitation",
          "shocking_grasp",
        ]),
        sorcererPreparedSpells([
          "burning_hands",
          "mage_armor",
          "magic_missile",
          "shield",
          "hold_person",
          "misty_step",
          "scorching_ray",
          "counterspell",
          "fireball",
          "haste",
          "greater_invisibility",
          "ice_storm",
        ]),
        sorcererMetamagic(levelEightMetamagicOptions),
        classChoice(
          unitId("sorcerer_elemental_affinity"),
          "elemental_affinity",
        )(["acid"]),
        ...abilityScoreImprovementDecisions(
          unitId("sorcerer_ability_score_improvement_l4"),
          [
            { increaseOptionId: "ability_score:cha:+2:max20" },
            {
              increaseOptionId: "ability_scores:dex:+1;cha:+1:max20",
              grantLevel: 8,
            },
          ],
        ),
      ],
    },
    9: {
      choices: [sorcererPreparedSpells(["cone_of_cold", "dimension_door"])],
    },
    10: {
      choices: [
        sorcererPreparedSpells(["hold_monster"]),
        sorcererCantrips(["ray_of_frost"]),
        sorcererMetamagic(levelTenMetamagicOptions),
      ],
    },
  },
  // SRD 5.2.1 Sorcerer table, d6 Hit Die, fixed gains, Constitution 14 (+2),
  // and Draconic Resilience's 1 Hit Point per Sorcerer level.
  table: {
    9: {
      hitPointMaximum: 65,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [],
      resourceUnitIds: sorcererResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 5,
        preparedSpellCount: 14,
        spellSlots: sorcererSlots(1),
      },
    },
    10: {
      hitPointMaximum: 72,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [],
      resourceUnitIds: sorcererResourceUnitIds,
      spellcasting: {
        kind: "listPrepared",
        cantripCount: 6,
        preparedSpellCount: 15,
        spellSlots: sorcererSlots(2),
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
