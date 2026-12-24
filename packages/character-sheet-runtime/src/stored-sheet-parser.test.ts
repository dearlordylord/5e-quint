import {
  DieRollResult,
  Hp,
  resourceCount,
  spellSlotLevel,
} from "@dnd/shared/types";
import {
  advanceCharacterBuildClassLevel,
  CHARACTER_CREATION_SUPPORT_PROFILE,
  decodeStoredCharacterBuild,
  finalizeCharacterDraft,
  classUnitIdFromUnitId,
  retainCharacterBuild,
} from "@dnd/character-creation-runtime";
import { characterClassLevel, unitId } from "@dnd/shared/game-facts";
import { Result } from "effect";
import fc from "fast-check";
import { describe, expect, test } from "vitest";

import { ownedChargedItemFixture } from "../../character-creation-runtime/src/owned-charged-item.test-support.ts";
import {
  buildFor,
  draftFor,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { testProgression } from "../../character-creation-runtime/src/supported-progression-fill.test-support.ts";
import { setCharacterSheetEquipmentLoadout } from "./equipment-loadout.ts";
import {
  createFreshCharacterSheet,
  parseCharacterSheet,
  parseFreshCharacterSheet,
  rebuildCharacterSheet,
  retainCharacterSheet,
  type CharacterSheetSaveIssue,
} from "./index.ts";
import { characterSheetId, type CharacterSheet } from "./sheet-types.ts";
import {
  fixture,
  rest,
  sheetAt,
  success,
  wizardSpellcastingGainChoices,
} from "./prepared-spell-rest-replacement.test-support.ts";

import { reselectFighterMastery } from "./mastery-retention.test-support.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";
import { completeLongRest, unitLibrary } from "./test-support.test-support.ts";
import {
  parseResourceCount,
  parseStoredBookOfShadowsPresence,
  parseStoredCreatedSpellSlots,
  parseStoredDruidCircleLand,
  parseStoredDruidWildShapeKnownForms,
  parseStoredHitPoints,
  parseStoredPactSlotExpenditure,
  parseStoredResourceExpenditures,
  parseStoredSpellSlotExpenditures,
} from "./stored-sheet-parser.ts";

describe("stored Character Sheet primitive parsers", () => {
  test("resource counts parse exactly the nonnegative integers", () => {
    fc.assert(
      fc.property(fc.integer(), (value) => {
        expect(Result.isSuccess(parseResourceCount(value))).toBe(value >= 0);
      }),
    );
    fc.assert(
      fc.property(
        fc.oneof(
          fc
            .double({ noNaN: true, noDefaultInfinity: true })
            .filter(Number.isFinite),
          fc.string(),
          fc.boolean(),
          fc.constant(null),
        ),
        (value) => {
          if (typeof value !== "number" || !Number.isInteger(value)) {
            expect(Result.isFailure(parseResourceCount(value))).toBe(true);
          }
        },
      ),
    );
  });

  test.each([
    {
      name: "non-object hit points",
      value: null,
      expected: "Expected Character Sheet hit points.",
    },
    {
      name: "positive HP cannot be zero",
      value: { tag: "positive", currentHp: 0, tempHp: 0 },
      expected: "Positive-HP Character Sheet requires positive current HP.",
    },
    {
      name: "invalid temporary HP",
      value: { tag: "positive", currentHp: 1, tempHp: -1 },
      expected: "Expected nonnegative HP.",
    },
    {
      name: "unknown HP state",
      value: { tag: "other" },
      expected: "Expected Character Sheet hit point state.",
    },
    {
      name: "unknown zero-HP lifecycle",
      value: { tag: "zero", lifecycle: { tag: "other" } },
      expected: "Expected zero-HP lifecycle state.",
    },
    {
      name: "non-object Stable recovery",
      value: { tag: "zero", lifecycle: { tag: "stable", recovery: null } },
      expected: "Expected Stable recovery state.",
    },
    {
      name: "non-numeric recovery-roll elapsed time",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: {
            kind: "regains1HpAfter1d4Hours",
            elapsedBeforeRecoveryRoll: "0",
          },
        },
      },
      expected: "Stable recovery elapsed time must be elapsed-time ticks.",
    },
    {
      name: "invalid recovery-roll elapsed time",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: {
            kind: "regains1HpAfter1d4Hours",
            elapsedBeforeRecoveryRoll: -1,
          },
        },
      },
      expected: "Stable recovery elapsed time must be elapsed-time ticks.",
    },
    {
      name: "non-numeric fixed recovery time",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: { kind: "regains1HpAfter", remaining: "1" },
        },
      },
      expected:
        "Stable recovery remaining time must be positive elapsed-time ticks.",
    },
    {
      name: "non-positive fixed recovery time",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "stable",
          recovery: { kind: "regains1HpAfter", remaining: 0 },
        },
      },
      expected:
        "Stable recovery remaining time must be positive elapsed-time ticks.",
    },
    {
      name: "non-object death saves",
      value: {
        tag: "zero",
        lifecycle: { tag: "unstable", deathSaves: null },
      },
      expected: "Expected death saves.",
    },
    {
      name: "out-of-range death saves",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "dead",
          deathSaves: { successes: -1, failures: 0 },
        },
      },
      expected: "Death saves must be counts from 0 to 3.",
    },
    {
      name: "non-finite death saves",
      value: {
        tag: "zero",
        lifecycle: {
          tag: "dead",
          deathSaves: { successes: Number.NaN, failures: 3 },
        },
      },
      expected: "Death saves must be counts from 0 to 3.",
    },
  ])("returns a typed issue for $name", ({ value, expected }) => {
    expectIssue(
      parseStoredHitPoints(value === null ? value : { tempHp: 0, ...value }),
      expected,
    );
  });
});

describe("stored Character Sheet resource and optional feature-state parsers", () => {
  test("round-trips each supported resource expenditure shape", () => {
    const value = [
      { tag: "layOnHandsHealingPool", expended: 2 },
      {
        tag: "useCountResource",
        unitId: "druid_wild_shape",
        expended: 1,
      },
      {
        tag: "pointPoolResource",
        unitId: "sorcerer_font_of_magic",
        expended: 3,
      },
      {
        tag: "spellAccessFreeCast",
        sourceUnitId: "feat_magic_initiate_wizard",
        spellId: "burning_hands",
        expended: 1,
      },
    ];
    expect(parseStoredResourceExpenditures(value)).toEqual(
      Result.succeed(value),
    );
  });

  test.each([
    {
      name: "non-list state",
      value: null,
      expected: "Character Sheet requires resource expenditure state.",
    },
    {
      name: "unknown expenditure",
      value: [{ tag: "unknown", expended: 0 }],
      expected: "Expected Character Sheet resource expenditure.",
    },
    {
      name: "non-record expenditure",
      value: [null],
      expected: "Expected Character Sheet resource expenditure.",
    },
    {
      name: "invalid use-count expenditure count",
      value: [
        {
          tag: "useCountResource",
          unitId: "druid_wild_shape",
          expended: -1,
        },
      ],
      expected: "Expected nonnegative resource count.",
    },
    {
      name: "invalid point-pool expenditure count",
      value: [
        {
          tag: "pointPoolResource",
          unitId: "sorcerer_font_of_magic",
          expended: -1,
        },
      ],
      expected: "Expected nonnegative resource count.",
    },
    {
      name: "invalid Spell Access free-cast expenditure count",
      value: [
        {
          tag: "spellAccessFreeCast",
          sourceUnitId: "feat_magic_initiate_wizard",
          spellId: "burning_hands",
          expended: -1,
        },
      ],
      expected: "Expected nonnegative resource count.",
    },
    {
      name: "extra Spell Access free-cast field",
      value: [
        {
          tag: "spellAccessFreeCast",
          sourceUnitId: "feat_magic_initiate_wizard",
          spellId: "burning_hands",
          expended: 0,
          count: 1,
        },
      ],
      expected:
        "Character Sheet Spell Access free-cast expenditure must contain exactly tag, source Unit id, spell Unit id, and expended count.",
    },
    {
      name: "extra keyed field",
      value: [
        {
          tag: "useCountResource",
          unitId: "druid_wild_shape",
          expended: 0,
          count: 2,
        },
      ],
      expected:
        "Character Sheet keyed resource expenditure must contain exactly tag, Unit id, and expended count.",
    },
    {
      name: "extra tagged field",
      value: [{ tag: "layOnHandsHealingPool", expended: 0, unitId: "x" }],
      expected:
        "Character Sheet tagged resource expenditure must contain exactly tag and expended count.",
    },
    {
      name: "invalid expenditure count",
      value: [{ tag: "layOnHandsHealingPool", expended: -1 }],
      expected: "Expected nonnegative resource count.",
    },
    {
      name: "non-string use-count Unit id",
      value: [{ tag: "useCountResource", unitId: 1, expended: 0 }],
      expected:
        "Character Sheet use-count expenditure requires a supported class feature Unit id.",
    },
    {
      name: "unsupported point-pool Unit id",
      value: [{ tag: "pointPoolResource", unitId: "unknown", expended: 0 }],
      expected:
        "Character Sheet point-pool expenditure requires a supported class feature Unit id.",
    },
  ])("rejects $name", ({ value, expected }) => {
    expectIssue(parseStoredResourceExpenditures(value), expected);
  });

  test("distinguishes omitted, valid, and invalid Wild Shape state", () => {
    expect(parseStoredDruidWildShapeKnownForms(undefined)).toEqual(
      Result.succeed(undefined),
    );
    expect(
      parseStoredDruidWildShapeKnownForms({
        statBlockIds: ["stat_block_rat"],
      }),
    ).toEqual(Result.succeed({ statBlockIds: ["stat_block_rat"] }));
    expectIssue(
      parseStoredDruidWildShapeKnownForms({ statBlockIds: [1] }),
      "Expected Wild Shape known-form state.",
    );
  });

  test("distinguishes omitted, valid, and invalid Circle of the Land state", () => {
    expect(parseStoredDruidCircleLand(undefined)).toEqual(
      Result.succeed(undefined),
    );
    expect(parseStoredDruidCircleLand({ land: "temperate" })).toEqual(
      Result.succeed({ land: "temperate" }),
    );
    expectIssue(
      parseStoredDruidCircleLand({ land: "moon" }),
      "Expected Circle of the Land selected land state.",
    );
  });

  test("distinguishes omitted Book of Shadows presence from its two selections", () => {
    expect(parseStoredBookOfShadowsPresence(undefined)).toEqual(
      Result.succeed(undefined),
    );
    expect(parseStoredBookOfShadowsPresence({ tag: "onPerson" })).toEqual(
      Result.succeed({ tag: "onPerson" }),
    );
    expect(parseStoredBookOfShadowsPresence({ tag: "notOnPerson" })).toEqual(
      Result.succeed({ tag: "notOnPerson" }),
    );
    expectIssue(
      parseStoredBookOfShadowsPresence({ tag: "forged" }),
      "Character Sheet Book of Shadows presence is invalid.",
    );
  });
});

test("stored Spell Slots retain expenditure and created slots without capacity data", () => {
  expect(
    parseStoredSpellSlotExpenditures([{ spellLevel: 1, expended: 1 }]),
  ).toEqual(Result.succeed([{ spellLevel: 1, expended: 1 }]));
  expectIssue(
    parseStoredSpellSlotExpenditures([
      { spellLevel: 1, count: 4, expended: 0 },
    ]),
    "Spell Slot expenditure state must contain exactly spell level and expended count.",
  );
  expect(
    parseStoredCreatedSpellSlots([{ spellLevel: 1, count: 1, expended: 1 }]),
  ).toEqual(Result.succeed([{ spellLevel: 1, count: 1, expended: 1 }]));
  expect(parseStoredPactSlotExpenditure({ expended: 1 })).toEqual(
    Result.succeed({ expended: 1 }),
  );
  expectIssue(
    parseStoredPactSlotExpenditure({ slotLevel: 1, count: 4, expended: 0 }),
    "Pact Slot expenditure state must contain exactly expended count.",
  );
});

test("standalone save rejects missing decisions, forged choices and derived values", () => {
  const sheet = sheetAt(5);
  const save = success(retainCharacterSheet({ sheet, unitLibrary }));
  const { build: retained } = save.sheet;
  const { creation } = retained.development;
  expect(parseCharacterSheet(sheet, unitLibrary)).toMatchObject({
    _tag: "Failure",
    failure: { tag: "unsupportedCharacterSheetSaveFormat" },
  });
  expect(
    parseCharacterSheet({ ...save, formatVersion: 2 }, unitLibrary),
  ).toMatchObject({
    _tag: "Failure",
    failure: { tag: "unsupportedCharacterSheetSaveFormat" },
  });
  for (const storedBuild of [
    { equipment: retained.equipment, preparedSpells: retained.preparedSpells },
    { ...retained, abilityScores: sheet.build.abilityScores },
    { ...retained, features: sheet.build.features },
  ]) {
    expect(
      parseCharacterSheet(
        { ...save, sheet: { ...save.sheet, build: storedBuild } },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: { tag: "malformedCharacterSheetSave" },
    });
  }
  expect(
    parseCharacterSheet(
      { ...save, sheet: { ...save.sheet, maximumHp: 99 } },
      unitLibrary,
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: "Unexpected stored Character Sheet field: maximumHp." },
  });
  const withChoices = (choices: typeof creation.choices) => ({
    ...save,
    sheet: {
      ...save.sheet,
      build: {
        ...retained,
        development: {
          ...retained.development,
          creation: { ...creation, choices },
        },
      },
    },
  });
  expect(parseCharacterSheet(withChoices([]), unitLibrary)).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: { tag: "missingCreationChoices" },
    },
  });
  const [first] = creation.choices;
  if (first === undefined)
    throw new Error("The Wizard fixture requires creation choices.");
  expect(
    parseCharacterSheet(withChoices([...creation.choices, first]), unitLibrary),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: { tag: "invalidCreationChoices" },
    },
  });
});

test("Wizard save restores preparation around a rolled gain, expenditure, and the next gain", () => {
  const first = fixture();
  const prepared = success(rest(first.sheet, first.replacement));
  const classUnitId = success(
    classUnitIdFromUnitId({
      unitLibrary,
      classUnitId: first.source.sourceUnitId,
    }),
  );
  const nextGain = (sheet: CharacterSheet, rolled: boolean) =>
    advanceCharacterBuildClassLevel({
      build: sheet.build,
      unitLibrary,
      levelGain: {
        tag: "classLevelGain",
        classUnitId,
        hitPointRule: rolled
          ? { tag: "rolledHigherLevelGain", hitDieResult: DieRollResult(4) }
          : { tag: "fixedHigherLevelGain" },
        gainedChoices: wizardSpellcastingGainChoices(sheet),
      },
    });
  const gained = success(nextGain(prepared, true));
  const rebuilt = success(
    rebuildCharacterSheet({
      characterId: prepared.characterId,
      build: gained,
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(2),
      currentHp: Hp(11),
      conditions: ["poisoned"],
      spentHitDice: [{ classUnitId, spent: resourceCount(1) }],
      companion: { tag: "none" },
      unitLibrary,
    }),
  );
  const later = fixture(rebuilt);
  const shortRested = success(rest(later.sheet, later.replacement));
  const spent = success(
    spendCharacterSheetSpellSlot({
      sheet: shortRested,
      spellLevel: spellSlotLevel(1),
      spellSlotSource: undefined,
    }),
  );
  const save = success(retainCharacterSheet({ sheet: spent, unitLibrary }));
  expect(save.sheet.build.development.levelGains).toMatchObject([
    {
      gain: { hitPointRule: { tag: "rolledHigherLevelGain", hitDieResult: 4 } },
      preparedSpellIdsBeforeGain:
        prepared.build.spellcasting?.sources[0]?.preparedSpells,
    },
  ]);
  expect(save.sheet.build.preparedSpells).toEqual([
    {
      sourceUnitId: classUnitId,
      preparedSpellIds: spent.build.spellcasting?.sources[0]?.preparedSpells,
    },
  ]);
  expect(save.sheet.build).not.toHaveProperty("spellcasting");
  const restored = success(
    parseCharacterSheet(JSON.parse(JSON.stringify(save)), unitLibrary),
  );
  expect(restored).toEqual(spent);
  expect(success(nextGain(restored, false))).toEqual(
    success(nextGain(spent, false)),
  );
});

test("both public parsers restore a character made with a supplied support profile", () => {
  const baseProfile = CHARACTER_CREATION_SUPPORT_PROFILE;
  const fighter = unitId("class_fighter");
  const supportProfile = {
    ...baseProfile,
    progressionCapabilities: {
      ...baseProfile.progressionCapabilities,
      singleClassLevelFrontiers:
        baseProfile.progressionCapabilities.singleClassLevelFrontiers.map(
          (frontier) =>
            frontier.classUnitId === fighter
              ? { ...frontier, throughClassLevel: characterClassLevel(11) }
              : frontier,
        ),
    },
  };
  const draft = draftFor("fighter", 10);
  const finalized = finalizeCharacterDraft({
    draft: {
      ...draft,
      selections: {
        ...draft.selections,
        progression: testProgression(unitLibrary, fighter, 11),
      },
    },
    unitLibrary,
    supportProfile,
  });
  if (finalized.tag !== "ready") {
    throw new Error("Expected the Fighter admitted by the supplied profile.");
  }
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:custom-profile"),
      build: finalized.build,
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
  expect(retainCharacterSheet({ sheet, unitLibrary })).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: { tag: "invalidCreation" },
    },
  });
  const save = JSON.parse(
    JSON.stringify(
      success(retainCharacterSheet({ sheet, unitLibrary, supportProfile })),
    ),
  );
  const fresh = JSON.parse(JSON.stringify(sheet));
  expect(parseCharacterSheet(save, unitLibrary)._tag).toBe("Failure");
  expect(parseFreshCharacterSheet(fresh, unitLibrary)._tag).toBe("Failure");
  expect(
    success(parseCharacterSheet(save, unitLibrary, undefined, supportProfile)),
  ).toEqual(sheet);
  expect(
    success(
      parseFreshCharacterSheet(fresh, unitLibrary, undefined, supportProfile),
    ),
  ).toEqual(sheet);
});

test("fresh runtime admission reconstructs mutable preparation and compares Build claims", () => {
  const { sheet, replacement } = fixture();
  const rested = success(rest(sheet, replacement));
  const loadout = success(
    setCharacterSheetEquipmentLoadout({
      build: rested.build,
      unitLibrary,
      patch: { weapon: null },
    }),
  );
  const claimed = {
    ...rested,
    build: {
      ...rested.build,
      equipment: { ...rested.build.equipment, loadout },
    },
  };
  expect(success(parseFreshCharacterSheet(claimed, unitLibrary))).toEqual(
    claimed,
  );

  const cycle: Record<string, unknown> = {};
  cycle.loop = cycle;
  for (const build of [
    {
      ...claimed.build,
      abilityScores: { ...claimed.build.abilityScores, con: 20 },
    },
    { ...claimed.build, extra: cycle },
  ]) {
    expectIssue(
      parseFreshCharacterSheet({ ...claimed, build }, unitLibrary),
      "Fresh Character Sheet Build claims must match the reconstructed Build.",
    );
  }
});

test("restoration keeps equipment changes and rejects an unowned loadout", () => {
  const build = buildFor("fighter", 1);
  const loadout = success(
    setCharacterSheetEquipmentLoadout({
      build,
      unitLibrary,
      patch: { weapon: null, shield: null },
    }),
  );
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:retained-equipment"),
      build: { ...build, equipment: { ...build.equipment, loadout } },
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary,
    }),
  );
  const save = success(retainCharacterSheet({ sheet, unitLibrary }));
  expect(save.sheet.build.equipment).not.toHaveProperty(
    "startingEquipmentCurrencyRemainderCp",
  );
  expect(
    success(parseCharacterSheet(JSON.parse(JSON.stringify(save)), unitLibrary)),
  ).toEqual(sheet);
  const forged = {
    ...save,
    sheet: {
      ...save.sheet,
      build: {
        ...save.sheet.build,
        equipment: {
          ...save.sheet.build.equipment,
          loadout: { ...loadout, armor: "armor:synthetic_unowned" },
        },
      },
    },
  };
  expect(parseCharacterSheet(forged, unitLibrary)).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: { tag: "invalidRetainedEquipment" },
    },
  });
});

test("public Sheet saves preserve separate charge balances for two owned copies", () => {
  const { unitCatalog, first, second } = ownedChargedItemFixture(unitLibrary);
  const build = buildFor("fighter", 1);
  const retained = success(retainCharacterBuild({ build, unitLibrary }));
  const { equipment } = success(
    decodeStoredCharacterBuild({
      ...retained,
      equipment: {
        ...retained.equipment,
        owned: [...retained.equipment.owned, first, second],
      },
    }),
  );
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:retained-charged-items"),
      build: { ...build, equipment: { ...build.equipment, ...equipment } },
      hitPointMaximumReduction: Hp(0),
      tempHp: Hp(0),
      conditions: [],
      unitLibrary: unitCatalog,
    }),
  );
  const save: unknown = JSON.parse(
    JSON.stringify(
      success(retainCharacterSheet({ sheet, unitLibrary: unitCatalog })),
    ),
  );
  const reopened = success(parseCharacterSheet(save, unitCatalog));
  expect(reopened.build.equipment.owned).toEqual([
    ...retained.equipment.owned,
    first,
    second,
  ]);
  expect(parseCharacterSheet(save, unitLibrary)).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: {
        tag: "invalidRetainedEquipment",
        causes: [first, second].map(({ instanceId, definitionId }) => ({
          tag: "ownedItemDefinitionMissing",
          instanceId,
          definitionId,
        })),
      },
    },
  });
});

function expectIssue(
  result: Result.Result<unknown, CharacterSheetSaveIssue>,
  expected: string,
) {
  expect(result).toMatchObject({
    _tag: "Failure",
    failure: { tag: "characterSheetIssue", message: expected },
  });
}

test("standalone saves and Fresh admission retain a Long Rest mastery selection", () => {
  const create = (build: CharacterSheet["build"]) =>
    success(
      createFreshCharacterSheet({
        characterId: characterSheetId("character:mastery-retention"),
        build,
        unitLibrary,
        conditions: [],
        tempHp: Hp(0),
        hitPointMaximumReduction: Hp(0),
      }),
    );
  const fresh = create(buildFor("fighter", 1));
  const rested = reselectFighterMastery(fresh, unitLibrary);
  const saved = success(retainCharacterSheet({ sheet: rested, unitLibrary }));
  expect(
    success(
      parseCharacterSheet(JSON.parse(JSON.stringify(saved)), unitLibrary),
    ),
  ).toEqual(rested);
  const freshClaim = create(rested.build);
  expect(success(parseFreshCharacterSheet(freshClaim, unitLibrary))).toEqual(
    freshClaim,
  );
});

test("save and Fresh envelopes reject malformed boundary claims before restoration", () => {
  const sheet = sheetAt(5);
  const save = success(retainCharacterSheet({ sheet, unitLibrary }));
  for (const [value, message] of [
    [null, "Expected a Character Sheet save."],
    [
      { ...save, extra: true },
      "Character Sheet save must contain exactly its format version and retained sheet.",
    ],
    [{ ...save, sheet: null }, "Expected available Character Sheet."],
    [
      { ...save, sheet: { ...save.sheet, tag: "inBattle" } },
      "Expected available Character Sheet.",
    ],
    [
      { ...save, sheet: { ...save.sheet, characterId: 1 } },
      "Character Sheet requires character id.",
    ],
  ] as const) {
    expect(parseCharacterSheet(value, unitLibrary)).toMatchObject({
      _tag: "Failure",
      failure: { tag: "malformedCharacterSheetSave", message },
    });
  }
  expectIssue(
    parseFreshCharacterSheet(null, unitLibrary),
    "Expected Character Sheet.",
  );
  expectIssue(
    parseFreshCharacterSheet({ ...sheet, tag: "inBattle" }, unitLibrary),
    "Expected available Character Sheet.",
  );
  expectIssue(
    parseFreshCharacterSheet({ ...sheet, build: null }, unitLibrary),
    "Fresh Character Sheet requires Character Build claims.",
  );
});

test("Fresh admission requires full Hit Points and unspent play state", () => {
  const sheet = sheetAt(5);
  expectIssue(
    parseFreshCharacterSheet(
      { ...sheet, hitPoints: { tag: "positive", currentHp: 1, tempHp: 0 } },
      unitLibrary,
    ),
    "Fresh Character Sheet requires full current Hit Points.",
  );
  expectIssue(
    parseFreshCharacterSheet(
      { ...sheet, spentHitDice: [{ classUnitId: "class_wizard", spent: 1 }] },
      unitLibrary,
    ),
    "Fresh Character Sheet requires unspent initial play state.",
  );
});

test("Fresh admission reconstructs a retained Ranger Attack Roll Defense", () => {
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:fresh-ranger-defense"),
      build: buildFor("ranger", 7),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
  const featureUnitId = unitId("ranger_defensive_tactics");
  const next = success(
    completeLongRest({
      sheet,
      unitLibrary,
      attackRollDefenseReplacement: {
        featureUnitId,
        selectedOption: {
          kind: "attackRollDefense",
          selection: "repeatAttackerAfterHitDisadvantage",
        },
      },
    }),
  );
  expect(success(parseFreshCharacterSheet(next, unitLibrary))).toEqual(next);
  const features = next.build.features.filter(
    (feature) =>
      feature.kind !== "selectedClassChoice" ||
      feature.unitId !== featureUnitId,
  );
  expect(
    parseFreshCharacterSheet(
      { ...next, build: { ...next.build, features } },
      unitLibrary,
    )._tag,
  ).toBe("Failure");
});

test("restore reports why retained creation, level gains, and mutable features were rejected", () => {
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:restore-errors"),
      build: buildFor("fighter", 1),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
  const save = success(retainCharacterSheet({ sheet, unitLibrary }));
  const { build } = save.sheet;
  const { development } = build;
  const gain = {
    tag: "classLevelGain",
    classUnitId: "class_fighter",
    hitPointRule: { tag: "fixedHigherLevelGain" },
  } as const;
  const withGains = (...levelGains: readonly unknown[]) => ({
    ...build,
    development: { ...development, levelGains },
  });
  const cases = [
    {
      build: {
        ...build,
        development: {
          ...development,
          creation: {
            ...development.creation,
            background: "synthetic_missing_background",
          },
        },
      },
      issue: "invalidCreation",
    },
    {
      build: withGains({ gain: { ...gain, classUnitId: "weapon_longsword" } }),
      issue: "invalidLevelGain",
      message: /Character level 2 gain is invalid/,
    },
    {
      build: withGains({ gain, preparedSpellIdsBeforeGain: [] }),
      issue: "invalidLevelGainPreparation",
      message: /Character level 2 preparation for class_fighter is invalid/,
    },
    {
      build: withGains({ gain, masteredWeaponIdsBeforeGain: [] }),
      issue: "unexpectedLevelGainMasteryCheckpoint",
      message: "Character level 2 has an unexpected Weapon Mastery checkpoint.",
    },
    {
      build: withGains({
        gain: {
          ...gain,
          tag: "classLevelGainWithWeaponMasterySelection",
          weaponMastery: {
            featureUnitId: "fighter_weapon_mastery",
            selectedWeaponUnitIds: ["weapon_longsword"],
          },
        },
      }),
      issue: "invalidLevelGainMastery",
      message:
        /Character level 2 Weapon Mastery for fighter_weapon_mastery is invalid/,
    },
    {
      build: { ...build, mutableFeatureSelections: [] },
      issue: "invalidRetainedFeatureSelection",
      message: /Retained selection for fighter_weapon_mastery is invalid/,
    },
  ];
  for (const candidate of cases) {
    expect(
      parseCharacterSheet(
        { ...save, sheet: { ...save.sheet, build: candidate.build } },
        unitLibrary,
      ),
    ).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "invalidCharacterSheetDevelopment",
        cause: { tag: candidate.issue },
        message:
          typeof candidate.message === "string"
            ? candidate.message
            : expect.stringMatching(candidate.message ?? /background/i),
      },
    });
  }

  const wizardSave = success(
    retainCharacterSheet({ sheet: sheetAt(5), unitLibrary }),
  );
  expect(
    parseCharacterSheet(
      {
        ...wizardSave,
        sheet: {
          ...wizardSave.sheet,
          build: { ...wizardSave.sheet.build, preparedSpells: [] },
        },
      },
      unitLibrary,
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "invalidCharacterSheetDevelopment",
      cause: { tag: "invalidRetainedPreparation" },
      message: expect.stringMatching(
        /Retained preparation for class_wizard is invalid/,
      ),
    },
  });
});

test.each([
  [
    { tag: "positive", currentHp: 1, tempHp: 0, capacity: 10 },
    "Unexpected fields on positive Character Sheet Hit Points.",
  ],
  [
    { tag: "knockedOut", tempHp: 0, currentHp: 1 },
    "Unexpected fields on knocked-out Character Sheet Hit Points.",
  ],
  [
    { tag: "zero", tempHp: 0, lifecycle: { tag: "stable" }, currentHp: 0 },
    "Unexpected fields on zero Character Sheet Hit Points.",
  ],
] as const)(
  "retained Hit Point variants reject contradictory fields",
  (value, message) => {
    expectIssue(parseStoredHitPoints(value), message);
  },
);

test("spell-state parsers reject malformed collection and known-form claims", () => {
  expectIssue(
    parseStoredSpellSlotExpenditures({}),
    "Spell Slot expenditure state must be a list.",
  );
  expectIssue(
    parseStoredCreatedSpellSlots({}),
    "Created Spell Slot state must be a list.",
  );
  expectIssue(
    parseStoredDruidWildShapeKnownForms({ statBlockIds: [1] }),
    "Expected Wild Shape known-form state.",
  );
});

test("save spell-state presence follows the reconstructed character", () => {
  const fighter = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:spell-state-presence"),
      build: buildFor("fighter", 1),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
  const wizard = sheetAt(5);
  const fighterSave = success(
    retainCharacterSheet({ sheet: fighter, unitLibrary }),
  );
  const wizardSave = success(
    retainCharacterSheet({ sheet: wizard, unitLibrary }),
  );
  expectIssue(
    parseCharacterSheet(
      {
        ...fighterSave,
        sheet: {
          ...fighterSave.sheet,
          spellSlotExpenditures: [],
          createdSpellSlots: [],
        },
      },
      unitLibrary,
    ),
    "Non-spellcasting Character Sheet cannot carry Spell Slot state.",
  );
  expectIssue(
    parseCharacterSheet(
      {
        ...wizardSave,
        sheet: {
          ...wizardSave.sheet,
          spellSlotExpenditures: undefined,
          createdSpellSlots: undefined,
        },
      },
      unitLibrary,
    ),
    "Spellcasting Character Sheet requires ordinary and created Spell Slot state.",
  );
  expectIssue(
    parseCharacterSheet(
      {
        ...wizardSave,
        sheet: {
          ...wizardSave.sheet,
          bookOfShadowsPresence: { tag: "onPerson" },
        },
      },
      unitLibrary,
    ),
    "Character Sheet Book of Shadows presence must match the selected build.",
  );
});

test("Fresh admission rejects claims for unknown equipment or missing mutable choices", () => {
  const wizard = sheetAt(5);
  expect(
    parseFreshCharacterSheet(
      {
        ...wizard,
        build: {
          ...wizard.build,
          equipment: {
            ...wizard.build.equipment,
            loadout: { armor: "armor:synthetic_unknown_armor" },
          },
        },
      },
      unitLibrary,
    ),
  ).toMatchObject({
    _tag: "Failure",
    failure: { message: expect.stringMatching(/synthetic_unknown_armor/) },
  });
  for (const spellcasting of [
    undefined,
    { sources: [] },
    { sources: [null] },
  ]) {
    expect(
      parseFreshCharacterSheet(
        {
          ...wizard,
          build: { ...wizard.build, spellcasting },
        },
        unitLibrary,
      )._tag,
    ).toBe("Failure");
  }
  const fighter = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:fresh-missing-mastery"),
      build: buildFor("fighter", 1),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
  expectIssue(
    parseFreshCharacterSheet(
      { ...fighter, build: { ...fighter.build, features: null } },
      unitLibrary,
    ),
    "Retained selection for fighter_weapon_mastery is invalid. Weapon Mastery requires the feature choice count without duplicates.",
  );
});
