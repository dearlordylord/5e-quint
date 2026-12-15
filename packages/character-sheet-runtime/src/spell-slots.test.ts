import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.font-of-magic-slot-to-sorcery-points
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.font-of-magic-sorcery-points-to-spell-slot
import { describe, expect, test } from "vitest";
import {
  Hp,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  armorClassBuild,
  characterSheetId,
  characterSheetPactSlots,
  characterSheetResources,
  characterSheetSpellSlotSourceState,
  characterSheetSpellSlots,
  completeLongRest,
  convertFontOfMagicSorceryPointsToSpellSlot,
  convertFontOfMagicSpellSlotToSorceryPoints,
  rebuildCharacterSheetFixture,
  replaceCharacterSheetSpellSlotSourceState,
  parseCharacterSheet,
  requireSuccess,
  resourceCount,
  sorcererFontOfMagicBuild,
  sorcererFontOfMagicSlotConversionGateTestName,
  sorcererFontOfMagicSlotConversionTestName,
  sorcererFontOfMagicSlotCreationGateTestName,
  sorcererFontOfMagicSlotCreationTestName,
  spellSlotLevel,
  savedCharacterSheetFixture,
  unitLibrary,
  warlockMagicalCunningBuild,
  wizardBuild,
} from "./test-support.test-support.ts";
import { replaceOrdinarySpellSlotExpenditure } from "./spell-slots.ts";

describe("Character Sheet runtime / spell slots", () => {
  test.each([0, 1])(
    "retains sparse saved resource and ordinary slot expenditures at %i",
    (expended) => {
      const saved = savedCharacterSheetFixture({
        characterId: "character:synthetic-sparse-sorcerer-save",
        build: buildFor("sorcerer", 5),
      });
      const parsed = requireSuccess(
        parseCharacterSheet(
          {
            ...saved,
            sheet: {
              ...saved.sheet,
              resourceExpenditures: [
                {
                  tag: "pointPoolResource",
                  unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
                  expended,
                },
              ],
              spellSlotExpenditures: [
                { spellLevel: 1, expended: 0 },
                { spellLevel: 2, expended: 1 },
              ],
              createdSpellSlots: [{ spellLevel: 1, count: 1, expended: 0 }],
            },
          },
          unitLibrary,
        ),
      );
      const retained = requireSuccess(
        retainCharacterSheet({ sheet: parsed, unitLibrary }),
      );
      expect(retained.sheet).toMatchObject({
        resourceExpenditures:
          expended === 0
            ? []
            : [
                {
                  tag: "pointPoolResource",
                  unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
                  expended,
                },
              ],
        spellSlotExpenditures: [{ spellLevel: 2, expended: 1 }],
        createdSpellSlots: [{ spellLevel: 1, count: 1, expended: 0 }],
      });
      const restored = requireSuccess(
        parseCharacterSheet(JSON.parse(JSON.stringify(retained)), unitLibrary),
      );
      expect(
        requireSuccess(retainCharacterSheet({ sheet: restored, unitLibrary })),
      ).toEqual(retained);
    },
  );

  test.each([0, 1])(
    "retains sparse saved Pact expenditure at %i",
    (expended) => {
      const saved = savedCharacterSheetFixture({
        characterId: "character:synthetic-sparse-warlock-save",
        build: buildFor("warlock", 2),
      });
      const parsed = requireSuccess(
        parseCharacterSheet(
          {
            ...saved,
            sheet: { ...saved.sheet, pactSlotExpenditure: { expended } },
          },
          unitLibrary,
        ),
      );
      const retained = requireSuccess(
        retainCharacterSheet({ sheet: parsed, unitLibrary }),
      );
      expect(
        "pactSlotExpenditure" in retained.sheet
          ? retained.sheet.pactSlotExpenditure
          : undefined,
      ).toEqual(expended === 0 ? undefined : { expended });
      const restored = requireSuccess(
        parseCharacterSheet(JSON.parse(JSON.stringify(retained)), unitLibrary),
      );
      expect(
        requireSuccess(retainCharacterSheet({ sheet: restored, unitLibrary })),
      ).toEqual(retained);
    },
  );

  test("projects no Spell Slot state for a non-spellcasting sheet", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:synthetic-no-spell-slots"),
        build: armorClassBuild({ startingClass: "class_fighter" }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(characterSheetSpellSlots(sheet)).toBeUndefined();
    expect(characterSheetSpellSlotSourceState(sheet)).toBeUndefined();
    expect(
      replaceOrdinarySpellSlotExpenditure({
        expenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
        spellLevel: spellSlotLevel(1),
        expended: resourceCount(0),
      }),
    ).toEqual([]);
  });

  test("projects absent ordinary Spell Slot expenditure as zero against build capacity", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:wizard-zero-slots"),
        build: wizardBuild({ wizardAdvancements: 1 }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(characterSheetSpellSlotSourceState(sheet)).toEqual({
      ordinarySpellSlotExpenditures: [],
      createdSpellSlots: [],
    });
    expect(characterSheetSpellSlots(sheet)).toEqual([
      { spellLevel: 1, count: 3, expended: 0 },
    ]);

    const replaced = requireSuccess(
      replaceCharacterSheetSpellSlotSourceState({
        sheet,
        unitLibrary,
        spellSlotState: {
          ordinarySpellSlotExpenditures: [
            {
              spellLevel: spellSlotLevel(1),
              expended: resourceCount(1),
            },
          ],
          createdSpellSlots: [],
        },
      }),
    );
    expect(characterSheetSpellSlots(replaced)).toEqual([
      { spellLevel: 1, count: 3, expended: 1 },
    ]);
  });

  test("projects absent Pact Slot expenditure as zero against build capacity", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:warlock-zero-pact"),
        build: warlockMagicalCunningBuild({
          warlockAdvancements: 0,
          pactSlotCount: 1,
          pactSlotLevel: 1,
        }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(characterSheetPactSlots(sheet)).toEqual({
      slotLevel: 1,
      count: 1,
      expended: 0,
    });
  });

  test("projects level-10 Warlock Pact Slots without spell-level-6 access", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:warlock-level-10-pact"),
        build: warlockMagicalCunningBuild({
          warlockAdvancements: 9,
          pactSlotCount: 2,
          pactSlotLevel: 5,
        }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(characterSheetPactSlots(sheet)).toEqual({
      slotLevel: 5,
      count: 2,
      expended: 0,
    });
    expect(characterSheetSpellSlots(sheet)).toEqual([]);
  });

  test("rejects nonzero ordinary Spell Slot expenditure above build capacity", () => {
    const sheet = rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:wizard-slot-over-capacity"),
      build: wizardBuild({ wizardAdvancements: 1 }),
      tempHp: Hp(0),
      unitLibrary,
      spellSlotExpenditures: [
        {
          spellLevel: spellSlotLevel(1),
          expended: resourceCount(4),
        },
      ],
    });

    expect(sheet).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Slot state does not match build capacity for level 1.",
      },
    });
  });

  test.each([
    {
      name: "ordinary expenditure carrying capacity",
      field: "spellSlotExpenditures",
      entries: [{ spellLevel: 1, count: 3, expended: 0 }],
      message:
        "Spell Slot expenditure state must contain exactly spell level and expended count.",
    },
    {
      name: "created slot carrying an extra field",
      field: "createdSpellSlots",
      entries: [
        { spellLevel: 1, count: 1, expended: 0, source: "fontOfMagic" },
      ],
      message:
        "Created Spell Slot state must contain exactly spell level, count, and expended count.",
    },
  ])("rejects stored $name", ({ field, entries, message }) => {
    const save = savedCharacterSheetFixture({
      characterId: "character:stale-spell-slots",
      build: buildFor("wizard", 2),
    });
    expect(
      parseCharacterSheet(
        {
          ...save,
          sheet: { ...save.sheet, [field]: entries },
        },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: { message },
    });
  });

  test(sorcererFontOfMagicSlotConversionTestName, () => {
    const sorcererBuild = sorcererFontOfMagicBuild({
      sorcererAdvancements: 2,
      spellSlots: [
        { spellLevel: 1, count: 4 },
        { spellLevel: 2, count: 2 },
      ],
    });
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-convert"),
        build: sorcererBuild,
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(2), expended: resourceCount(1) },
        ],
        resourceExpenditures: [
          {
            tag: "pointPoolResource",
            unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
            expended: resourceCount(3),
          },
        ],
      }),
    );

    const converted = requireSuccess(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    );

    expect(characterSheetSpellSlots(converted)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 2, expended: 2 },
    ]);
    expect(
      requireSuccess(characterSheetResources(converted, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 3,
          expended: 1,
        }),
      ]),
    );
  });

  test(sorcererFontOfMagicSlotConversionGateTestName, () => {
    const sorcererBuild = sorcererFontOfMagicBuild();
    const capped = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-capped"),
        build: sorcererBuild,
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [],
      }),
    );

    expect(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: capped,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource exchange would gain more points than the pool's maximum.",
      },
    });

    const spentSlots = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-no-slot"),
        build: sorcererBuild,
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(3) },
        ],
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
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: spentSlots,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Slot spend requires an unexpended ordinary Spell Slot.",
      },
    });

    const wizard = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-wizard"),
        build: wizardBuild({ wizardAdvancements: 1 }),
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(1), expended: resourceCount(1) },
        ],
      }),
    );

    expect(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: wizard,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Font of Magic exchange requires the Sorcerer Font of Magic feature.",
      },
    });
    expect(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: wizard,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Font of Magic exchange requires the Sorcerer Font of Magic feature.",
      },
    });
  });

  test(sorcererFontOfMagicSlotCreationTestName, () => {
    const sorcererBuild = buildFor("sorcerer", 5);
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-create"),
        build: sorcererBuild,
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    expect(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-aggregate"),
        build: sorcererBuild,
        tempHp: Hp(0),
        unitLibrary,
        spellSlotExpenditures: [
          { spellLevel: spellSlotLevel(3), expended: resourceCount(3) },
        ],
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message: "Spell Slot state does not match build capacity for level 3.",
      },
    });

    const created = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet,
        unitLibrary,
        spellLevel: spellSlotLevel(3),
      }),
    );

    expect(characterSheetSpellSlots(created)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 3, expended: 0 },
      { spellLevel: 3, count: 3, expended: 0 },
    ]);
    expect(
      requireSuccess(characterSheetResources(created, unitLibrary)),
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          tag: "pointPoolResource",
          unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
          count: 5,
          expended: 5,
        }),
      ]),
    );

    expect(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: created,
        unitLibrary,
        spellLevel: spellSlotLevel(3),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Spell Slot spend requires a Spell Slot source when ordinary and created Spell Slots are both available.",
      },
    });

    const createdSlotConverted = requireSuccess(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: created,
        unitLibrary,
        spellLevel: spellSlotLevel(3),
        spellSlotSource: "created",
      }),
    );
    expect(characterSheetSpellSlotSourceState(createdSlotConverted)).toEqual({
      ordinarySpellSlotExpenditures: [],
      createdSpellSlots: [{ spellLevel: 3, count: 1, expended: 1 }],
    });
    expect(characterSheetSpellSlots(createdSlotConverted)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 3, expended: 0 },
      { spellLevel: 3, count: 3, expended: 1 },
    ]);
    expect(
      requireSuccess(
        characterSheetResources(createdSlotConverted, unitLibrary),
      ),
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

    if (
      !("spellSlotExpenditures" in created) ||
      !("createdSpellSlots" in created)
    ) {
      throw new Error(
        "Expected Font of Magic sheet to carry Spell Slot state.",
      );
    }
    const saved = requireSuccess(
      retainCharacterSheet({ sheet: created, unitLibrary }),
    );
    const parsedWithExpendedCreatedSlot = requireSuccess(
      parseCharacterSheet(
        {
          ...saved,
          sheet: {
            ...saved.sheet,
            createdSpellSlots: created.createdSpellSlots.map((slot) =>
              slot.spellLevel === spellSlotLevel(3)
                ? { ...slot, expended: resourceCount(1) }
                : slot,
            ),
          },
        },
        unitLibrary,
      ),
    );
    if (
      !("spellSlotExpenditures" in parsedWithExpendedCreatedSlot) ||
      !("createdSpellSlots" in parsedWithExpendedCreatedSlot)
    ) {
      throw new Error(
        "Expected parsed Font of Magic sheet to carry Spell Slot state.",
      );
    }
    expect(parsedWithExpendedCreatedSlot.spellSlotExpenditures).toEqual([]);
    expect(parsedWithExpendedCreatedSlot.createdSpellSlots).toEqual([
      { spellLevel: 3, count: 1, expended: 1 },
    ]);
    expect(characterSheetSpellSlots(parsedWithExpendedCreatedSlot)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 3, expended: 0 },
      { spellLevel: 3, count: 3, expended: 1 },
    ]);

    const longRested = requireSuccess(
      completeLongRest({ sheet: created, unitLibrary }),
    );

    expect(characterSheetSpellSlots(longRested)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 3, expended: 0 },
      { spellLevel: 3, count: 2, expended: 0 },
    ]);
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

  test(sorcererFontOfMagicSlotCreationGateTestName, () => {
    const levelTwoSorcerer = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-create-level"),
        build: sorcererFontOfMagicBuild(),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    expect(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: levelTwoSorcerer,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource exchange requires class level 3 for a level 2 Spell Slot.",
      },
    });

    const lowPoints = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:sorcerer-font-create-points"),
        build: sorcererFontOfMagicBuild({
          sorcererAdvancements: 2,
          spellSlots: [
            { spellLevel: 1, count: 4 },
            { spellLevel: 2, count: 2 },
          ],
        }),
        tempHp: Hp(0),
        unitLibrary,
        resourceExpenditures: [
          {
            tag: "pointPoolResource",
            unitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
            expended: resourceCount(1),
          },
        ],
      }),
    );

    expect(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: lowPoints,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource exchange requires enough unexpended points to spend.",
      },
    });

    expect(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: lowPoints,
        unitLibrary,
        spellLevel: spellSlotLevel(6),
      }),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Resource exchange has no point cost for a Spell Slot of that level.",
      },
    });
  });

  test("a saved sheet holds only created slots its Sorcerer level can create", () => {
    const retained = savedCharacterSheetFixture({
      characterId: "character:sorcerer-saved-created-gate",
      build: buildFor("sorcerer", 2),
    });
    const withCreatedSlot = (spellLevel: number) =>
      parseCharacterSheet(
        {
          ...retained,
          sheet: {
            ...retained.sheet,
            createdSpellSlots: [{ spellLevel, count: 1, expended: 0 }],
          },
        },
        unitLibrary,
      );

    expect(withCreatedSlot(1)._tag).toBe("Success");
    expect(withCreatedSlot(2)).toMatchObject({
      _tag: "Failure",
      failure: {
        message:
          "Created Spell Slot state must match a Spell Slot level an earned feature creates.",
      },
    });
  });

  test("adds another created slot at an existing created level", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId(
          "character:synthetic-repeat-created-slot",
        ),
        build: sorcererFontOfMagicBuild({ sorcererAdvancements: 4 }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );
    const first = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    );
    const second = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: first,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    );

    expect(
      characterSheetSpellSlotSourceState(second)?.createdSpellSlots,
    ).toEqual([{ spellLevel: 1, count: 2, expended: 0 }]);
  });

  test("spends and creates slots across ordinary and created-only levels", () => {
    const sheet = requireSuccess(
      rebuildCharacterSheetFixture({
        characterId: characterSheetId("character:synthetic-created-only-level"),
        build: sorcererFontOfMagicBuild({
          sorcererAdvancements: 4,
          spellSlots: [{ spellLevel: 1, count: 4 }],
        }),
        tempHp: Hp(0),
        unitLibrary,
      }),
    );

    const createdLevelTwo = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    );
    expect(characterSheetSpellSlots(createdLevelTwo)).toEqual([
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 1, expended: 0 },
    ]);

    const spentCreatedLevelTwo = requireSuccess(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: createdLevelTwo,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    );
    const spentOrdinaryLevelOne = requireSuccess(
      convertFontOfMagicSpellSlotToSorceryPoints({
        sheet: spentCreatedLevelTwo,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
        spellSlotSource: "ordinary",
      }),
    );
    expect(characterSheetSpellSlotSourceState(spentOrdinaryLevelOne)).toEqual({
      ordinarySpellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: 1 },
      ],
      createdSpellSlots: [
        { spellLevel: spellSlotLevel(2), expended: 1, count: 1 },
      ],
    });

    const createdLevelOne = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: spentOrdinaryLevelOne,
        unitLibrary,
        spellLevel: spellSlotLevel(1),
      }),
    );
    const createdLevelTwoAgain = requireSuccess(
      convertFontOfMagicSorceryPointsToSpellSlot({
        sheet: createdLevelOne,
        unitLibrary,
        spellLevel: spellSlotLevel(2),
      }),
    );

    expect(characterSheetSpellSlotSourceState(createdLevelTwoAgain)).toEqual({
      ordinarySpellSlotExpenditures: [
        { spellLevel: spellSlotLevel(1), expended: 1 },
      ],
      createdSpellSlots: [
        { spellLevel: spellSlotLevel(1), count: 1, expended: 0 },
        { spellLevel: spellSlotLevel(2), count: 2, expended: 1 },
      ],
    });
  });
});
