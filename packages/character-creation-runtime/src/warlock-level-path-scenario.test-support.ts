import { unitId } from "@dnd/shared/game-facts";

import type { UnitChoiceKey } from "./index.ts";
import {
  CLASS_CANTRIP_CHOICE_KEY,
  CLASS_PREPARED_SPELL_CHOICE_KEY,
  CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
  CLASS_SUBCLASS_CHOICE_KEY,
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  abilityScoreImprovementDecisions,
  classChoice,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";

const warlockClassUnitId = unitId("class_warlock");
const warlockChoice = (choiceKey: UnitChoiceKey) =>
  classChoice(warlockClassUnitId, choiceKey);
export const warlockPreparedSpells = warlockChoice(
  CLASS_PREPARED_SPELL_CHOICE_KEY,
);
export const warlockCantrips = warlockChoice(CLASS_CANTRIP_CHOICE_KEY);
export const warlockInvocations = classChoice(
  unitId("warlock_eldritch_invocations"),
  ELDRITCH_INVOCATIONS_CHOICE_KEY,
);

// SRD 5.2.1 Pact Magic at Warlock 9 and 10: two level 5 slots
// (classes.md:8839-8858).
const fifthLevelPactSlots = { slotLevel: 5, count: 2 };

/** A Fiend Patron Warlock. */
export const warlockLevelPathScenario = {
  draftIdStem: "warlock-fiend-level-path",
  classUnitId: warlockClassUnitId,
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
        warlockChoice(CLASS_SKILL_PROFICIENCY_CHOICE_KEY)([
          "arcana",
          "deception",
        ]),
        warlockChoice(CLASS_SUBCLASS_CHOICE_KEY)([
          "subclass_warlock_fiend_patron",
        ]),
        warlockCantrips(["eldritch_blast", "chill_touch", "poison_spray"]),
        warlockPreparedSpells([
          "charm_person",
          "hex",
          "hideous_laughter",
          "hold_person",
          "invisibility",
          "misty_step",
          "fly",
          "vampiric_touch",
          "blight",
        ]),
        warlockInvocations([
          "armor_of_shadows",
          "eldritch_mind",
          "devils_sight",
          "fiendish_vigor",
          "mask_of_many_faces",
          "misty_visions",
        ]),
        ...abilityScoreImprovementDecisions(
          unitId("warlock_ability_score_improvement_l4"),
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
        warlockPreparedSpells(["hold_monster"]),
        // Level 9+ (classes.md:9217-9219), so offered first at 9.
        warlockInvocations(["visions_of_distant_realms"]),
      ],
    },
    10: {
      choices: [warlockCantrips(["mage_hand"])],
    },
  },
  // SRD 5.2.1 Warlock table (classes.md:8839-8858), d8 Hit Die, fixed gains:
  // 7 invocations at 9 and 10, 3 then 4 cantrips, 10 prepared spells. Dark
  // One's Own Luck, from Fiend 6, has uses (classes.md:9782-9786).
  table: {
    9: {
      hitPointMaximum: 66,
      hitDice: 9,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("warlock_contact_patron")],
      resourceUnitIds: [unitId("warlock_dark_ones_own_luck")],
      spellcasting: {
        kind: "pact",
        cantripCount: 3,
        preparedSpellCount: 10,
        pactSlots: fifthLevelPactSlots,
      },
    },
    10: {
      hitPointMaximum: 73,
      hitDice: 10,
      expertiseCount: 0,
      gainedFeatureUnitIds: [unitId("warlock_fiendish_resilience")],
      resourceUnitIds: [unitId("warlock_dark_ones_own_luck")],
      spellcasting: {
        kind: "pact",
        cantripCount: 4,
        preparedSpellCount: 10,
        pactSlots: fifthLevelPactSlots,
      },
    },
  },
} as const satisfies ClassLevelPathScenario;
