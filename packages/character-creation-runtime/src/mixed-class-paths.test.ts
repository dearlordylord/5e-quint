import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  characterBuildHitPoints,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import { mixedClassBuild } from "./two-caster-build.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

const hitDice = (...levels: Parameters<typeof mixedClassBuild>[0]) =>
  Result.getOrThrow(
    characterBuildHitPoints(mixedClassBuild(levels), unitLibrary),
  ).hitDice;

// SRD 5.2.1 character-creation.md "Multiclassing".
describe("a created character with several levels in each class", () => {
  test("a Ranger 4 / Sorcerer 3 prepares each class's spells and shares the slots", () => {
    const { spellcasting } = mixedClassBuild([
      ["ranger", 4],
      ["sorcerer", 3],
    ]);
    const [ranger, sorcerer] = spellcasting?.sources ?? [];

    expect(ranger?.preparedSpells).toHaveLength(5);
    expect(sorcerer?.preparedSpells).toHaveLength(6);
    expect(sorcerer?.cantrips).toHaveLength(4);
    // Level 5 of the Multiclass Spellcaster table.
    expect(spellcasting?.slotPools).toEqual({
      spellcasting: {
        kind: "spellcasting",
        slots: [
          { spellLevel: 1, count: 4 },
          { spellLevel: 2, count: 3 },
          { spellLevel: 3, count: 2 },
        ],
      },
    });
  });

  test("Hit Dice add up class by class", () => {
    expect(hitDice(["fighter", 5], ["paladin", 5])).toEqual([
      { classUnitId: "class_fighter", dieSize: 10, total: 5 },
      { classUnitId: "class_paladin", dieSize: 10, total: 5 },
    ]);
    expect(hitDice(["cleric", 5], ["paladin", 5])).toEqual([
      { classUnitId: "class_cleric", dieSize: 8, total: 5 },
      { classUnitId: "class_paladin", dieSize: 10, total: 5 },
    ]);
  });

  test("the order of the levels only changes the starting class's benefits", () => {
    const inBlocks = mixedClassBuild([
      ["fighter", 3],
      ["wizard", 2],
    ]);
    const mixed = mixedClassBuild([
      ["fighter", 1],
      ["wizard", 1],
      ["fighter", 1],
      ["wizard", 1],
      ["fighter", 1],
    ]);

    expect(mixed.features).toEqual(inBlocks.features);
    expect(mixed.spellcasting).toEqual(inBlocks.spellcasting);
    expect(characterBuildHitPoints(mixed, unitLibrary)).toEqual(
      characterBuildHitPoints(inBlocks, unitLibrary),
    );
  });

  test("a three-class character of level 20 is saved and restored", () => {
    const build = mixedClassBuild([
      ["bard", 8],
      ["cleric", 8],
      ["fighter", 4],
    ]);

    expect(
      restoreCharacterBuild({
        retained: Result.getOrThrow(
          retainCharacterBuild({ build, unitLibrary }),
        ),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(build));
  });
});
