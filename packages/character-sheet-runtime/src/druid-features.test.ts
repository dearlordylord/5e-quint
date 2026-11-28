// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.druid-circle-land-spell-access
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-WILD-SHAPE-CHARACTER-FACTS druid_wild_shape
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-DRUID-CIRCLE-LAND-SPELL-ACCESS druid_circle_of_the_land_spells
import { statBlockId as authoredStatBlockId } from "@dnd/shared/game-facts";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import {
  druidWildShapeKnownFormsConstruction,
  druidWildShapeStatBlockCatalogFromInput,
} from "./druid-features.ts";
import {
  completeLongRest as completeLongRestWithoutFixtureCatalog,
  finishLongRest,
  startLongRest,
} from "./index.ts";
import {
  DRUID_WILD_SHAPE_UNIT_ID,
  Result,
  Hp,
  armorClassBuild,
  characterBuildResources,
  characterSheetDruidCircleLandPreparedSpellAccess,
  characterSheetDruidWildShapeKnownForms,
  characterSheetId,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  rebuildCharacterSheetFixture,
  druidCircleLandBuild,
  druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
  druidCircleLandSpellAccessBookOfShadowsDuplicateTestName,
  druidCircleLandSpellAccessProjectionTestName,
  druidCircleLandSpellAccessSelectedLandGateTestName,
  druidCircleLandSpellcastingSourceGateTestName,
  druidWarlockCircleLandBookBuild,
  druidWildShapeFixtureKnownFormStatBlockIds,
  druidWildShapeShortRestRecoveryTestName,
  requireSuccess,
  resourceCount,
  statBlockCatalog as fixtureStatBlockCatalog,
  unitLibrary,
} from "./test-support.test-support.ts";

describe("Character Sheet runtime / druid features", () => {
  test("uses an explicit Stat Block catalog or the canonical installed default", () => {
    expect(druidWildShapeStatBlockCatalogFromInput(undefined)).toBe(
      srdStatBlockCatalog,
    );
    expect(
      druidWildShapeStatBlockCatalogFromInput(fixtureStatBlockCatalog),
    ).toBe(fixtureStatBlockCatalog);
  });

  test("requires a known forms roster when constructing an owned Wild Shape feature", () => {
    const build = druidCircleLandBuild({ druidLevel: 5 });
    expect(
      druidWildShapeKnownFormsConstruction({ build, unitLibrary }),
    ).toEqual(Result.fail([{ code: "wildShapeKnownFormsRequired" }]));
    expect(
      druidWildShapeKnownFormsConstruction({
        build,
        unitLibrary,
        druidWildShapeKnownFormStatBlockIds:
          druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
      }),
    ).toEqual(
      Result.succeed({
        statBlockIds: druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
      }),
    );
  });

  test("uses the canonical Stat Block catalog for replacement at Long Rest", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:druid-missing-rest-catalog"),
        build: druidCircleLandBuild({ druidLevel: 5 }),
        currentHp: Hp(24),
        tempHp: Hp(0),
        unitLibrary,
        druidCircleLand: { land: "temperate" },
        druidWildShapeKnownFormStatBlockIds:
          druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
      }),
    );
    const rest = requireSuccess(
      startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
    );
    const completion = requireSuccess(
      finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
    );

    const completed = requireSuccess(
      completeLongRestWithoutFixtureCatalog({
        completion,
        unitLibrary,
        druidCircleLandChoice: "temperate",
        druidWildShapeKnownFormReplacement: {
          replaceStatBlockId: authoredStatBlockId("stat_block_rat"),
          selectedStatBlockId: authoredStatBlockId("stat_block_badger"),
        },
      }),
    );

    expect(
      characterSheetDruidWildShapeKnownForms(completed)?.statBlockIds,
    ).toContain(authoredStatBlockId("stat_block_badger"));
    expect(
      characterSheetDruidWildShapeKnownForms(completed)?.statBlockIds,
    ).not.toContain(authoredStatBlockId("stat_block_rat"));
  });

  test(druidCircleLandSpellAccessProjectionTestName, () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:druid-land-temperate"),
        build: druidCircleLandBuild({ druidLevel: 5 }),
        currentHp: Hp(24),
        tempHp: Hp(0),
        unitLibrary,
        druidWildShapeKnownFormStatBlockIds:
          druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
        druidCircleLand: { land: "temperate" },
      }),
    );

    expect(
      requireSuccess(
        characterSheetDruidCircleLandPreparedSpellAccess({
          sheet,
          unitLibrary,
        }),
      ),
    ).toMatchObject({
      land: "temperate",
      druidLevel: 5,
      spellcastingSourceUnitId: "class_druid",
      spellIds: ["misty_step", "shocking_grasp", "sleep", "lightning_bolt"],
    });

    const rested = requireSuccess(
      completeLongRest({
        sheet,
        unitLibrary,
        druidCircleLandChoice: "arid",
      }),
    );

    expect(rested.druidCircleLand).toEqual({ land: "arid" });
    expect(
      requireSuccess(
        characterSheetDruidCircleLandPreparedSpellAccess({
          sheet: rested,
          unitLibrary,
        }),
      ),
    ).toMatchObject({
      land: "arid",
      spellIds: ["blur", "burning_hands", "fire_bolt", "fireball"],
    });
  });

  test(druidCircleLandSpellAccessSelectedLandGateTestName, () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:druid-land-missing"),
      build: druidCircleLandBuild({ druidLevel: 3 }),
      currentHp: Hp(18),
      tempHp: Hp(0),
      unitLibrary,
      druidWildShapeKnownFormStatBlockIds:
        druidWildShapeFixtureKnownFormStatBlockIds,
    });

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Circle of the Land requires selected land state.",
      },
    });
  });

  test(druidCircleLandSpellcastingSourceGateTestName, () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:druid-land-no-spellcasting"),
      build: {
        ...armorClassBuild({
          startingClass: "class_druid",
          advancements: ["class_druid", "class_druid"],
        }),
        features: [
          {
            kind: "selectedClassChoice",
            selectedFromUnitId: authoredUnitId("class_druid"),
            unitId: authoredUnitId("subclass_druid_circle_of_the_land"),
          },
        ],
      },
      currentHp: Hp(18),
      tempHp: Hp(0),
      unitLibrary,
      druidWildShapeKnownFormStatBlockIds:
        druidWildShapeFixtureKnownFormStatBlockIds,
      druidCircleLand: { land: "arid" },
    });

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Circle of the Land selected land requires Druid spellcasting source.",
      },
    });
  });

  test(druidCircleLandSpellAccessBookOfShadowsDuplicateTestName, () => {
    const sheetForLand = (land: "polar" | "arid") =>
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(`character:druid-land-book-${land}`),
        build: druidWarlockCircleLandBookBuild(),
        currentHp: Hp(1),
        tempHp: Hp(0),
        druidWildShapeKnownFormStatBlockIds:
          druidWildShapeFixtureKnownFormStatBlockIds,
        druidCircleLand: { land },
        bookOfShadowsPresence: { tag: "onPerson" },
        unitLibrary,
      });
    const polarSheet = requireSuccess(sheetForLand("polar"));

    expect(
      completeLongRest({
        sheet: polarSheet,
        unitLibrary,
        druidCircleLandChoice: "arid",
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Character Build Book of Shadows Spell Access cannot select spells the character already has prepared or known.",
      },
    });

    const sheet = sheetForLand("arid");

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Character Build Book of Shadows Spell Access cannot select spells the character already has prepared or known.",
      },
    });
  });

  test(druidWildShapeShortRestRecoveryTestName, () => {
    const druidBuild = armorClassBuild({
      startingClass: "class_druid",
      advancements: ["class_druid"],
    });
    expect(characterBuildResources(druidBuild, unitLibrary)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          resource: expect.objectContaining({ kind: "use_count" }),
        }),
      ]),
    );

    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:druid-wild-shape-rest"),
        build: druidBuild,
        currentHp: Hp(15),
        tempHp: Hp(0),
        unitLibrary,
        druidWildShapeKnownFormStatBlockIds:
          druidWildShapeFixtureKnownFormStatBlockIds,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: DRUID_WILD_SHAPE_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
    );

    expect(
      Result.isFailure(
        rebuildCharacterSheetFixture({
          characterId: characterSheetId(
            "character:druid-wild-shape-missing-forms",
          ),
          build: druidBuild,
          currentHp: Hp(15),
          tempHp: Hp(0),
          unitLibrary,
        }),
      ),
    ).toBe(true);
    expect(characterSheetDruidWildShapeKnownForms(spent)).toEqual({
      statBlockIds: druidWildShapeFixtureKnownFormStatBlockIds,
    });
    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          count: 2,
          expended: 2,
          resetCadence: { kind: "partial_short_full_long", shortRestRefill: 1 },
        }),
      ]),
    );

    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );

    expect(characterSheetDruidWildShapeKnownForms(shortRested)).toEqual({
      statBlockIds: druidWildShapeFixtureKnownFormStatBlockIds,
    });
    expect(
      requireSuccess(characterSheetResources(shortRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          count: 2,
          expended: 1,
        }),
      ]),
    );

    const longRested = requireSuccess(
      completeLongRest({
        sheet: shortRested,
        unitLibrary,
        druidWildShapeKnownFormReplacement: {
          replaceStatBlockId: authoredStatBlockId("stat_block_rat"),
          selectedStatBlockId: authoredStatBlockId("stat_block_cat"),
        },
      }),
    );

    expect(longRested.resourceExpenditures).toEqual([]);
    expect(characterSheetDruidWildShapeKnownForms(longRested)).toEqual({
      statBlockIds: [
        "stat_block_cat",
        "stat_block_riding_horse",
        "stat_block_spider",
        "stat_block_wolf",
      ],
    });
    expect(
      requireSuccess(characterSheetResources(longRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          count: 2,
          expended: 0,
        }),
      ]),
    );
  });
});
