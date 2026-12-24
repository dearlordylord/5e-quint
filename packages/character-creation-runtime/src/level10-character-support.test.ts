// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-creation.bard-magical-secrets-spell-access character-creation.class-feature-feat-choice
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L110C-02-MAGICAL-SECRETS-SPELL-ACCESS bard_magical_secrets
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L110B-03-SUBCLASS-GRANTS-AND-REPEATED-FEATURES rogue_ability_score_improvement_l10
import {
  characterClassLevel,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { classSpellListForClassName } from "@dnd/surface/surface/unit-catalog-core";
import {
  buildFor,
  listPreparedSpellGainForNextLevel,
  preparedSpellsFor,
  unpreparedListSpellsForNextLevel,
} from "./repeated-feat-grants.test-support.ts";

import {
  advanceCharacterBuildClassLevel,
  characterBuildProficiencies,
  characterBuildSorcererMetamagicFacts,
  sorcererLevelGain,
  restoreCharacterBuild,
  retainCharacterBuild,
  classUnitId,
  creationChoiceOptionId,
  finalizeCharacterDraft,
  parseUnitChoiceSourceKey,
  unitChoiceSourceKey,
  type CharacterBuild,
  type CharacterBuildListPreparedSpellcastingLevelGain,
  type CreationChoiceOptionId,
} from "./index.ts";
import {
  CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
  CLASS_FEATURE_FEAT_CHOICE_KEY,
  CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
} from "./phase1-manifest.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
  testUnitChoiceSourceKey,
} from "./supported-progression-fill.test-support.ts";

const unitCatalogResult = buildUnitCatalog({
  collections: [srdUnitCollection],
});

if (unitCatalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}

const unitLibrary = unitCatalogResult.catalog;

export const bardMagicalSecretsLevelTenSpellAccessTestName =
  "Bard Magical Secrets widens level-10 prepared-spell gains and replacements";
export const bardMagicalSecretsLevelTenSpellAccessGateTestName =
  "Bard level-10 advancement still rejects spells outside Magical Secrets lists";
export const sorcererLevelTenJointGainTestName =
  "Sorcerer 8 to 10 advancement accepts prepared-spell and Metamagic gains together";
export const rogueAbilityScoreImprovementLevelTenTestName =
  "Rogue level-10 Ability Score Improvement finalizes through the existing repeated feat-choice owner";

describe("Level 10 character support", () => {
  test(bardMagicalSecretsLevelTenSpellAccessTestName, () => {
    const build = bardLevelNineBuild();
    const removedSpellId = build.spellcasting?.sources[0].preparedSpells[0];
    if (removedSpellId === undefined)
      throw new Error("The Bard fixture needs a prepared spell to replace.");
    const bard = classUnitId(authoredUnitId("class_bard"));
    const result = advanceCharacterBuildClassLevel({
      build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: bard,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: {
          ...listPreparedSpellGainForNextLevel({
            build,
            unitLibrary,
            classUnitId: bard,
          }),
          gainedPreparedSpells: [authoredUnitId("fireball")],
          preparedSpellReplacement: {
            replaceSpellId: removedSpellId,
            selectedSpellId: authoredUnitId("revivify"),
          },
        },
      },
    });

    expect(result).toMatchObject({
      _tag: "Success",
      success: {
        spellcasting: {
          sources: [
            expect.objectContaining({
              sourceUnitId: "class_bard",
              preparedSpells: expect.arrayContaining(["fireball", "revivify"]),
            }),
          ],
          slotPools: {
            spellcasting: {
              slots: [
                { spellLevel: 1, count: 4 },
                { spellLevel: 2, count: 3 },
                { spellLevel: 3, count: 3 },
                { spellLevel: 4, count: 3 },
                { spellLevel: 5, count: 2 },
              ],
            },
          },
        },
      },
    });
    if (Result.isSuccess(result)) {
      const bardSource = result.success.spellcasting?.sources.find(
        (source) => source.sourceUnitId === "class_bard",
      );
      expect(bardSource?.preparedSpells).toHaveLength(15);
      expect(bardSource?.cantrips).toHaveLength(4);
      expect(bardSource?.preparedSpells).not.toContain(removedSpellId);
      const restored = restoreCharacterBuild({
        retained: Result.getOrThrow(
          retainCharacterBuild({ build: result.success, unitLibrary }),
        ),
        unitLibrary,
      });
      expect(restored).toEqual(result);
    }
  });

  test(bardMagicalSecretsLevelTenSpellAccessGateTestName, () => {
    const result = advanceCharacterBuildClassLevel({
      build: bardLevelNineBuild(),
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: classUnitId(authoredUnitId("class_bard")),
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: {
          gainedPreparedSpells: [authoredUnitId("hex")],
        },
      },
    });

    expect(result).toMatchObject({
      _tag: "Failure",
      failure: { code: "invalidListPreparedSpellChoice", spellId: "hex" },
    });
  });

  test(sorcererLevelTenJointGainTestName, () => {
    const sorcerer = classUnitId(authoredUnitId("class_sorcerer"));
    const levelEight = buildFor("sorcerer", 8);
    const levelNine = expectRight(
      advanceCharacterBuildClassLevel({
        build: levelEight,
        unitLibrary,
        levelGain: {
          tag: "classLevelGainWithListPreparedSpellcasting",
          classUnitId: sorcerer,
          hitPointRule: { tag: "fixedHigherLevelGain" },
          preparedSpellcasting: listPreparedSpellGainForNextLevel({
            build: levelEight,
            unitLibrary,
            classUnitId: sorcerer,
          }),
        },
      }),
    );
    const knownOptions: readonly string[] =
      sorcererMetamagicOptionIds(levelNine);
    expect(knownOptions).toHaveLength(2);
    const [newOption, otherNewOption] = (
      [
        "sorcerer_careful_spell",
        "sorcerer_distant_spell",
        "sorcerer_empowered_spell",
        "sorcerer_extended_spell",
        "sorcerer_heightened_spell",
      ] as const
    ).filter((optionId) => !knownOptions.includes(optionId));
    if (newOption === undefined || otherNewOption === undefined)
      throw new Error(
        "The Sorcerer fixture needs two unknown Metamagic options.",
      );
    const sorcererSpells = (build: CharacterBuild) =>
      preparedSpellsFor({ build, unitLibrary, classUnitId: sorcerer });
    const levelTenGain = listPreparedSpellGainForNextLevel({
      build: levelNine,
      unitLibrary,
      classUnitId: sorcerer,
    });
    const levelNineSpells = sorcererSpells(levelNine);
    const [gainedSpell, selectedSpellId] = unpreparedListSpellsForNextLevel({
      build: levelNine,
      unitLibrary,
      classUnitId: sorcerer,
    });
    const [replaceSpellId] = levelNineSpells;
    if (
      gainedSpell === undefined ||
      replaceSpellId === undefined ||
      selectedSpellId === undefined
    )
      throw new Error("The Sorcerer fixture needs spare prepared spells.");
    const advanceTen = (input: {
      readonly preparedSpellcasting?: CharacterBuildListPreparedSpellcastingLevelGain;
      readonly gainedOptions: readonly string[];
    }) =>
      advanceCharacterBuildClassLevel({
        build: levelNine,
        unitLibrary,
        levelGain: expectRight(
          sorcererLevelGain({
            unitLibrary,
            classUnitId: sorcerer,
            hitPointRule: { tag: "fixedHigherLevelGain" },
            gainedOptions: input.gainedOptions,
            ...(input.preparedSpellcasting === undefined
              ? {}
              : { preparedSpellcasting: input.preparedSpellcasting }),
          }),
        ),
      });
    const levelNineSnapshot = structuredClone(levelNine);

    const levelTen = expectRight(
      advanceTen({
        preparedSpellcasting: {
          ...levelTenGain,
          gainedPreparedSpells: [gainedSpell],
          preparedSpellReplacement: { replaceSpellId, selectedSpellId },
        },
        gainedOptions: [newOption, otherNewOption],
      }),
    );

    expect(sorcererMetamagicOptionIds(levelTen)).toEqual([
      ...knownOptions,
      newOption,
      otherNewOption,
    ]);
    expect(sorcererSpells(levelTen)).toEqual([
      ...levelNineSpells.map((spellId) =>
        spellId === replaceSpellId ? selectedSpellId : spellId,
      ),
      gainedSpell,
    ]);
    expect(sorcererSpells(levelTen)).toHaveLength(15);
    expect(
      levelTen.spellcasting?.sources.find(
        ({ sourceUnitId }) => sourceUnitId === sorcerer,
      )?.cantrips,
    ).toHaveLength(6);
    expect(levelTen.spellcasting?.slotPools.spellcasting?.slots).toEqual([
      { spellLevel: 1, count: 4 },
      { spellLevel: 2, count: 3 },
      { spellLevel: 3, count: 3 },
      { spellLevel: 4, count: 3 },
      { spellLevel: 5, count: 2 },
    ]);
    expect(
      expectRight(
        restoreCharacterBuild({
          retained: expectRight(
            retainCharacterBuild({ build: levelTen, unitLibrary }),
          ),
          unitLibrary,
        }),
      ),
    ).toEqual(levelTen);

    const rejected = [
      {
        input: {
          preparedSpellcasting: {
            ...levelTenGain,
            gainedPreparedSpells: [gainedSpell],
          },
          gainedOptions: [knownOptions[0] ?? newOption, newOption],
        },
        failure: { code: "duplicateSorcererMetamagicOption" },
      },
      {
        input: {
          preparedSpellcasting: {
            ...levelTenGain,
            gainedPreparedSpells: [gainedSpell],
          },
          gainedOptions: [newOption],
        },
        failure: {
          code: "invalidSorcererMetamagicGainCount",
          expectedGains: 2,
          actualGains: 1,
        },
      },
      {
        input: { gainedOptions: [newOption, otherNewOption] },
        failure: {
          code: "invalidListPreparedSpellGainCount",
          expectedGains: 1,
          actualGains: 0,
        },
      },
      {
        input: {
          preparedSpellcasting: {
            gainedPreparedSpells: [gainedSpell, selectedSpellId],
          },
          gainedOptions: [newOption, otherNewOption],
        },
        failure: {
          code: "invalidListPreparedSpellGainCount",
          expectedGains: 1,
          actualGains: 2,
        },
      },
      {
        input: {
          preparedSpellcasting: {
            gainedPreparedSpells: [authoredUnitId("cure_wounds")],
          },
          gainedOptions: [newOption, otherNewOption],
        },
        failure: {
          code: "invalidListPreparedSpellChoice",
          spellId: "cure_wounds",
        },
      },
      {
        input: {
          preparedSpellcasting: {
            gainedPreparedSpells: [gainedSpell],
            preparedSpellReplacement: {
              replaceSpellId: selectedSpellId,
              selectedSpellId: replaceSpellId,
            },
          },
          gainedOptions: [newOption, otherNewOption],
        },
        failure: {
          code: "missingListPreparedSpellReplacement",
          spellId: selectedSpellId,
        },
      },
    ];
    for (const { input, failure } of rejected) {
      expect(advanceTen(input)).toMatchObject({ _tag: "Failure", failure });
    }
    expect(levelNine).toEqual(levelNineSnapshot);
    expect(sorcererMetamagicOptionIds(levelNine)).toEqual(knownOptions);
  });

  test(rogueAbilityScoreImprovementLevelTenTestName, () => {
    const draft = completeSupportedProgressionDraft({
      draftId: "draft:srd-level-10-rogue-asi",
      unitLibrary,
      progression: testProgression(
        unitLibrary,
        authoredUnitId("class_rogue"),
        10,
      ),
      preferredOptionIdsBySource: {
        [testUnitChoiceSourceKey(
          authoredUnitId("rogue_ability_score_improvement_l4"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [testUnitChoiceSourceKey(
          authoredUnitId("rogue_ability_score_improvement_l4"),
          CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        )]: [creationChoiceOptionId("ability_score:str:+2:max20")],
        [unitChoiceSourceKey({
          ...expectRight(
            parseUnitChoiceSourceKey(
              testUnitChoiceSourceKey(
                authoredUnitId("rogue_ability_score_improvement_l4"),
                CLASS_FEATURE_FEAT_CHOICE_KEY,
              ),
            ),
          ),
          grantLevel: characterClassLevel(8),
        })]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [unitChoiceSourceKey({
          ...expectRight(
            parseUnitChoiceSourceKey(
              testUnitChoiceSourceKey(
                authoredUnitId("rogue_ability_score_improvement_l4"),
                CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
              ),
            ),
          ),
          grantLevel: characterClassLevel(8),
        })]: [creationChoiceOptionId("ability_score:dex:+2:max20")],
        [testUnitChoiceSourceKey(
          authoredUnitId("rogue_ability_score_improvement_l10"),
          CLASS_FEATURE_FEAT_CHOICE_KEY,
        )]: [creationChoiceOptionId("feat_ability_score_improvement")],
        [testUnitChoiceSourceKey(
          authoredUnitId("rogue_ability_score_improvement_l10"),
          CLASS_FEATURE_ABILITY_SCORE_INCREASE_CHOICE_KEY,
        )]: [creationChoiceOptionId("ability_score:wis:+2:max20")],
      },
    });

    const result = finalizeCharacterDraft({ draft, unitLibrary });
    if (result.tag !== "ready") throw new Error(JSON.stringify(result));

    expect(result).toMatchObject({
      tag: "ready",
      build: {
        features: expect.arrayContaining([
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: "rogue_ability_score_improvement_l10",
            unitId: "feat_ability_score_improvement",
          },
        ]),
        abilityScores: expect.objectContaining({
          wis: 12,
        }),
      },
    });
  });
});

function bardLevelNineBuild() {
  const build = buildFor("bard", 8);
  const proficiencies = expectRight(
    characterBuildProficiencies(build, unitLibrary),
  );
  const eligibleExpertise = proficiencies.skills.filter(
    (skill) => !proficiencies.expertise.includes(skill),
  );
  const newExpertise = eligibleExpertise.slice(0, 2);
  const spellcasting = build.spellcasting?.sources[0];
  const spellList = classSpellListForClassName({
    unitLibrary,
    className: "bard",
  });
  if (spellcasting === undefined || spellList === undefined)
    throw new Error(
      "Bard fixture must have a Spellcasting source and eligible leveled spells.",
    );
  const gainedPreparedSpells = spellList.leveled
    .map(({ spellId }) => spellId)
    .filter((spellId) => !spellcasting.preparedSpells.includes(spellId))
    .slice(0, 2);
  const advanceNine = (
    optionIds: readonly CreationChoiceOptionId[],
    gainedSpells = gainedPreparedSpells,
  ) =>
    advanceCharacterBuildClassLevel({
      build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGainWithListPreparedSpellcasting",
        classUnitId: build.progression.startingClass,
        hitPointRule: { tag: "fixedHigherLevelGain" },
        preparedSpellcasting: { gainedPreparedSpells: gainedSpells },
        gainedChoices: [
          {
            kind: "unitChoice",
            featureUnitId: authoredUnitId("bard_expertise"),
            choiceKey: CLASS_FEATURE_PROFICIENCY_CHOICE_KEY,
            optionIds,
          },
        ],
      },
    });
  for (const invalid of [
    eligibleExpertise.slice(0, 1),
    eligibleExpertise.slice(0, 3),
    [...eligibleExpertise.slice(0, 1), ...proficiencies.expertise.slice(0, 1)],
  ]) {
    expect(advanceNine(invalid.map(creationChoiceOptionId))).toMatchObject({
      _tag: "Failure",
      failure: { code: "invalidClassLevelChoices" },
    });
  }
  expect(
    advanceNine(newExpertise.map(creationChoiceOptionId), [
      authoredUnitId("fireball"),
      ...gainedPreparedSpells.slice(1),
    ]),
  ).toMatchObject({
    _tag: "Failure",
    failure: { code: "invalidListPreparedSpellChoice", spellId: "fireball" },
  });
  const next = expectRight(
    advanceNine(newExpertise.map(creationChoiceOptionId)),
  );
  expect(
    expectRight(characterBuildProficiencies(next, unitLibrary)).expertise,
  ).toEqual([...proficiencies.expertise, ...newExpertise]);
  const restored = expectRight(
    restoreCharacterBuild({
      retained: Result.getOrThrow(
        retainCharacterBuild({ build: next, unitLibrary }),
      ),
      unitLibrary,
    }),
  );
  expect(restored).toEqual(next);
  return restored;
}

function sorcererMetamagicOptionIds(build: CharacterBuild) {
  return (
    expectRight(
      characterBuildSorcererMetamagicFacts({ build, unitLibrary }),
    )?.knownOptions.map(({ optionId }) => optionId) ?? []
  );
}

function expectRight<T, E>(result: Result.Result<T, E>): T {
  if (Result.isFailure(result)) {
    throw new Error(`Expected Right: ${JSON.stringify(result.failure)}`);
  }
  return result.success;
}
