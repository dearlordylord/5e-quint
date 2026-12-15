// KERNEL-COVERAGE: parity-witness SHEET.FEATURE_RESOURCES.USE_COUNT_RECOVERY
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.use-count-resource-recovery
// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.resource-exchange
import { describe, expect, test } from "vitest";
import { Option, Result } from "effect";
import { projectFixtureCatalog } from "./class-feature-catalog.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { spellSlotLevel } from "@dnd/shared/types";
import { exchangeCharacterSheetResource } from "./resource-exchange.ts";
import {
  Hp,
  SORCERER_FONT_OF_MAGIC_UNIT_ID,
  characterSheetId,
  completeShortRest,
  completeLongRest,
  rebuildCharacterSheetFixture,
  requireSuccess,
  resourceCount,
  sorcererFontOfMagicBuild,
  unitLibrary,
} from "./test-support.test-support.ts";
import { characterSheetSpellSlots } from "./spell-slots.ts";
import {
  bardSheet,
  inspirationExpended,
} from "./use-count-resource-recovery.test-support.ts";
describe("source-linked use-count recovery", () => {
  test("Font changes the existing pool's Short Rest recovery at level five", () => {
    expect(
      inspirationExpended(
        requireSuccess(completeShortRest({ sheet: bardSheet(4), unitLibrary })),
      ),
    ).toBe(1);
    expect(
      inspirationExpended(
        requireSuccess(completeShortRest({ sheet: bardSheet(5), unitLibrary })),
      ),
    ).toBe(0);
    expect(
      inspirationExpended(
        requireSuccess(completeLongRest({ sheet: bardSheet(5), unitLibrary })),
      ),
    ).toBe(0);
  });
  test("a slot exchange atomically spends one slot and restores one use", () => {
    const sheet = bardSheet(5);
    const result = requireSuccess(
      exchangeCharacterSheetResource({
        sheet,
        unitLibrary,
        featureUnitId: unitId("bard_font_of_inspiration"),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(2) },
      }),
    );
    expect(inspirationExpended(result)).toBe(0);
    expect(
      characterSheetSpellSlots(result)?.find((slot) => slot.spellLevel === 2)
        ?.expended,
    ).toBe(1);
  });
  test.each([
    {
      level: 4 as const,
      expended: 1,
      featureUnitId: "bard_font_of_inspiration",
    },
    {
      level: 5 as const,
      expended: 0,
      featureUnitId: "bard_font_of_inspiration",
    },
    {
      level: 5 as const,
      expended: 1,
      featureUnitId: "bard_bardic_inspiration",
    },
  ])(
    "rejects missing feature, full pool, or forged owner %#",
    ({ level, expended, featureUnitId }) => {
      const result = exchangeCharacterSheetResource({
        sheet: bardSheet(level, expended),
        unitLibrary,
        featureUnitId: unitId(featureUnitId),
        spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
      });
      expect(result._tag).toBe("Failure");
    },
  );
});

test("unavailable Spell Slots reject recovery without changing the pool", () => {
  const sheet = bardSheet(5);
  for (const spellSlotSource of [undefined, "ordinary", "created"] as const) {
    const result = exchangeCharacterSheetResource({
      sheet,
      unitLibrary,
      featureUnitId: unitId("bard_font_of_inspiration"),
      spend: {
        tag: "spellSlot",
        spellLevel: spellSlotLevel(9),
        ...(spellSlotSource === undefined ? {} : { spellSlotSource }),
      },
    });
    expect(Result.isFailure(result)).toBe(true);
    expect(inspirationExpended(sheet)).toBe(1);
    expect(
      characterSheetSpellSlots(sheet)?.every((slot) => slot.expended === 0),
    ).toBe(true);
  }
});

test("unreadable recovery and resource records return typed errors", () => {
  const sheet = bardSheet(5);
  for (const missing of [
    "bard_font_of_inspiration",
    "bard_bardic_inspiration",
  ] as const) {
    const catalog = projectFixtureCatalog(unitLibrary, (unit) =>
      unit.id === missing ? Option.none() : Option.some(unit),
    );
    const result = exchangeCharacterSheetResource({
      sheet,
      unitLibrary: catalog,
      featureUnitId: unitId("bard_font_of_inspiration"),
      spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
    });
    expect(Result.isFailure(result)).toBe(true);
    expect(inspirationExpended(sheet)).toBe(1);
  }
});

test("an exchange cannot spend a slot without the pool it gains", () => {
  const sheet = bardSheet(5);
  const catalog = projectFixtureCatalog(unitLibrary, (unit) =>
    unit.kind === "class_feature" &&
    unit.className === "bard" &&
    unit.mechanics.family === "resource_recovery"
      ? Option.some({
          ...unit,
          mechanics: {
            ...unit.mechanics,
            exchanges: [
              {
                actionCost: "none" as const,
                spend: { kind: "spell_slot" as const },
                gain: {
                  kind: "one_expended_class_feature_use" as const,
                  resourceUnitId: unitId("synthetic_absent_use_pool"),
                },
              },
            ] as const,
          },
        })
      : Option.some(unit),
  );
  expect(
    exchangeCharacterSheetResource({
      sheet,
      unitLibrary: catalog,
      featureUnitId: unitId("bard_font_of_inspiration"),
      spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      message: "Resource exchange requires its linked use-count resource.",
    },
  });
  expect(inspirationExpended(sheet)).toBe(1);
});

test("Font of Inspiration has no exchange that spends a class feature use", () => {
  expect(
    exchangeCharacterSheetResource({
      sheet: bardSheet(5),
      unitLibrary,
      featureUnitId: unitId("bard_font_of_inspiration"),
      spend: {
        tag: "classFeatureUse",
        resourceUnitId: unitId("bard_bardic_inspiration"),
      },
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      message: "Selected feature has no resource exchange for that spend.",
    },
  });
});

test("Font of Magic's exchanges trade Spell Slots and points through the shared exchange", () => {
  const sheet = requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:sorcerer-shared-exchange"),
      build: sorcererFontOfMagicBuild({ sorcererAdvancements: 2 }),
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
  const sorceryPointsExpended = (current: typeof sheet) =>
    current.resourceExpenditures.find(
      (expenditure) => expenditure.tag === "pointPoolResource",
    )?.expended ?? 0;
  const converted = requireSuccess(
    exchangeCharacterSheetResource({
      sheet,
      unitLibrary,
      featureUnitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
      spend: { tag: "spellSlot", spellLevel: spellSlotLevel(1) },
    }),
  );
  expect(sorceryPointsExpended(converted)).toBe(1);
  const created = requireSuccess(
    exchangeCharacterSheetResource({
      sheet: converted,
      unitLibrary,
      featureUnitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
      spend: {
        tag: "classFeaturePoints",
        resourceUnitId: SORCERER_FONT_OF_MAGIC_UNIT_ID,
        createdSpellSlotLevel: spellSlotLevel(1),
      },
    }),
  );
  expect(sorceryPointsExpended(created)).toBe(3);
  expect(
    (created.createdSpellSlots ?? []).map((slot) => [
      slot.spellLevel,
      slot.count,
    ]),
  ).toEqual([[1, 1]]);
});
