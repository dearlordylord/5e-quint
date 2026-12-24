import type { CharacterSheetInput } from "./sheet-types.ts";
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-use-count-resource
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-long-rest-use-state
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-point-pool-resource
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.class-feature-spell-free-cast-resource
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.metamagic-battle-resource-bridge
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.monk-uncanny-metabolism-initiative-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.sorcerous-restoration-sorcery-point-recovery
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-MONK-MONKS-FOCUS-CHARACTER-FACTS monk_monks_focus
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-MONK-UNCANNY-METABOLISM-CHARACTER-FACTS monk_uncanny_metabolism
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L12G-FOLLOWUP-SORCERER-FONT-RESOURCE-FACTS sorcerer_font_of_magic
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection L5-A10-SORCERER-SORCEROUS-RESTORATION sorcerer_sorcerous_restoration
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH561-PALADIN-FAITHFUL-STEED paladin_faithful_steed
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import { statBlockId as authoredStatBlockId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import type { CharacterSheetResourceExpenditure } from "./index.ts";
import {
  resourceExpendituresFromInput,
  spendCharacterSheetSpellAccessFreeCast,
} from "./resources.ts";
import {
  DieRollResult,
  DRUID_WILD_SHAPE_UNIT_ID,
  Hp,
  MONK_MARTIAL_ARTS_UNIT_ID,
  MONK_MONKS_FOCUS_UNIT_ID,
  MONK_UNCANNY_METABOLISM_UNIT_ID,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  SRD_SORCERY_POINTS_POOL_ID,
  UNSPENT_ORC_RESOURCES,
  armorClassBuild,
  characterBuildResources,
  characterSheetCurrentHp,
  characterSheetId,
  characterSheetMonkUncannyMetabolismUseState,
  characterSheetMonksFocusSaveDc,
  characterSheetResources,
  characterSheetTempHp,
  completeLongRest,
  characterSheetClassFeaturePreparedSpellAccessesForBuild,
  completeShortRest,
  rebuildCharacterSheetFixture,
  parseCharacterSheet,
  requireSuccess,
  resourceCount,
  sorcererFontOfMagicBuild,
  sorcererFontOfMagicLongRestRecoveryTestName,
  sorcererSorcerousRestorationShortRestRecoveryTestName,
  savedCharacterSheetFixture,
  uncannyMetabolismInitiativeGatesTestName,
  uncannyMetabolismInitiativeRecoveryTestName,
  uncannyMetabolismLongRestUseStateTestName,
  uncannyMetabolismRejectsUnownedUseStateTestName,
  unitLibrary,
  useMonkUncannyMetabolismWhenRollingInitiative,
} from "./test-support.test-support.ts";

type FixtureBuild = CharacterSheetInput<undefined>["build"];

const monksFocusShortRestRecoveryTestName =
  "Short Rest restores the Monk Focus Point use pool";

type OverCapacityResourceCase = {
  readonly name: string;
  readonly build: FixtureBuild;
  readonly druidWildShapeKnownFormStatBlockIds?: readonly string[];
  readonly resourceExpenditures: readonly CharacterSheetResourceExpenditure[];
};

describe("Character Sheet runtime / resources", () => {
  test("reconstructs a positive Paladin Lay On Hands expenditure", () => {
    const result = resourceExpendituresFromInput({
      build: armorClassBuild({ startingClass: "class_paladin" }),
      unitLibrary,
      resourceExpenditures: [
        {
          tag: "layOnHandsHealingPool",
          expended: resourceCount(2),
        },
      ],
    });

    expect(requireSuccess(result)).toEqual([
      { tag: "layOnHandsHealingPool", expended: 2 },
    ]);
  });

  test.each([
    {
      name: "unknown source",
      resource: {
        sourceUnitId: authoredUnitId("class_ranger"),
        spellId: authoredUnitId("hunters_mark"),
      },
    },
    {
      name: "unknown spell",
      resource: {
        sourceUnitId: authoredUnitId("ranger_favored_enemy"),
        spellId: authoredUnitId("mage_armor"),
      },
    },
  ])("rejects a free-cast spend with an $name", ({ resource }) => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:free-cast-identity-gate"),
        build: armorClassBuild({ startingClass: "class_ranger" }),
        currentHp: Hp(8),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Access free cast requires matching Spell Access.",
      },
    });
  });

  test("projects no Monk-only facts for a non-Monk build", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:synthetic-no-monk-resources"),
        build: armorClassBuild({ startingClass: "class_fighter" }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(
      requireSuccess(characterSheetMonksFocusSaveDc(sheet, unitLibrary)),
    ).toBeUndefined();
    expect(
      requireSuccess(
        characterSheetMonkUncannyMetabolismUseState(sheet, unitLibrary),
      ),
    ).toBeUndefined();
  });

  test("projects omitted class-feature resource expenditures as zero from build-derived capacity", () => {
    const cases = [
      {
        sheet: requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:resource-zero-paladin"),
            build: armorClassBuild({ startingClass: "class_paladin" }),
            currentHp: Hp(6),
            tempHp: Hp(0),
            unitLibrary,
          }),
        ),
        resource: {
          unitId: authoredUnitId("paladin_lay_on_hands"),
          count: 5,
          expended: 0,
        },
      },
      {
        sheet: requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:resource-zero-ranger"),
            build: armorClassBuild({ startingClass: "class_ranger" }),
            currentHp: Hp(8),
            tempHp: Hp(0),
            unitLibrary,
          }),
        ),
        resource: {
          tag: "spellAccessFreeCast",
          sourceUnitId: authoredUnitId("ranger_favored_enemy"),
          spellId: authoredUnitId("hunters_mark"),
          count: 2,
          expended: 0,
        },
      },
      {
        sheet: requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:resource-zero-druid"),
            build: armorClassBuild({
              startingClass: "class_druid",
              advancements: ["class_druid"],
            }),
            currentHp: Hp(12),
            tempHp: Hp(0),
            unitLibrary,
            druidWildShapeKnownFormStatBlockIds: [
              authoredStatBlockId("stat_block_rat"),
              authoredStatBlockId("stat_block_riding_horse"),
              authoredStatBlockId("stat_block_spider"),
              authoredStatBlockId("stat_block_wolf"),
            ],
          }),
        ),
        resource: {
          tag: "useCountResource",
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          count: 2,
          expended: 0,
        },
      },
      {
        sheet: requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:resource-zero-monk"),
            build: armorClassBuild({
              startingClass: "class_monk",
              advancements: ["class_monk"],
            }),
            currentHp: Hp(12),
            tempHp: Hp(0),
            unitLibrary,
          }),
        ),
        resource: {
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 2,
          expended: 0,
        },
      },
      {
        sheet: requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId("character:resource-zero-sorcerer"),
            build: sorcererFontOfMagicBuild(),
            currentHp: Hp(10),
            tempHp: Hp(0),
            unitLibrary,
          }),
        ),
        resource: {
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 2,
          expended: 0,
        },
      },
    ];

    for (const { sheet, resource } of cases) {
      expect(
        requireSuccess(characterSheetResources(sheet, unitLibrary)),
      ).toEqual(expect.arrayContaining([expect.objectContaining(resource)]));
      expect(sheet.resourceExpenditures).toEqual([]);
    }
  });

  test("increments a multi-use free-cast expenditure without duplicating it", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-free-cast-spend"),
        build: armorClassBuild({ startingClass: "class_ranger" }),
        currentHp: Hp(8),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const resource = {
      sourceUnitId: authoredUnitId("ranger_favored_enemy"),
      spellId: authoredUnitId("hunters_mark"),
    };

    const once = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource,
      }),
    );
    const twice = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: once,
        unitLibrary,
        resource,
      }),
    );

    expect(twice.resourceExpenditures).toEqual([
      {
        tag: "spellAccessFreeCast",
        ...resource,
        expended: resourceCount(2),
      },
    ]);
    expect(
      requireSuccess(characterSheetResources(twice, unitLibrary)),
    ).toMatchObject([
      { ...resource, count: 2, expended: 2 },
      ...UNSPENT_ORC_RESOURCES,
    ]);
  });

  const overCapacityResourceCases = [
    {
      name: "Lay On Hands healing pool",
      build: armorClassBuild({ startingClass: "class_paladin" }),
      resourceExpenditures: [
        { tag: "layOnHandsHealingPool", expended: resourceCount(6) },
      ],
    },
    {
      name: "Favored Enemy free cast pool",
      build: armorClassBuild({ startingClass: "class_ranger" }),
      resourceExpenditures: [
        {
          tag: "spellAccessFreeCast",
          sourceUnitId: authoredUnitId("ranger_favored_enemy"),
          spellId: authoredUnitId("hunters_mark"),
          expended: resourceCount(3),
        },
      ],
    },
    {
      name: "Paladin's Smite free cast pool",
      build: armorClassBuild({
        startingClass: "class_paladin",
        advancements: ["class_paladin"],
      }),
      resourceExpenditures: [
        {
          tag: "spellAccessFreeCast",
          sourceUnitId: authoredUnitId("paladin_paladins_smite"),
          spellId: authoredUnitId("divine_smite"),
          expended: resourceCount(2),
        },
      ],
    },
    {
      name: "Wild Shape use-count pool",
      build: armorClassBuild({
        startingClass: "class_druid",
        advancements: ["class_druid"],
      }),
      druidWildShapeKnownFormStatBlockIds: [
        "stat_block_rat",
        "stat_block_riding_horse",
        "stat_block_spider",
        "stat_block_wolf",
      ],
      resourceExpenditures: [
        {
          tag: "useCountResource",
          unitId: DRUID_WILD_SHAPE_UNIT_ID,
          expended: resourceCount(3),
        },
      ],
    },
    {
      name: "Monk Focus use-count pool",
      build: armorClassBuild({
        startingClass: "class_monk",
        advancements: ["class_monk"],
      }),
      resourceExpenditures: [
        {
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          expended: resourceCount(3),
        },
      ],
    },
    {
      name: "Font of Magic Sorcery Point pool",
      build: sorcererFontOfMagicBuild(),
      resourceExpenditures: [
        {
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          expended: resourceCount(3),
        },
      ],
    },
  ] satisfies readonly OverCapacityResourceCase[];

  test.each(overCapacityResourceCases)(
    "rejects over-capacity $name expenditure",
    (input) => {
      const sheet = rebuildCharacterSheetFixture({
        characterId: characterSheetId(`character:over-capacity-${input.name}`),
        build: input.build,
        currentHp: Hp(10),
        tempHp: Hp(0),
        unitLibrary,
        ...(input.druidWildShapeKnownFormStatBlockIds === undefined
          ? {}
          : {
              druidWildShapeKnownFormStatBlockIds:
                input.druidWildShapeKnownFormStatBlockIds.map(
                  authoredStatBlockId,
                ),
            }),
        resourceExpenditures: input.resourceExpenditures,
      });

      expect(sheet).toMatchObject({
        _tag: "Failure",
        failure: {
          message:
            "Character Sheet resource expenditure cannot exceed build resource capacity.",
        },
      });
    },
  );

  test.each([
    {
      name: "resource recovery",
      use: {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("wizard_arcane_recovery"),
        usedSinceLongRest: true,
        count: 1,
      },
      message:
        "Resource recovery use must contain exactly tag, feature Unit id, and Long Rest use flag.",
    },
    {
      name: "spell recipient rest lockout",
      use: {
        tag: "spellRecipientRestLockout",
        spellId: "prayer_of_healing",
        usedSinceLongRest: true,
        count: 1,
      },
      message:
        "Spell recipient rest lockout state must contain exactly tag, spell Unit id, and Long Rest use flag.",
    },
  ])("rejects stored $name rest use records with extra keys", (input) => {
    const save = savedCharacterSheetFixture({
      characterId: `character:stale-rest-${input.name}`,
    });
    const sheet = parseCharacterSheet(
      {
        ...save,
        sheet: { ...save.sheet, restFeatureUses: [input.use] },
      },
      unitLibrary,
    );

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: { message: input.message },
    });
  });

  test.each([
    {
      name: "tagged",
      expenditure: {
        tag: "layOnHandsHealingPool",
        count: 5,
        expended: 0,
      },
      message:
        "Character Sheet tagged resource expenditure must contain exactly tag and expended count.",
    },
    {
      name: "use-count",
      expenditure: {
        tag: "useCountResource",
        unitId: MONK_UNCANNY_METABOLISM_UNIT_ID,
        count: 1,
        expended: 0,
      },
      message:
        "Character Sheet keyed resource expenditure must contain exactly tag, Unit id, and expended count.",
    },
    {
      name: "point-pool",
      expenditure: {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        count: 2,
        expended: 0,
      },
      message:
        "Character Sheet keyed resource expenditure must contain exactly tag, Unit id, and expended count.",
    },
  ])(
    "rejects stored $name resource expenditure records with extra keys",
    ({ expenditure, message }) => {
      const save = savedCharacterSheetFixture({
        characterId: `character:stale-${expenditure.tag}`,
      });
      const sheet = parseCharacterSheet(
        {
          ...save,
          sheet: { ...save.sheet, resourceExpenditures: [expenditure] },
        },
        unitLibrary,
      );

      expect(sheet).toMatchObject({
        _tag: "Failure",
        failure: { message },
      });
    },
  );

  test("Long Rest restores the Favored Enemy Hunter's Mark free-cast pool", () => {
    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:ranger-rest"),
        build: armorClassBuild({ startingClass: "class_ranger" }),
        currentHp: Hp(10),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "spellAccessFreeCast",
            sourceUnitId: authoredUnitId("ranger_favored_enemy"),
            spellId: authoredUnitId("hunters_mark"),
            expended: resourceCount(1),
          },
        ],
      }),
    );

    expect(
      requireSuccess(characterSheetResources(spent, unitLibrary)),
    ).toMatchObject([
      {
        sourceUnitId: authoredUnitId("ranger_favored_enemy"),
        spellId: authoredUnitId("hunters_mark"),
        count: 2,
        expended: 1,
      },
      ...UNSPENT_ORC_RESOURCES,
    ]);

    const rested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );

    expect(rested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(rested, unitLibrary)),
    ).toMatchObject([
      {
        sourceUnitId: authoredUnitId("ranger_favored_enemy"),
        spellId: authoredUnitId("hunters_mark"),
        count: 2,
        expended: 0,
      },
      ...UNSPENT_ORC_RESOURCES,
    ]);
  });

  test("Long Rest restores the Paladin's Smite Divine Smite free-cast pool", () => {
    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:paladin-smite-rest"),
        build: armorClassBuild({
          startingClass: "class_paladin",
          advancements: ["class_paladin"],
        }),
        currentHp: Hp(17),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "spellAccessFreeCast",
            sourceUnitId: authoredUnitId("paladin_paladins_smite"),
            spellId: authoredUnitId("divine_smite"),
            expended: resourceCount(1),
          },
        ],
      }),
    );

    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceUnitId: authoredUnitId("paladin_paladins_smite"),
          spellId: authoredUnitId("divine_smite"),
          count: 1,
          expended: 1,
        }),
      ]),
    );

    const rested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );

    expect(rested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(rested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          sourceUnitId: authoredUnitId("paladin_paladins_smite"),
          spellId: authoredUnitId("divine_smite"),
          count: 1,
          expended: 0,
        }),
      ]),
    );
  });

  const faithfulSteed = {
    sourceUnitId: authoredUnitId("paladin_faithful_steed"),
    spellId: authoredUnitId("find_steed"),
  };

  function paladinSheet(level: number, characterId: string) {
    return requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(characterId),
        build: armorClassBuild({
          startingClass: "class_paladin",
          advancements: Array.from(
            { length: level - 1 },
            () => "class_paladin",
          ),
        }),
        currentHp: Hp(20),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
  }

  test("Paladin 5 always has Find Steed prepared and one Faithful Steed free cast", () => {
    const sheet = paladinSheet(5, "character:paladin-faithful-steed");

    expect(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: sheet.build,
        unitLibrary,
      }),
    ).toEqual(
      expect.arrayContaining([
        {
          sourceUnitId: faithfulSteed.sourceUnitId,
          spellIds: ["find_steed"],
        },
      ]),
    );
    expect(requireSuccess(characterSheetResources(sheet, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ...faithfulSteed, count: 1, expended: 0 }),
      ]),
    );
  });

  test("Paladin 4 has no Faithful Steed access or free cast", () => {
    const sheet = paladinSheet(4, "character:paladin-4-no-faithful-steed");

    expect(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: sheet.build,
        unitLibrary,
      }),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceUnitId: faithfulSteed.sourceUnitId }),
      ]),
    );
    expect(
      requireSuccess(characterSheetResources(sheet, unitLibrary)),
    ).not.toEqual(
      expect.arrayContaining([
        expect.objectContaining({ sourceUnitId: faithfulSteed.sourceUnitId }),
      ]),
    );
    expect(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource: faithfulSteed,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Access free cast requires matching Spell Access.",
      },
    });
  });

  test("Faithful Steed spends its Find Steed free cast once, not a Spell Slot, until a Long Rest", () => {
    const sheet = paladinSheet(5, "character:paladin-faithful-steed-spend");

    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet,
        unitLibrary,
        resource: faithfulSteed,
      }),
    );

    expect(spent).toEqual({
      ...sheet,
      resourceExpenditures: [
        {
          tag: "spellAccessFreeCast",
          ...faithfulSteed,
          expended: resourceCount(1),
        },
      ],
    });
    expect(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: spent,
        unitLibrary,
        resource: faithfulSteed,
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message: "Spell Access free cast is exhausted." },
    });

    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );
    expect(shortRested.resourceExpenditures).toEqual(
      spent.resourceExpenditures,
    );
  });

  test("Long Rest restores the Paladin's Faithful Steed Find Steed free-cast pool", () => {
    const spent = requireSuccess(
      spendCharacterSheetSpellAccessFreeCast({
        sheet: paladinSheet(5, "character:paladin-faithful-steed-rest"),
        unitLibrary,
        resource: faithfulSteed,
      }),
    );

    const rested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );

    expect(rested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(rested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ ...faithfulSteed, count: 1, expended: 0 }),
      ]),
    );
    expect(
      requireSuccess(
        spendCharacterSheetSpellAccessFreeCast({
          sheet: rested,
          unitLibrary,
          resource: faithfulSteed,
        }),
      ).resourceExpenditures,
    ).toEqual(spent.resourceExpenditures);
  });

  test(monksFocusShortRestRecoveryTestName, () => {
    const monkBuild = armorClassBuild({
      startingClass: "class_monk",
      advancements: ["class_monk"],
    });
    expect(characterBuildResources(monkBuild, unitLibrary)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          resource: expect.objectContaining({ kind: "use_count" }),
        }),
      ]),
    );

    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:monk-focus-rest"),
        build: monkBuild,
        currentHp: Hp(15),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: MONK_MONKS_FOCUS_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
    );

    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 2,
          expended: 2,
          resetCadence: { kind: "short_or_long_rest" },
        }),
      ]),
    );
    expect(
      requireSuccess(characterSheetMonksFocusSaveDc(spent, unitLibrary)),
    ).toMatchObject({
      unitId: MONK_MONKS_FOCUS_UNIT_ID,
      dc: 13,
    });

    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );

    expect(
      requireSuccess(characterSheetResources(shortRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 2,
          expended: 0,
        }),
      ]),
    );

    const longRested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );

    expect(longRested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(longRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 2,
          expended: 0,
        }),
      ]),
    );
  });

  test.each([
    { level: 3, count: 1 },
    { level: 17, count: 2 },
  ])(
    "restores the level $level Action Surge pool after either rest",
    ({ level, count }) => {
      const unitId = authoredUnitId("fighter_action_surge");
      const spentSheet = <
        History extends CharacterSheetInput["build"]["development"] | undefined,
      >(
        build: CharacterSheetInput<History>["build"],
      ) =>
        requireSuccess(
          rebuildCharacterSheetFixture({
            characterId: characterSheetId(
              `character:action-surge-rest-${level}`,
            ),
            build,
            currentHp: Hp(20),
            tempHp: Hp(0),
            unitLibrary,
            resourceExpenditures: [
              {
                tag: "useCountResource",
                unitId,
                expended: resourceCount(count),
              },
            ],
          }),
        );
      const restored =
        level === 3
          ? requireSuccess(
              parseCharacterSheet(
                requireSuccess(
                  retainCharacterSheet({
                    sheet: spentSheet(buildFor("fighter", 3)),
                    unitLibrary,
                  }),
                ),
                unitLibrary,
              ),
            )
          : spentSheet(
              armorClassBuild({
                startingClass: "class_fighter",
                advancements: Array.from(
                  { length: level - 1 },
                  () => "class_fighter",
                ),
              }),
            );
      expect(
        requireSuccess(characterSheetResources(restored, unitLibrary)),
      ).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            tag: "useCountResource",
            unitId,
            count,
            expended: count,
            resetCadence: { kind: "short_or_long_rest" },
          }),
        ]),
      );
      for (const result of [
        completeShortRest({ sheet: restored, unitLibrary }),
        completeLongRest({ sheet: restored, unitLibrary }),
      ]) {
        const rested = requireSuccess(result);
        expect(rested.resourceExpenditures).toEqual([]);
        expect(
          requireSuccess(characterSheetResources(rested, unitLibrary)),
        ).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              tag: "useCountResource",
              unitId,
              count,
              expended: 0,
            }),
          ]),
        );
      }
    },
  );

  test("Short Rest restores one Second Wind use and Long Rest restores all", () => {
    const unitId = authoredUnitId("fighter_second_wind");
    const spent = requireSuccess(
      parseCharacterSheet(
        requireSuccess(
          retainCharacterSheet({
            sheet: requireSuccess(
              rebuildCharacterSheetFixture({
                characterId: characterSheetId("character:second-wind-rest"),
                build: buildFor("fighter", 4),
                currentHp: Hp(20),
                tempHp: Hp(0),
                unitLibrary,
                resourceExpenditures: [
                  {
                    tag: "useCountResource",
                    unitId,
                    expended: resourceCount(3),
                  },
                ],
              }),
            ),
            unitLibrary,
          }),
        ),
        unitLibrary,
      ),
    );
    const secondWind = (sheet: typeof spent) =>
      requireSuccess(characterSheetResources(sheet, unitLibrary)).find(
        (resource) =>
          resource.tag === "useCountResource" && resource.unitId === unitId,
      );
    expect(secondWind(spent)).toMatchObject({
      count: 3,
      expended: 3,
      resetCadence: { kind: "partial_short_full_long", shortRestRefill: 1 },
    });
    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );
    expect(secondWind(shortRested)).toMatchObject({ count: 3, expended: 2 });
    const longRested = requireSuccess(
      completeLongRest({ sheet: shortRested, unitLibrary }),
    );
    expect(longRested.resourceExpenditures).toEqual([]);
    expect(secondWind(longRested)).toMatchObject({ count: 3, expended: 0 });
  });

  test(sorcererFontOfMagicLongRestRecoveryTestName, () => {
    const sorcererBuild = sorcererFontOfMagicBuild();
    expect(characterBuildResources(sorcererBuild, unitLibrary)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          resource: expect.objectContaining({
            kind: "point_pool",
            poolId: SRD_SORCERY_POINTS_POOL_ID,
          }),
        }),
      ]),
    );

    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-rest"),
        build: sorcererBuild,
        currentHp: Hp(12),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "pointPoolResource",
            unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
    );

    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          resource: expect.objectContaining({
            kind: "point_pool",
            poolId: SRD_SORCERY_POINTS_POOL_ID,
          }),
          count: 2,
          expended: 2,
          resetCadence: { kind: "long_rest" },
        }),
      ]),
    );

    const longRested = requireSuccess(
      completeLongRest({ sheet: spent, unitLibrary }),
    );

    expect(longRested.resourceExpenditures).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(longRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 2,
          expended: 0,
        }),
      ]),
    );
  });

  test(sorcererSorcerousRestorationShortRestRecoveryTestName, () => {
    const sorcererBuild = buildFor("sorcerer", 5);
    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:sorcerer-sorcerous-restoration",
        ),
        build: sorcererBuild,
        currentHp: Hp(27),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "pointPoolResource",
            unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
            expended: resourceCount(4),
          },
        ],
      }),
    );

    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 5,
          expended: 4,
          resetCadence: { kind: "long_rest" },
        }),
      ]),
    );

    const shortRested = requireSuccess(
      completeShortRest({
        sheet: spent,
        unitLibrary,
        sorcerousRestoration: {
          recoverSorceryPoints: resourceCount(2),
        },
      }),
    );

    expect(shortRested.resourceExpenditures).toEqual([
      {
        tag: "pointPoolResource",
        unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        expended: resourceCount(2),
      },
    ]);
    expect(shortRested.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("sorcerer_sorcerous_restoration"),
        usedSinceLongRest: true,
      },
    ]);
    expect(
      requireSuccess(
        parseCharacterSheet(
          requireSuccess(
            retainCharacterSheet({ sheet: shortRested, unitLibrary }),
          ),
          unitLibrary,
        ),
      ).restFeatureUses,
    ).toEqual(shortRested.restFeatureUses);
    expect(
      requireSuccess(characterSheetResources(shortRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 5,
          expended: 2,
        }),
      ]),
    );

    expect(
      completeShortRest({
        sheet: shortRested,
        unitLibrary,
        sorcerousRestoration: {
          recoverSorceryPoints: resourceCount(1),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Sorcerous Restoration cannot be used again until a Long Rest.",
      },
    });
    expect(
      completeShortRest({
        sheet: spent,
        unitLibrary,
        sorcerousRestoration: {
          recoverSorceryPoints: resourceCount(3),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Sorcerous Restoration cannot recover more than the feature's half class level cap.",
      },
    });

    const lowerLevelSpent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:sorcerer-no-sorcerous-restoration",
        ),
        build: sorcererFontOfMagicBuild({ sorcererAdvancements: 3 }),
        currentHp: Hp(22),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "pointPoolResource",
            unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
    );

    expect(
      completeShortRest({
        sheet: lowerLevelSpent,
        unitLibrary,
        sorcerousRestoration: {
          recoverSorceryPoints: resourceCount(1),
        },
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Sorcerous Restoration requires the Sorcerer level 5 feature.",
      },
    });

    const longRested = requireSuccess(
      completeLongRest({ sheet: shortRested, unitLibrary }),
    );

    expect(longRested.resourceExpenditures).toEqual([]);
    expect(longRested.restFeatureUses).toEqual([]);
    expect(
      requireSuccess(characterSheetResources(longRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 5,
          expended: 0,
        }),
      ]),
    );
  });

  test(uncannyMetabolismLongRestUseStateTestName, () => {
    const monkBuild = armorClassBuild({
      startingClass: "class_monk",
      advancements: ["class_monk"],
    });
    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:monk-uncanny-used"),
        build: monkBuild,
        currentHp: Hp(15),
        tempHp: Hp(0),
        unitLibrary,
        restFeatureUses: [
          {
            tag: "resourceRecovery",
            featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
            usedSinceLongRest: true,
          },
        ],
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: MONK_MONKS_FOCUS_UNIT_ID,
            expended: resourceCount(2),
          },
        ],
      }),
    );

    expect(
      requireSuccess(
        characterSheetMonkUncannyMetabolismUseState(spent, unitLibrary),
      ),
    ).toMatchObject({
      unitId: MONK_UNCANNY_METABOLISM_UNIT_ID,
      trigger: "roll_initiative",
      optional: true,
      oncePerLongRestUse: {
        resetCadence: { kind: "long_rest" },
      },
      focusRecovery: {
        resourceUnitId: MONK_MONKS_FOCUS_UNIT_ID,
        recoversAllExpended: true,
      },
      healing: {
        target: "self",
        martialArtsDieSourceUnitId: MONK_MARTIAL_ARTS_UNIT_ID,
        martialArtsDie: {
          dice: 1,
          dieSize: 6,
        },
        monkLevelBonus: 2,
      },
      usedSinceLongRest: true,
    });
    expect(requireSuccess(characterSheetResources(spent, unitLibrary))).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 2,
          expended: 2,
        }),
      ]),
    );

    const shortRested = requireSuccess(
      completeShortRest({ sheet: spent, unitLibrary }),
    );

    expect(shortRested.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
        usedSinceLongRest: true,
      },
    ]);
    expect(
      requireSuccess(characterSheetResources(shortRested, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          expended: 0,
        }),
      ]),
    );

    const longRested = requireSuccess(
      completeLongRest({ sheet: shortRested, unitLibrary }),
    );

    expect(longRested.restFeatureUses).toEqual([]);
    expect(
      requireSuccess(
        characterSheetMonkUncannyMetabolismUseState(longRested, unitLibrary),
      ),
    ).toMatchObject({
      unitId: MONK_UNCANNY_METABOLISM_UNIT_ID,
      usedSinceLongRest: false,
    });
  });

  test(uncannyMetabolismInitiativeRecoveryTestName, () => {
    const monkBuild = armorClassBuild({
      startingClass: "class_monk",
      advancements: ["class_monk", "class_monk", "class_monk", "class_monk"],
    });
    const spent = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:monk-uncanny-initiative"),
        build: monkBuild,
        currentHp: Hp(10),
        tempHp: Hp(3),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: MONK_MONKS_FOCUS_UNIT_ID,
            expended: resourceCount(5),
          },
        ],
      }),
    );

    const recovered = requireSuccess(
      useMonkUncannyMetabolismWhenRollingInitiative({
        sheet: spent,
        unitLibrary,
        martialArtsRoll: DieRollResult(7),
      }),
    );

    expect(characterSheetCurrentHp(recovered)).toBe(22);
    expect(characterSheetTempHp(recovered)).toBe(3);
    expect(recovered.resourceExpenditures).toEqual([]);
    expect(recovered.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
        usedSinceLongRest: true,
      },
    ]);
    expect(
      requireSuccess(
        characterSheetMonkUncannyMetabolismUseState(recovered, unitLibrary),
      ),
    ).toMatchObject({
      healing: {
        martialArtsDie: { dice: 1, dieSize: 8 },
        monkLevelBonus: 5,
      },
      usedSinceLongRest: true,
    });
    expect(
      requireSuccess(characterSheetResources(recovered, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "useCountResource",
          unitId: MONK_MONKS_FOCUS_UNIT_ID,
          count: 5,
          expended: 0,
        }),
      ]),
    );

    const nearMaximum = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:monk-uncanny-cap"),
        build: monkBuild,
        currentHp: Hp(28),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "useCountResource",
            unitId: MONK_MONKS_FOCUS_UNIT_ID,
            expended: resourceCount(1),
          },
        ],
      }),
    );

    const capped = requireSuccess(
      useMonkUncannyMetabolismWhenRollingInitiative({
        sheet: nearMaximum,
        unitLibrary,
        martialArtsRoll: DieRollResult(8),
      }),
    );

    expect(characterSheetCurrentHp(capped)).toBe(33);
    expect(capped.resourceExpenditures).toEqual([]);
    expect(capped.restFeatureUses).toEqual([
      {
        tag: "resourceRecovery",
        featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
        usedSinceLongRest: true,
      },
    ]);
  });

  test(uncannyMetabolismInitiativeGatesTestName, () => {
    const monkBuild = armorClassBuild({
      startingClass: "class_monk",
      advancements: ["class_monk", "class_monk", "class_monk", "class_monk"],
    });
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:monk-uncanny-gates"),
        build: monkBuild,
        currentHp: Hp(20),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(
      useMonkUncannyMetabolismWhenRollingInitiative({
        sheet,
        unitLibrary,
        martialArtsRoll: DieRollResult(9),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Uncanny Metabolism Martial Arts die roll must be within d8.",
      },
    });

    const used = requireSuccess(
      useMonkUncannyMetabolismWhenRollingInitiative({
        sheet,
        unitLibrary,
        martialArtsRoll: DieRollResult(4),
      }),
    );
    expect(
      useMonkUncannyMetabolismWhenRollingInitiative({
        sheet: used,
        unitLibrary,
        martialArtsRoll: DieRollResult(4),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Uncanny Metabolism cannot be used again until a Long Rest.",
      },
    });
  });

  test(uncannyMetabolismRejectsUnownedUseStateTestName, () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:unowned-uncanny-metabolism"),
      build: armorClassBuild({ startingClass: "class_fighter" }),
      currentHp: Hp(10),
      tempHp: Hp(0),
      unitLibrary,
      restFeatureUses: [
        {
          tag: "resourceRecovery",
          featureUnitId: authoredUnitId("monk_uncanny_metabolism"),
          usedSinceLongRest: true,
        },
      ],
    });

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource recovery use state requires an earned recovery limited until a Long Rest.",
      },
    });
  });
});
