// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-SORCERER-METAMAGIC-CHARACTER-FACTS sorcerer_metamagic
import {
  statBlockId as authoredStatBlockId,
  unitId as authoredUnitId,
} from "@dnd/shared/game-facts";
import { deathSaveCount } from "@dnd/shared/types";
import type { CharacterSheetDeadDeathSaves } from "./sheet-types.ts";
import {
  finalizeCharacterDraft,
  unitChoiceSourceUnitId,
} from "@dnd/character-creation-runtime";
import { restoreCharacterDevelopment } from "@dnd/character-creation-runtime/consumer-protocol";
import { Option } from "effect";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import { describe, expect, test } from "vitest";
import {
  CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
  Result,
  Hp,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  SORCERER_METAMAGIC_UNIT_ID,
  SRD_SORCERY_POINTS_POOL_ID,
  build,
  characterBuildSorcererMetamagicFacts,
  characterSheetDruidWildShapeKnownForms,
  characterSheetHitPointMaximum,
  characterSheetNormalHitPointMaximum,
  characterSheetId,
  characterSheetTempHp,
  rebuildCharacterSheetFixture,
  druidCircleLandBuild,
  requireSuccess,
  rogueLanguageBuild,
  sorcererMetamagicKnownOptionsGateTestName,
  sorcererMetamagicKnownOptionsSheetParsingTestName,
  unitLibrary,
} from "./test-support.test-support.ts";
import {
  characterSheetHitPoints,
  characterSheetHitPointMaximumProjection,
  characterSheetHitPointsCurrentHp,
  characterSheetHitPointMaximumProjectionWithIssues,
  recoverCharacterSheetHitPoints,
} from "./hit-points.ts";
import { parseStoredHitPoints } from "./stored-sheet-parser.ts";
import {
  createFreshCharacterSheet,
  parseCharacterSheet,
  rebuildCharacterSheet,
} from "./sheet-lifecycle.ts";

export const sorcererMetamagicKnownOptionsSheetParsingRuntimeTestName =
  sorcererMetamagicKnownOptionsSheetParsingTestName;
export const sorcererMetamagicKnownOptionsGateRuntimeTestName =
  sorcererMetamagicKnownOptionsGateTestName;

function saveCharacter(id: string, retainedBuild = buildFor("fighter", 1)) {
  const sheet = requireSuccess(
    createFreshCharacterSheet({
      characterId: characterSheetId(id),
      build: retainedBuild,
      unitLibrary,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
    }),
  );
  return requireSuccess(retainCharacterSheet({ sheet, unitLibrary }));
}

const LIVING_HIT_POINTS = {
  tag: "positive",
  currentHp: Hp(11),
  tempHp: Hp(0),
} as const;

describe("Character Sheet runtime / sheet lifecycle and stored parsing", () => {
  test("uses the canonical Stat Block catalog when rebuilding Wild Shape state", () => {
    const rebuilt = requireSuccess(
      rebuildCharacterSheet({
        characterId: characterSheetId(
          "character:druid-rebuild-missing-catalog",
        ),
        build: druidCircleLandBuild({ druidLevel: 5 }),
        currentHp: Hp(24),
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
        conditions: [],
        companion: { tag: "none" },
        unitLibrary,
        druidCircleLand: { land: "temperate" },
        druidWildShapeKnownFormStatBlockIds: [
          authoredStatBlockId("stat_block_rat"),
          authoredStatBlockId("stat_block_riding_horse"),
          authoredStatBlockId("stat_block_spider"),
          authoredStatBlockId("stat_block_wolf"),
          authoredStatBlockId("stat_block_cat"),
          authoredStatBlockId("stat_block_frog"),
        ],
      }),
    );

    expect(
      characterSheetDruidWildShapeKnownForms(rebuilt)?.statBlockIds,
    ).toEqual([
      authoredStatBlockId("stat_block_rat"),
      authoredStatBlockId("stat_block_riding_horse"),
      authoredStatBlockId("stat_block_spider"),
      authoredStatBlockId("stat_block_wolf"),
      authoredStatBlockId("stat_block_cat"),
      authoredStatBlockId("stat_block_frog"),
    ]);
  });

  test("projects Knocked Out HP and treats zero healing as an identity operation", () => {
    const knockedOut = requireSuccess(
      characterSheetHitPoints({
        currentHp: Hp(1),
        tempHp: Hp(0),
        positiveHpUnconscious: { tag: "knockedOut" },
      }),
    );
    expect(knockedOut).toEqual({ tag: "knockedOut", tempHp: Hp(0) });
    expect(characterSheetHitPointsCurrentHp(knockedOut)).toBe(Hp(1));

    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:synthetic-zero-healing"),
        build,
        currentHp: Hp(5),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    expect(
      requireSuccess(
        recoverCharacterSheetHitPoints({
          sheet,
          unitLibrary,
          healing: Hp(0),
          overflow: { tag: "capAtMaximum" },
          deadCharacterMessage: "Synthetic zero healing cannot revive.",
        }),
      ),
    ).toBe(sheet);
  });

  test.each([1, 2] as const)(
    "capped healing clears Knocked Out only when HP increases below maximum %s",
    (effectiveMaximum) => {
      const base = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId("character:synthetic-capped-healing"),
          build,
          currentHp: Hp(1),
          tempHp: Hp(3),
          unitLibrary,
        }),
      );
      const normalMaximum = requireSuccess(
        characterSheetNormalHitPointMaximum({ sheet: base, unitLibrary }),
      );
      const sheet = requireSuccess(
        rebuildCharacterSheetFixture({
          characterId: base.characterId,
          build,
          currentHp: Hp(1),
          positiveHpUnconscious: { tag: "knockedOut" },
          tempHp: Hp(3),
          hitPointMaximumReduction: Hp(normalMaximum - effectiveMaximum),
          unitLibrary,
        }),
      );
      expect(sheet.hitPoints).toEqual({ tag: "knockedOut", tempHp: Hp(3) });
      expect(characterSheetHitPointMaximum(sheet)).toBe(effectiveMaximum);
      if (effectiveMaximum === 1) {
        const rejected = recoverCharacterSheetHitPoints({
          sheet,
          unitLibrary,
          healing: Hp(1),
          overflow: {
            tag: "rejectAboveMaximum",
            message: "Synthetic healing exceeds the maximum.",
          },
          deadCharacterMessage: "Synthetic healing cannot revive.",
        });
        expect(rejected).toEqual(
          Result.fail({
            tag: "characterSheetIssue",
            message: "Synthetic healing exceeds the maximum.",
          }),
        );
      }
      const healed = requireSuccess(
        recoverCharacterSheetHitPoints({
          sheet,
          unitLibrary,
          healing: Hp(1),
          overflow: { tag: "capAtMaximum" },
          deadCharacterMessage: "Synthetic healing cannot revive.",
        }),
      );
      if (effectiveMaximum === 1) {
        expect(healed).toBe(sheet);
      } else {
        expect(healed.hitPoints).toEqual({
          tag: "positive",
          currentHp: Hp(2),
          tempHp: Hp(3),
        });
      }
    },
  );

  test("retains nondefault stored sheet state", () => {
    const saved = saveCharacter("character:synthetic-retained-state");
    const parsed = requireSuccess(
      parseCharacterSheet(
        {
          ...saved,
          sheet: {
            ...saved.sheet,
            heroicInspiration: CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
            exhaustionLevel: 2,
            conditions: ["charmed", "poisoned"],
            spentHitDice: [{ classUnitId: "class_fighter", spent: 1 }],
          },
        },
        unitLibrary,
      ),
    );

    expect(parsed).toMatchObject({
      heroicInspiration: CHARACTER_SHEET_HEROIC_INSPIRATION_AVAILABLE,
      exhaustionLevel: 2,
      conditions: ["charmed", "poisoned"],
      spentHitDice: [{ classUnitId: "class_fighter", spent: 1 }],
    });
  });

  test.each([
    {
      characterId: "character:stored-knocked-out",
      hitPoints: { tag: "knockedOut", tempHp: 0 },
      expectedTag: "knockedOut",
    },
    {
      characterId: "character:stored-zero-hp",
      hitPoints: {
        tag: "zero",
        tempHp: 0,
        lifecycle: {
          tag: "unstable",
          deathSaves: { successes: 1, failures: 1 },
        },
      },
      expectedTag: "zero",
    },
  ] as const)(
    "retains $expectedTag Hit Point state through full sheet parsing",
    ({ characterId, hitPoints, expectedTag }) => {
      const saved = saveCharacter(characterId);
      const parsed = requireSuccess(
        parseCharacterSheet(
          {
            ...saved,
            sheet: { ...saved.sheet, hitPoints },
          },
          unitLibrary,
        ),
      );
      expect(parsed.hitPoints.tag).toBe(expectedTag);
    },
  );

  test.each([
    { value: null, expectedTag: "Failure" },
    { value: {}, expectedTag: "Failure" },
    {
      value: { tag: "positive", currentHp: "not-hp" },
      expectedTag: "Failure",
    },
    {
      value: { tag: "positive", currentHp: 2, tempHp: "not-hp" },
      expectedTag: "Failure",
    },
    { value: { tag: "positive", currentHp: 2 }, expectedTag: "Success" },
    { value: { tag: "knockedOut", tempHp: 1 }, expectedTag: "Success" },
    { value: { tag: "zero", lifecycle: null }, expectedTag: "Failure" },
    {
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: {
            kind: "regains1HpAfter1d4Hours",
            elapsedBeforeRecoveryRoll: 0,
          },
        },
      },
      expectedTag: "Success",
    },
    {
      value: {
        tag: "zero",
        lifecycle: { tag: "stable", recovery: null },
      },
      expectedTag: "Failure",
    },
    {
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: { kind: "unsupportedRecovery" },
        },
      },
      expectedTag: "Failure",
    },
    {
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: { kind: "regains1HpAfter", remaining: 1 },
        },
      },
      expectedTag: "Success",
    },
    {
      value: {
        tag: "zero",
        lifecycle: {
          tag: "unstable",
          deathSaves: { successes: 1, failures: 2 },
        },
      },
      expectedTag: "Success",
    },
    {
      value: {
        tag: "zero",
        lifecycle: {
          tag: "dead",
          deathSaves: { successes: 0, failures: 4 },
        },
      },
      expectedTag: "Failure",
    },
    {
      value: {
        tag: "zero",
        lifecycle: { tag: "unstable", deathSaves: null },
      },
      expectedTag: "Failure",
    },
  ])("parses stored Hit Point boundary case %#", ({ value, expectedTag }) => {
    expect(
      parseStoredHitPoints(value === null ? value : { tempHp: 0, ...value })
        ._tag,
    ).toBe(expectedTag);
  });

  test("creates a fresh non-spellcasting Character Sheet at current HP", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:test"),
      build,
      currentHp: Hp(8),
      tempHp: Hp(0),
      unitLibrary,
    });

    expect(Result.isSuccess(sheet)).toBe(true);
    if (Result.isSuccess(sheet)) {
      expect(sheet.success.hitPoints).toEqual({
        tag: "positive",
        currentHp: 8,
        tempHp: 0,
      });
    }
  });

  test("stores Temporary Hit Points as in-play HP state", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:test"),
      build,
      currentHp: Hp(8),
      tempHp: Hp(5),
      unitLibrary,
    });

    expect(Result.isSuccess(sheet)).toBe(true);
    if (Result.isSuccess(sheet)) {
      expect(characterSheetTempHp(sheet.success)).toBe(5);
    }
  });

  test("rejects contradictory positive and zero-HP state", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:test"),
      build,
      currentHp: Hp(1),
      tempHp: Hp(0),
      unitLibrary,
      zeroHpLifecycle: {
        tag: "unstable",
        deathSaves: {
          successes: deathSaveCount(0),
          failures: deathSaveCount(0),
        },
      },
    });

    expect(Result.isFailure(sheet)).toBe(true);
  });

  test("rejects current HP above sheet maximum HP", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:test"),
      build,
      currentHp: Hp(13),
      tempHp: Hp(0),
      unitLibrary,
    });

    expect(Result.isFailure(sheet)).toBe(true);
  });

  test("defaults omitted current HP to the derived effective maximum", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:derived-current-hp"),
      build,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(3),
      unitLibrary,
    });

    expect(Result.isSuccess(sheet)).toBe(true);
    if (Result.isSuccess(sheet)) {
      expect("maximumHp" in sheet.success).toBe(false);
      expect(sheet.success.hitPoints).toEqual({
        tag: "positive",
        currentHp: 8,
        tempHp: 0,
      });
      expect(characterSheetHitPointMaximum(sheet.success)).toBe(8);
      expect(
        requireSuccess(
          characterSheetNormalHitPointMaximum({
            sheet: sheet.success,
            unitLibrary,
          }),
        ),
      ).toBe(11);
    }
  });

  test("retains structured Character Build causes through HP maximum projection", () => {
    const missingSpecies = authoredUnitId("synthetic:missing-hp-species");
    const invalidBuild = { ...build, species: missingSpecies };
    const structured = characterSheetHitPointMaximumProjectionWithIssues({
      sheet: {
        build: invalidBuild,
        hitPointMaximumReduction: Hp(0),
        hitPoints: LIVING_HIT_POINTS,
      },
      unitLibrary,
    });

    expect(structured).toEqual(
      Result.fail([
        {
          tag: "characterBuildProjection",
          cause: {
            tag: "unknownUnit",
            role: "species",
            unitId: missingSpecies,
          },
        },
      ]),
    );
    expect(
      characterSheetHitPointMaximumProjection({
        sheet: {
          build: invalidBuild,
          hitPointMaximumReduction: Hp(0),
          hitPoints: LIVING_HIT_POINTS,
        },
        unitLibrary,
      }),
    ).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message: expect.stringContaining(missingSpecies),
      }),
    );
  });

  test("reports structured HP projection success and effective-maximum failure", () => {
    const successful = characterSheetHitPointMaximumProjectionWithIssues({
      sheet: {
        build,
        hitPointMaximumReduction: Hp(0),
        hitPoints: LIVING_HIT_POINTS,
      },
      unitLibrary,
    });
    expect(Result.isSuccess(successful)).toBe(true);
    if (Result.isSuccess(successful)) {
      expect(successful.success).toMatchObject({
        normalHitPointMaximum: 11,
        effectiveHitPointMaximum: 11,
        hitPointMaximumReduction: 0,
      });
    }

    const invalidReduction = characterSheetHitPointMaximumProjectionWithIssues({
      sheet: {
        build,
        hitPointMaximumReduction: Hp(11),
        hitPoints: LIVING_HIT_POINTS,
      },
      unitLibrary,
    });
    expect(invalidReduction).toEqual(
      Result.fail({
        tag: "characterSheetIssue",
        message:
          "Character Sheet Hit Point maximum reduction must leave a positive Hit Point maximum.",
      }),
    );
    expect(
      characterSheetHitPointMaximumProjection({
        sheet: {
          build,
          hitPointMaximumReduction: Hp(11),
          hitPoints: LIVING_HIT_POINTS,
        },
        unitLibrary,
      }),
    ).toEqual(invalidReduction);

    // A drain that took the maximum to 0 killed the character: its sheet
    // keeps the maximum of 0.
    const drainedToDeath = characterSheetHitPointMaximumProjectionWithIssues({
      sheet: {
        build,
        hitPointMaximumReduction: Hp(11),
        hitPoints: {
          tag: "zero",
          tempHp: Hp(0),
          lifecycle: {
            tag: "dead",
            deathSaves: {
              successes: deathSaveCount(
                0,
              ) as CharacterSheetDeadDeathSaves["successes"],
              failures: deathSaveCount(
                3,
              ) as CharacterSheetDeadDeathSaves["failures"],
            },
          },
        },
      },
      unitLibrary,
    });
    expect(drainedToDeath).toMatchObject(
      Result.succeed({ effectiveHitPointMaximum: 0 }),
    );
  });

  test("restores recorded Gnomish Lineage facts through the public sheet parser", () => {
    const result = finalizeCharacterDraft({
      draft: completeSupportedProgressionDraft({
        draftId: "draft:stored-gnomish-lineage",
        unitLibrary,
        progression: testProgression(
          unitLibrary,
          authoredUnitId("class_fighter"),
          1,
        ),
        speciesUnitId: authoredUnitId("species_gnome"),
      }),
      unitLibrary,
    });
    if (result.tag !== "ready") throw new Error(JSON.stringify(result));
    const saved = saveCharacter("character:recorded-lineage", result.build);
    expect(saved.sheet.build).not.toHaveProperty("speciesChoiceFacts");
    const restored = requireSuccess(parseCharacterSheet(saved, unitLibrary));
    expect(restored.build.speciesChoiceFacts?.speciesLineage).toBeDefined();
    expect(restored.build.speciesChoiceFacts).toEqual(
      result.build.speciesChoiceFacts,
    );
  });

  test.each(["maximumHp", "spellSlots", "pactSlots"])(
    "rejects derived sheet field %s",
    (field) => {
      const saved = saveCharacter("character:stale-capacity");
      expect(
        parseCharacterSheet(
          {
            ...saved,
            sheet: { ...saved.sheet, [field]: 1 },
          },
          unitLibrary,
        ),
      ).toMatchObject({
        _tag: "Failure",
        failure: {
          tag: "malformedCharacterSheetSave",
          message: `Unexpected stored Character Sheet field: ${field}.`,
        },
      });
    },
  );

  test("rejects stored spent Hit Dice records with extra keys", () => {
    const saved = saveCharacter("character:stale-hit-dice");
    expect(
      parseCharacterSheet(
        {
          ...saved,
          sheet: {
            ...saved.sheet,
            spentHitDice: [
              { classUnitId: "class_fighter", spent: 0, count: 1 },
            ],
          },
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "malformedCharacterSheetSave",
        message:
          "Spent Hit Dice state must contain exactly class Unit id and spent count.",
      },
    });
  });

  test.each(["druid", "rogue"])(
    "restores %s class-feature languages from creation",
    (className) => {
      const retainedBuild = buildFor(className, 1);
      const save = saveCharacter(
        `character:retained-languages-${className}`,
        retainedBuild,
      );
      const parsed = requireSuccess(parseCharacterSheet(save, unitLibrary));
      expect(save.sheet.build).not.toHaveProperty("classFeatureLanguages");
      expect(retainedBuild.classFeatureLanguages).not.toHaveLength(0);
      expect(parsed.build.originLanguages).toEqual(
        retainedBuild.originLanguages,
      );
      expect(parsed.build.classFeatureLanguages).toEqual(
        retainedBuild.classFeatureLanguages,
      );
    },
  );

  test("rejects a language choice attributed to a valid feature that does not grant it", () => {
    const saved = saveCharacter(
      "character:language-source-correlation",
      buildFor("rogue", 1),
    );
    expect(parseCharacterSheet(saved, unitLibrary)).toMatchObject({
      _tag: "Success",
    });
    const replacementSource = requireSuccess(
      unitChoiceSourceUnitId("fighter_second_wind"),
    );
    expect(
      Option.getOrUndefined(unitLibrary.getUnit(replacementSource)),
    ).toMatchObject({ kind: "class_feature" });
    const { build: retainedBuild } = saved.sheet;
    const { creation } = retainedBuild.development;
    const choices = creation.choices.map((choice) =>
      choice.source.tag === "unitChoice" &&
      choice.source.unitId === authoredUnitId("rogue_thieves_cant")
        ? { ...choice, source: { ...choice.source, unitId: replacementSource } }
        : choice,
    );
    expect(
      choices.filter(
        (choice) =>
          choice.source.tag === "unitChoice" &&
          choice.source.unitId === replacementSource,
      ),
    ).toHaveLength(1);
    const corruptedCreation = { ...creation, choices };
    expect(
      restoreCharacterDevelopment({
        development: {
          ...retainedBuild.development,
          creation: corruptedCreation,
        },
        unitLibrary,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { tag: "invalidCreationChoices" },
    });
    expect(
      parseCharacterSheet(
        {
          ...saved,
          sheet: {
            ...saved.sheet,
            build: {
              ...retainedBuild,
              development: {
                ...retainedBuild.development,
                creation: corruptedCreation,
              },
            },
          },
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidCharacterSheetDevelopment",
        cause: { tag: "invalidCreationChoices" },
      },
    });
  });

  test("creates fresh sheets without merging class-feature languages into origin languages", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:rogue-language-sheet"),
        build: rogueLanguageBuild("Elvish"),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(sheet.build.originLanguages).toEqual([
      "Common",
      "Dwarvish",
      "Goblin",
    ]);
    expect(sheet.build.originLanguages).not.toContain("Thieves' Cant");
    expect(sheet.build.originLanguages).not.toContain("Elvish");
    expect(sheet.build.classFeatureLanguages).toEqual([
      {
        kind: "classFeatureLanguageGrant",
        sourceUnitId: authoredUnitId("rogue_thieves_cant"),
        language: "Thieves' Cant",
      },
      {
        kind: "classFeatureLanguageChoice",
        sourceUnitId: authoredUnitId("rogue_thieves_cant"),
        language: "Elvish",
      },
    ]);
  });

  test(sorcererMetamagicKnownOptionsSheetParsingRuntimeTestName, () => {
    const build = buildFor("sorcerer", 2);
    const save = saveCharacter("character:sorcerer-metamagic", build);
    const parsed = requireSuccess(parseCharacterSheet(save, unitLibrary));
    const known = (candidate: typeof build) =>
      requireSuccess(
        characterBuildSorcererMetamagicFacts({ build: candidate, unitLibrary }),
      );
    expect(known(parsed.build)).toEqual(known(build));
    expect(known(parsed.build)?.knownOptions).toHaveLength(2);
    expect(known(parsed.build)?.sorceryPointResource).toEqual({
      resourceUnitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
      poolId: SRD_SORCERY_POINTS_POOL_ID,
    });
  });

  test(sorcererMetamagicKnownOptionsGateRuntimeTestName, () => {
    const save = saveCharacter(
      "character:sorcerer-metamagic-missing-option",
      buildFor("sorcerer", 2),
    );
    const { build } = save.sheet;
    const { creation } = build.development;
    const choices = creation.choices.flatMap((choice) =>
      choice.source.tag === "unitChoice" &&
      choice.source.unitId === SORCERER_METAMAGIC_UNIT_ID
        ? []
        : [choice],
    );
    expect(choices.length).toBeLessThan(creation.choices.length);
    expect(
      parseCharacterSheet(
        {
          ...save,
          sheet: {
            ...save.sheet,
            build: {
              ...build,
              development: {
                ...build.development,
                creation: { ...creation, choices },
              },
            },
          },
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidCharacterSheetDevelopment",
        cause: { tag: "missingCreationChoices" },
      },
    });
  });
});
