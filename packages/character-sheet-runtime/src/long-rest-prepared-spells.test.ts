import { unitId } from "@dnd/shared/game-facts";
import { spellSlotLevel } from "@dnd/shared/types";
import { expect, test } from "vitest";
import { unitLibrary } from "../../character-creation-runtime/src/repeated-feat-grants.test-support.ts";
import { characterSheetClassFeaturePreparedSpellAccessesForBuild } from "./class-feature-spells.ts";
import {
  parseCharacterSheet,
  parseFreshCharacterSheet,
} from "./sheet-lifecycle.ts";
import type { CharacterSheetLongRestInput } from "./sheet-types.ts";
import { spendCharacterSheetSpellSlot } from "./spell-slots.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import { success } from "./prepared-spell-rest-replacement.test-support.ts";

import {
  fixture,
  incomingPolarGrantFixture,
  rested,
  sheetFor,
} from "./long-rest-prepared-spells.test-support.ts";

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
  const { sheet, spellcastingSourceUnitId, replacement } =
    incomingPolarGrantFixture();
  const groups = [
    { spellcastingSourceUnitId, replacements: [replacement] },
  ] as const;
  expect(rested(sheet, groups, "polar")._tag).toBe("Failure");
  expect(
    success(rested(sheet, groups, "temperate")).build.spellcasting?.sources[0]
      ?.preparedSpells,
  ).toContain(replacement.addedSpellUnitId);
});
