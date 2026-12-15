// UNIT-PROFILE-COVERAGE: verification-owner:runtime-test character-sheet.resource-exchange
// UNIT-IDENTITY-EVIDENCE: deterministic-admission-projection GH560-DRUID-WILD-RESURGENCE druid_wild_resurgence
import { buildFor } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { unitId } from "@dnd/shared/game-facts";
import { spellSlotLevel } from "@dnd/shared/types";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import { exchangeCharacterSheetResource } from "./resource-exchange.ts";
import { characterSheetSpellSlots } from "./spell-slots.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  DRUID_WILD_SHAPE_UNIT_ID,
  Hp,
  characterSheetId,
  characterSheetResources,
  completeLongRest,
  completeShortRest,
  druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
  parseCharacterSheet,
  rebuildCharacterSheetFixture,
  requireSuccess,
  resourceCount,
  unitLibrary,
} from "./test-support.test-support.ts";

const WILD_RESURGENCE = unitId("druid_wild_resurgence");
const spendSlot = { tag: "spellSlot", spellLevel: spellSlotLevel(1) } as const;
const spendWildShape = {
  tag: "classFeatureUse",
  resourceUnitId: DRUID_WILD_SHAPE_UNIT_ID,
} as const;
const freshTurn = { exchangedThisTurn: false } as const;

function druidSheet(input: {
  readonly druidLevel: number;
  readonly wildShapeExpended: number;
}) {
  return requireSuccess(
    rebuildCharacterSheetFixture({
      characterId: characterSheetId("character:druid-wild-resurgence"),
      build: buildFor("druid", input.druidLevel),
      currentHp: Hp(24),
      tempHp: Hp(0),
      unitLibrary,
      druidCircleLand: { land: "temperate" },
      druidWildShapeKnownFormStatBlockIds:
        druidLevelFiveWildShapeFixtureKnownFormStatBlockIds,
      resourceExpenditures:
        input.wildShapeExpended === 0
          ? []
          : [
              {
                tag: "useCountResource",
                unitId: DRUID_WILD_SHAPE_UNIT_ID,
                expended: resourceCount(input.wildShapeExpended),
              },
            ],
    }),
  );
}

function wildShapeExpended(sheet: ReturnType<typeof druidSheet>) {
  return requireSuccess(characterSheetResources(sheet, unitLibrary)).find(
    (resource) =>
      resource.tag === "useCountResource" &&
      resource.unitId === DRUID_WILD_SHAPE_UNIT_ID,
  )?.expended;
}

function levelOneSlot(sheet: ReturnType<typeof druidSheet>) {
  return characterSheetSpellSlots(sheet)?.find((slot) => slot.spellLevel === 1);
}

function issueMessage(result: Result.Result<unknown, { message: string }>) {
  return Result.isFailure(result) ? result.failure.message : undefined;
}

describe("Wild Resurgence: a Spell Slot for a Wild Shape use", () => {
  test("spends a Spell Slot to regain a use when none are left", () => {
    const sheet = druidSheet({ druidLevel: 5, wildShapeExpended: 2 });
    const exchanged = requireSuccess(
      exchangeCharacterSheetResource({
        sheet,
        unitLibrary,
        featureUnitId: WILD_RESURGENCE,
        spend: spendSlot,
        ownTurn: freshTurn,
      }),
    );
    expect(wildShapeExpended(exchanged)).toBe(1);
    expect(levelOneSlot(exchanged)?.expended).toBe(1);
  });

  test("needs every Wild Shape use expended", () => {
    const result = exchangeCharacterSheetResource({
      sheet: druidSheet({ druidLevel: 5, wildShapeExpended: 1 }),
      unitLibrary,
      featureUnitId: WILD_RESURGENCE,
      spend: spendSlot,
      ownTurn: freshTurn,
    });
    expect(issueMessage(result)).toBe(
      "Resource exchange requires no unexpended uses left.",
    );
  });

  test.each([
    {
      ownTurn: undefined,
      message:
        "Resource exchange limited to once on each of your turns requires your own turn.",
    },
    {
      ownTurn: { exchangedThisTurn: true },
      message: "Resource exchange is already used this turn.",
    },
  ])("works once on each of your turns: $message", ({ ownTurn, message }) => {
    const result = exchangeCharacterSheetResource({
      sheet: druidSheet({ druidLevel: 5, wildShapeExpended: 2 }),
      unitLibrary,
      featureUnitId: WILD_RESURGENCE,
      spend: spendSlot,
      ...(ownTurn === undefined ? {} : { ownTurn }),
    });
    expect(issueMessage(result)).toBe(message);
  });

  test("is not earned before Druid level 5", () => {
    const result = exchangeCharacterSheetResource({
      sheet: druidSheet({ druidLevel: 4, wildShapeExpended: 2 }),
      unitLibrary,
      featureUnitId: WILD_RESURGENCE,
      spend: spendSlot,
      ownTurn: freshTurn,
    });
    expect(issueMessage(result)).toBe(
      "Resource exchange requires an earned exchange feature.",
    );
  });
});

describe("Wild Resurgence: a Wild Shape use for a level 1 Spell Slot", () => {
  test("creates an extra level 1 Spell Slot once until a Long Rest", () => {
    const sheet = druidSheet({ druidLevel: 5, wildShapeExpended: 0 });
    const before = levelOneSlot(sheet);
    const exchanged = requireSuccess(
      exchangeCharacterSheetResource({
        sheet,
        unitLibrary,
        featureUnitId: WILD_RESURGENCE,
        spend: spendWildShape,
      }),
    );
    expect(wildShapeExpended(exchanged)).toBe(1);
    expect(levelOneSlot(exchanged)).toEqual({
      ...before,
      count: resourceCount((before?.count ?? 0) + 1),
    });
    expect(
      issueMessage(
        exchangeCharacterSheetResource({
          sheet: exchanged,
          unitLibrary,
          featureUnitId: WILD_RESURGENCE,
          spend: spendWildShape,
        }),
      ),
    ).toBe("Resource exchange is already used until a Long Rest is finished.");

    const shortRested = requireSuccess(
      completeShortRest({ sheet: exchanged, unitLibrary }),
    );
    expect(levelOneSlot(shortRested)?.count).toBe((before?.count ?? 0) + 1);
    expect(
      issueMessage(
        exchangeCharacterSheetResource({
          sheet: shortRested,
          unitLibrary,
          featureUnitId: WILD_RESURGENCE,
          spend: spendWildShape,
        }),
      ),
    ).toBe("Resource exchange is already used until a Long Rest is finished.");

    const longRested = requireSuccess(
      completeLongRest({
        sheet: exchanged,
        unitLibrary,
        druidCircleLandChoice: "temperate",
      }),
    );
    expect(levelOneSlot(longRested)).toEqual(before);
    expect(
      Result.isSuccess(
        exchangeCharacterSheetResource({
          sheet: longRested,
          unitLibrary,
          featureUnitId: WILD_RESURGENCE,
          spend: spendWildShape,
        }),
      ),
    ).toBe(true);
  });

  test("needs an unexpended Wild Shape use", () => {
    const result = exchangeCharacterSheetResource({
      sheet: druidSheet({ druidLevel: 5, wildShapeExpended: 2 }),
      unitLibrary,
      featureUnitId: WILD_RESURGENCE,
      spend: spendWildShape,
    });
    expect(issueMessage(result)).toBe(
      "Resource exchange requires an unexpended use to spend.",
    );
  });

  test("the created slot and the Long Rest lockout survive a save", () => {
    const exchanged = requireSuccess(
      exchangeCharacterSheetResource({
        sheet: druidSheet({ druidLevel: 5, wildShapeExpended: 0 }),
        unitLibrary,
        featureUnitId: WILD_RESURGENCE,
        spend: spendWildShape,
      }),
    );
    const retained = requireSuccess(
      retainCharacterSheet({ sheet: exchanged, unitLibrary }),
    );
    expect(retained.sheet).toMatchObject({
      createdSpellSlots: [{ spellLevel: 1, count: 1, expended: 0 }],
      restFeatureUses: [
        {
          tag: "resourceExchange",
          featureUnitId: "druid_wild_resurgence",
          spend: {
            kind: "one_class_feature_use",
            resourceUnitId: "druid_wild_shape",
          },
          usedSinceLongRest: true,
        },
      ],
    });
    const restored = requireSuccess(
      parseCharacterSheet(JSON.parse(JSON.stringify(retained)), unitLibrary),
    );
    expect(
      requireSuccess(retainCharacterSheet({ sheet: restored, unitLibrary })),
    ).toEqual(retained);
  });

  test.each([
    {
      name: "a Long Rest lockout",
      sheet: (saved: SavedSheet) => ({
        restFeatureUses: saved.restFeatureUses,
      }),
      message: "Resource exchange requires an earned exchange feature.",
    },
    {
      name: "a created slot",
      sheet: (saved: SavedSheet) => ({
        createdSpellSlots: saved.createdSpellSlots,
      }),
      message:
        "Created Spell Slot state must match a Spell Slot level an earned feature creates.",
    },
  ])("a saved $name needs the earned feature", ({ sheet, message }) => {
    const saved = savedExchange();
    const levelFour = requireSuccess(
      retainCharacterSheet({
        sheet: druidSheet({ druidLevel: 4, wildShapeExpended: 0 }),
        unitLibrary,
      }),
    );
    expect(
      issueMessage(
        parseCharacterSheet(
          {
            ...levelFour,
            sheet: { ...levelFour.sheet, ...sheet(saved.sheet) },
          },
          unitLibrary,
        ),
      ),
    ).toBe(message);
  });

  test.each([
    {
      name: "more created slots than recorded exchange uses",
      sheet: (saved: SavedSheet) => ({
        createdSpellSlots: [{ spellLevel: 1, count: 2, expended: 0 }],
        restFeatureUses: saved.restFeatureUses,
      }),
      message:
        "Created Spell Slot state must not exceed the recorded uses of the exchange that creates it.",
    },
    {
      name: "a created slot without its exchange's recorded use",
      sheet: (saved: SavedSheet) => ({
        createdSpellSlots: saved.createdSpellSlots,
        restFeatureUses: [],
      }),
      message:
        "Created Spell Slot state must not exceed the recorded uses of the exchange that creates it.",
    },
    {
      name: "a lockout naming the once-per-turn exchange",
      sheet: () => ({
        createdSpellSlots: [],
        restFeatureUses: [
          {
            tag: "resourceExchange",
            featureUnitId: "druid_wild_resurgence",
            spend: { kind: "spell_slot" },
            usedSinceLongRest: true,
          },
        ],
      }),
      message:
        "Resource exchange use state requires an exchange limited until a Long Rest.",
    },
    {
      name: "a lockout with an extra key",
      sheet: (saved: SavedSheet) => ({
        restFeatureUses: [{ ...saved.restFeatureUses[0], extra: true }],
      }),
      message:
        "Resource exchange use must contain exactly tag, feature Unit id, spend, and Long Rest use flag.",
    },
    {
      name: "a lockout with an unreadable feature Unit id",
      sheet: (saved: SavedSheet) => ({
        restFeatureUses: [{ ...saved.restFeatureUses[0], featureUnitId: "" }],
      }),
      message: "Expected a value with a length of at least 1",
    },
    {
      name: "a lockout with an unreadable spend",
      sheet: (saved: SavedSheet) => ({
        restFeatureUses: [
          { ...saved.restFeatureUses[0], spend: { kind: "hit_point" } },
        ],
      }),
      message:
        'Expected { readonly "kind": "spell_slot", ... } | { readonly "kind": "one_class_feature_use", ... } | { readonly "kind": "class_feature_points", ... }',
    },
  ])("a saved sheet rejects $name", ({ sheet, message }) => {
    const saved = savedExchange();
    expect(
      issueMessage(
        parseCharacterSheet(
          { ...saved, sheet: { ...saved.sheet, ...sheet(saved.sheet) } },
          unitLibrary,
        ),
      ),
    ).toBe(message);
  });
});

type SavedSheet = ReturnType<typeof savedExchange>["sheet"];

function savedExchange() {
  const exchanged = requireSuccess(
    exchangeCharacterSheetResource({
      sheet: druidSheet({ druidLevel: 5, wildShapeExpended: 0 }),
      unitLibrary,
      featureUnitId: WILD_RESURGENCE,
      spend: spendWildShape,
    }),
  );
  return requireSuccess(
    retainCharacterSheet({ sheet: exchanged, unitLibrary }),
  );
}
