import { longRestPreparationSource } from "@dnd/character-creation-runtime/consumer-protocol";
import { unitId } from "@dnd/shared/game-facts";
import { Hp, spellSlotLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import {
  buildFor,
  unitLibrary,
} from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { characterSheetClassFeaturePreparedSpellAccessesForBuild } from "./class-feature-spells.ts";
import { completeLongRest, finishLongRest, startLongRest } from "./rests.ts";
import {
  createFreshCharacterSheet,
  parseCharacterSheet,
  parseFreshCharacterSheet,
} from "./sheet-lifecycle.ts";
import {
  characterSheetId,
  type CharacterSheet,
  type CharacterSheetLongRestInput,
} from "./sheet-types.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import { druidWildShapeFixtureKnownFormStatBlockIds } from "./test-support.test-support.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";

function sheetFor(name: string) {
  return success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:prepared-spells"),
      build: buildFor(name, 1),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
    }),
  );
}

function rested(
  sheet: CharacterSheet,
  preparedSpellReplacements?: CharacterSheetLongRestInput["preparedSpellReplacements"],
) {
  const rest = success(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = success(
    finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  return completeLongRest({
    completion,
    unitLibrary,
    ...(preparedSpellReplacements === undefined
      ? {}
      : { preparedSpellReplacements }),
  });
}

function fixture(name: string) {
  const sheet = sheetFor(name);
  const spellcastingSourceUnitId = sheet.build.progression.startingClass;
  const rules = success(
    longRestPreparationSource({
      build: sheet.build,
      unitLibrary,
      sourceUnitId: spellcastingSourceUnitId,
    }),
  );
  const selected = rules.source.preparedSpells;
  const auto = characterSheetClassFeaturePreparedSpellAccessesForBuild({
    build: sheet.build,
    unitLibrary,
  }).flatMap((row) => row.spellIds);
  const [first, second] = selected;
  const [added, other] = [...rules.eligible].filter(
    (spellId) => !selected.includes(spellId) && !auto.includes(spellId),
  );
  if (
    first === undefined ||
    second === undefined ||
    added === undefined ||
    other === undefined
  )
    throw new Error(
      "Expected two selected and two additional eligible spells.",
    );
  return {
    sheet,
    selected,
    spellcastingSourceUnitId,
    first: { removedSpellUnitId: first, addedSpellUnitId: added },
    second: { removedSpellUnitId: second, addedSpellUnitId: other },
  };
}

test.each(["ranger", "paladin", "cleric", "druid"])(
  "%s keeps ordered choices in the completed rest and canonical save",
  (name) => {
    const { sheet, selected, spellcastingSourceUnitId, first, second } =
      fixture(name);
    const spent = success(
      spendCharacterSheetSpellSlot({
        sheet,
        spellLevel: spellSlotLevel(1),
        spellSlotSource: undefined,
      }),
    );
    expect(spent.spellSlotExpenditures).toHaveLength(1);
    const choices =
      name === "cleric" || name === "druid"
        ? ([second, first] as const)
        : ([second] as const);
    const before = success(retainCharacterSheet({ sheet: spent, unitLibrary }));
    expect(before.sheet.build.preparedSpells).toEqual([]);
    expect(
      success(rested(spent)).build.spellcasting?.sources[0]?.preparedSpells,
    ).toEqual(selected);
    const changed = success(
      rested(spent, [{ spellcastingSourceUnitId, replacements: choices }]),
    );
    const expected = selected.map(
      (id) =>
        choices.find((pair) => pair.removedSpellUnitId === id)
          ?.addedSpellUnitId ?? id,
    );
    expect(changed.build.spellcasting?.sources[0]?.preparedSpells).toEqual(
      expected,
    );
    expect(changed.spellSlotExpenditures).toEqual([]);
    expect(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: changed.build,
        unitLibrary,
      }),
    ).toEqual(
      characterSheetClassFeaturePreparedSpellAccessesForBuild({
        build: sheet.build,
        unitLibrary,
      }),
    );
    const saved = success(
      retainCharacterSheet({ sheet: changed, unitLibrary }),
    );
    expect(saved.sheet.build.preparedSpells).toEqual([
      { sourceUnitId: spellcastingSourceUnitId, preparedSpellIds: expected },
    ]);
    expect(
      success(
        parseCharacterSheet(JSON.parse(JSON.stringify(saved)), unitLibrary),
      ),
    ).toEqual(changed);
    expect(
      success(
        parseFreshCharacterSheet(
          JSON.parse(JSON.stringify(changed)),
          unitLibrary,
        ),
      ),
    ).toEqual(changed);
    if (name === "paladin" || name === "ranger")
      expect(
        rested(spent, [
          { spellcastingSourceUnitId, replacements: [first, second] },
        ])._tag,
      ).toBe("Failure");
    expect(
      success(retainCharacterSheet({ sheet: spent, unitLibrary })),
    ).toEqual(before);
  },
);

test("replacement is source-local and rejects invalid or repeated claims before recovering slots", () => {
  const { sheet, spellcastingSourceUnitId, first, second } = fixture("ranger");
  const spent = success(
    spendCharacterSheetSpellSlot({
      sheet,
      spellLevel: spellSlotLevel(1),
      spellSlotSource: undefined,
    }),
  );
  const before = success(retainCharacterSheet({ sheet: spent, unitLibrary }));
  expect(
    characterSheetClassFeaturePreparedSpellAccessesForBuild({
      build: sheet.build,
      unitLibrary,
    }),
  ).toContainEqual({
    sourceUnitId: unitId("ranger_favored_enemy"),
    spellIds: [unitId("hunters_mark")],
  });
  const group = { spellcastingSourceUnitId, replacements: [first] } as const;
  const invalid: NonNullable<
    CharacterSheetLongRestInput["preparedSpellReplacements"]
  >[] = [
    [group, group],
    [group, { ...group, spellcastingSourceUnitId: unitId("class_cleric") }],
    [
      {
        ...group,
        replacements: [
          { ...first, removedSpellUnitId: unitId("hunters_mark") },
        ],
      },
    ],
    [
      {
        ...group,
        replacements: [{ ...first, addedSpellUnitId: unitId("hunters_mark") }],
      },
    ],
    [
      {
        ...group,
        replacements: [
          { ...first, addedSpellUnitId: second.removedSpellUnitId },
        ],
      },
    ],
    [
      {
        ...group,
        replacements: [{ ...first, addedSpellUnitId: unitId("fireball") }],
      },
    ],
  ];
  for (const choices of invalid)
    expect(rested(spent, choices)._tag).toBe("Failure");
  expect(success(retainCharacterSheet({ sheet: spent, unitLibrary }))).toEqual(
    before,
  );
  for (const name of ["wizard", "sorcerer", "fighter"]) {
    const other = sheetFor(name);
    expect(
      rested(other, [
        {
          ...group,
          spellcastingSourceUnitId: other.build.progression.startingClass,
        },
      ])._tag,
    ).toBe("Failure");
  }
});

test("an unlimited source still requires distinct additions and distinct removed positions", () => {
  const { sheet, spellcastingSourceUnitId, first, second } = fixture("cleric");
  for (const repeated of [
    { ...second, addedSpellUnitId: first.addedSpellUnitId },
    { ...second, removedSpellUnitId: first.removedSpellUnitId },
  ]) {
    expect(
      rested(sheet, [
        { spellcastingSourceUnitId, replacements: [first, repeated] },
      ])._tag,
    ).toBe("Failure");
  }
});

test("Circle of the Land's incoming polar spells stay outside the selected Druid positions", () => {
  const sheet = success(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:polar-circle"),
      build: buildFor("druid", 3),
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      druidWildShapeKnownFormStatBlockIds:
        druidWildShapeFixtureKnownFormStatBlockIds,
      druidCircleLand: { land: "temperate" },
    }),
  );
  const rest = success(
    startLongRest({ sheet, timing: { tag: "noPriorLongRest" } }),
  );
  const completion = success(
    finishLongRest({ rest, restedTicks: rest.requiredRestTicks }),
  );
  const source = success(
    longRestPreparationSource({
      build: sheet.build,
      unitLibrary,
      sourceUnitId: sheet.build.progression.startingClass,
    }),
  );
  const addedSpellUnitId = [unitId("hold_person"), unitId("fog_cloud")].find(
    (id) =>
      source.eligible.has(id) && !source.source.preparedSpells.includes(id),
  );
  const removedSpellUnitId = source.source.preparedSpells[0];
  if (addedSpellUnitId === undefined || removedSpellUnitId === undefined)
    throw new Error("Expected an unselected polar spell on the Druid list.");
  const preparedSpellReplacements = [
    {
      spellcastingSourceUnitId: source.source.sourceUnitId,
      replacements: [{ removedSpellUnitId, addedSpellUnitId }],
    },
  ] as const;
  expect(
    completeLongRest({
      completion,
      unitLibrary,
      preparedSpellReplacements,
      druidCircleLandChoice: "polar",
    })._tag,
  ).toBe("Failure");
  const differentLand = success(
    completeLongRest({
      completion,
      unitLibrary,
      preparedSpellReplacements,
      druidCircleLandChoice: "temperate",
    }),
  );
  expect(
    differentLand.build.spellcasting?.sources[0]?.preparedSpells,
  ).toContain(addedSpellUnitId);
});
