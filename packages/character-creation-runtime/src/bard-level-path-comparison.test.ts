import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import { describe, expect, test } from "vitest";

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
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
  expectClassLevelPathsAgree,
  expectInvalidDecisionRejected,
  type ClassChoiceDecision,
  type ClassChoiceReplacement,
  type ClassLevelPathScenario,
} from "./class-level-path-comparison.test-support.ts";
import {
  restoreCharacterBuild,
  retainCharacterBuild,
  type CharacterBuild,
} from "./index.ts";
import { unitLibrary } from "./repeated-feat-grants.test-support.ts";
import {
  CHARACTER_CREATION_SUPPORT_PROFILE,
  type CharacterCreationSupportProfile,
} from "./support-gates.ts";

const bardClassUnitId = unitId("class_bard");
const preparedSpells = (optionIds: readonly string[]): ClassChoiceDecision => ({
  unitId: bardClassUnitId,
  choiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  optionIds,
});
const preparedSpellSwap = (
  replaceOptionId: string,
  selectedOptionId: string,
): ClassChoiceReplacement => ({
  unitId: bardClassUnitId,
  choiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  replaceOptionId,
  selectedOptionId,
});
const levelTenSwap = preparedSpellSwap("sleep", "revivify");

const bardSlots = (fifthLevelSlots: number) => [
  { spellLevel: 1, count: 4 },
  { spellLevel: 2, count: 3 },
  { spellLevel: 3, count: 3 },
  { spellLevel: 4, count: 3 },
  { spellLevel: 5, count: fifthLevelSlots },
];
const levelNineExpertise = {
  unitId: unitId("bard_expertise"),
  choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
  grantLevel: 9,
  optionIds: ["perception", "insight"],
} satisfies ClassChoiceDecision;

const bard = {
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
  preparedSpellChoiceKey: CLASS_PREPARED_SPELL_CHOICE_KEY,
  levels: {
    8: {
      choices: [
        preparedSpells([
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
        {
          unitId: unitId("class_bard"),
          choiceKey: CLASS_SKILL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["performance", "persuasion", "perception"],
        },
        {
          unitId: unitId("class_bard"),
          choiceKey: CLASS_TOOL_PROFICIENCY_CHOICE_KEY,
          optionIds: ["tool:tool_lute", "tool:tool_flute", "tool:tool_drum"],
        },
        {
          unitId: unitId("class_bard"),
          choiceKey: CLASS_SUBCLASS_CHOICE_KEY,
          optionIds: ["subclass_bard_college_of_lore"],
        },
        {
          unitId: unitId("class_bard"),
          choiceKey: CLASS_CANTRIP_CHOICE_KEY,
          optionIds: ["light", "minor_illusion", "vicious_mockery"],
        },
        {
          unitId: unitId("bard_expertise"),
          choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
          optionIds: ["performance", "persuasion"],
        },
        {
          unitId: unitId("bard_bonus_proficiencies"),
          choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
          optionIds: ["arcana", "history", "insight"],
        },
        {
          unitId: unitId("bard_magical_discoveries"),
          choiceKey: "chosen_prepared_spell_access",
          optionIds: ["bless", "shield"],
        },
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
      choices: [preparedSpells(["major_image", "tongues"]), levelNineExpertise],
    },
    10: {
      choices: [
        preparedSpells(["fireball"]),
        {
          unitId: bardClassUnitId,
          choiceKey: CLASS_CANTRIP_CHOICE_KEY,
          optionIds: ["mage_hand"],
        },
      ],
      replacements: [levelTenSwap],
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

function bardSource(build: CharacterBuild) {
  return build.spellcasting?.sources.find(
    (source) => source.sourceUnitId === "class_bard",
  );
}

// Standard creation stops at Bard 9: advancement to 10 does not yet grant the
// fourth cantrip (dearlordylord/5e-quint#1102).
const bardTenProfile = {
  ...CHARACTER_CREATION_SUPPORT_PROFILE,
  progressionCapabilities: {
    ...CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities,
    singleClassLevelFrontiers:
      CHARACTER_CREATION_SUPPORT_PROFILE.progressionCapabilities.singleClassLevelFrontiers.map(
        (frontier) =>
          frontier.classUnitId === bard.classUnitId
            ? { ...frontier, throughClassLevel: characterClassLevel(10) }
            : frontier,
      ),
  },
} satisfies CharacterCreationSupportProfile;

const bardThroughTen = {
  ...bard,
  supportProfile: bardTenProfile,
} satisfies ClassLevelPathScenario;

function advancedToNine(): CharacterBuild {
  return Result.getOrThrow(
    advanceClassLevelPathBuild(
      bard,
      unitLibrary,
      createClassLevelPathBuild(bard, unitLibrary, 8),
      9,
    ),
  );
}

const bardTenWith = (
  gainedSpell: string,
  replacements: readonly ClassChoiceReplacement[] = [levelTenSwap],
) =>
  ({
    ...bardThroughTen,
    levels: {
      ...bard.levels,
      10: {
        choices: [preparedSpells([gainedSpell]), bard.levels[10].choices[1]],
        replacements,
      },
    },
  }) satisfies ClassLevelPathScenario;

function withoutCantripGain(
  scenario: ReturnType<typeof bardTenWith>,
): ClassLevelPathScenario {
  const levelTen = scenario.levels[10];
  return {
    ...scenario,
    levels: {
      ...scenario.levels,
      10: { ...levelTen, choices: [levelTen.choices[0]] },
    },
  };
}

describe("Bard 9: direct creation matches advancing from 8", () => {
  test("both paths agree with each other and the class table, before and after retain/restore", () => {
    expectClassLevelPathsAgree(bard, unitLibrary, 9);
  });

  test("advancement rejects a spell outside the Bard list, keeps the level-8 sheet, and accepts a retry", () => {
    expectInvalidDecisionRejected(bard, unitLibrary, {
      level: 9,
      decision: preparedSpells(["major_image", "fireball"]),
      failure: {
        code: "invalidListPreparedSpellChoice",
        spellId: "fireball",
      },
    });
  });

  test("direct creation does not offer an Expertise skill already chosen at level 2", () => {
    expect(() =>
      createClassLevelPathBuild(
        {
          ...bard,
          levels: {
            ...bard.levels,
            9: {
              choices: [
                bard.levels[9].choices[0],
                {
                  ...levelNineExpertise,
                  optionIds: ["performance", "insight"],
                },
              ],
            },
          },
        },
        unitLibrary,
        9,
      ),
    ).toThrow("Not enough supported options");
  });
});

describe("Bard 10 direct creation: Magical Secrets", () => {
  test.each(["fireball", "cone_of_cold"])(
    "prepares %s and Revivify as Bard spells, matching advancement",
    (gainedSpell) => {
      const scenario = bardTenWith(gainedSpell);
      const direct = createClassLevelPathBuild(scenario, unitLibrary, 10);
      const advanced = Result.getOrThrow(
        advanceClassLevelPathBuild(
          withoutCantripGain(scenario),
          unitLibrary,
          advancedToNine(),
          10,
        ),
      );
      const restored = Result.getOrThrow(
        restoreCharacterBuild({
          retained: Result.getOrThrow(
            retainCharacterBuild({ build: advanced, unitLibrary }),
          ),
          unitLibrary,
        }),
      );

      const expected = [...(bardSource(direct)?.preparedSpells ?? [])].sort();
      expect(expected).toEqual(
        expect.arrayContaining([gainedSpell, "revivify"]),
      );
      expect(expected).not.toContain("sleep");
      for (const build of [advanced, restored])
        expect([...(bardSource(build)?.preparedSpells ?? [])].sort()).toEqual(
          expected,
        );
    },
  );

  test("rejects a spell outside the four lists", () => {
    expect(() =>
      createClassLevelPathBuild(bardTenWith("hex"), unitLibrary, 10),
    ).toThrow("Not enough supported options");
  });

  test("rejects more added-list spells than one gain and one replacement", () => {
    expect(() =>
      createClassLevelPathBuild(
        bardTenWith("fireball", [
          levelTenSwap,
          preparedSpellSwap("charm_person", "counterspell"),
        ]),
        unitLibrary,
        10,
      ),
    ).toThrow("preparedSpellSelectionMismatch");
  });
});
