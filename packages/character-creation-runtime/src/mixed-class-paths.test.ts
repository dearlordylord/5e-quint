import { unitId } from "@dnd/shared/game-facts";
import {
  buildUnitCatalog,
  srdUnitCollection,
} from "@dnd/surface/surface/unit-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  advanceCharacterBuildClassLevel,
  characterBuildHitPoints,
  characterBuildProficiencies,
  classUnitId,
  restoreCharacterBuild,
  retainCharacterBuild,
} from "./index.ts";
import {
  CLASS_SUBCLASS_CHOICE_KEY,
  HUNTERS_PREY_CHOICE_KEY,
  WIZARD_SPELLBOOK_CHOICE_KEY,
} from "./phase1-manifest.ts";
import { mixedClassBuild } from "./two-caster-build.test-support.ts";

const catalogResult = buildUnitCatalog({ collections: [srdUnitCollection] });
if (catalogResult.tag !== "ok") {
  throw new Error("SRD Unit catalog test fixture must build successfully.");
}
const unitLibrary = catalogResult.catalog;

const gainFighterLevel = (...levels: Parameters<typeof mixedClassBuild>[0]) =>
  advanceCharacterBuildClassLevel({
    build: mixedClassBuild(levels),
    unitLibrary,
    levelGain: {
      tag: "classLevelGain",
      classUnitId: classUnitId(unitId("class_fighter")),
      hitPointRule: { tag: "fixedHigherLevelGain" },
    },
  });

const hitDice = (...levels: Parameters<typeof mixedClassBuild>[0]) =>
  Result.getOrThrow(
    characterBuildHitPoints(mixedClassBuild(levels), unitLibrary),
  ).hitDice;

// SRD 5.2.1 character-creation.md "Multiclassing".
describe("a created character with several levels in each class", () => {
  test("a Cleric 3 / Ranger 3 / Wizard 3 makes the choices of each subclass", () => {
    const { development } = mixedClassBuild([
      ["cleric", 3],
      ["ranger", 3],
      ["wizard", 3],
    ]);
    const chosen = development.creation.choices.flatMap(({ source }) =>
      source.tag === "unitChoice"
        ? [`${source.unitId} ${source.choiceKey}`]
        : [],
    );

    expect(chosen).toEqual(
      expect.arrayContaining([
        `class_cleric ${CLASS_SUBCLASS_CHOICE_KEY}`,
        `class_ranger ${CLASS_SUBCLASS_CHOICE_KEY}`,
        `ranger_hunters_prey ${HUNTERS_PREY_CHOICE_KEY}`,
        `class_wizard ${CLASS_SUBCLASS_CHOICE_KEY}`,
        `wizard_evocation_savant ${WIZARD_SPELLBOOK_CHOICE_KEY}`,
      ]),
    );
  });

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

  test("a Barbarian 5 / Monk 5 / Rogue 3 has each class's features and is restored", () => {
    const build = mixedClassBuild([
      ["barbarian", 5],
      ["monk", 5],
      ["rogue", 3],
    ]);
    const chosenFrom = (featureUnitId: string) =>
      build.features.filter(
        (feature) =>
          "selectedFromUnitId" in feature &&
          feature.selectedFromUnitId === featureUnitId,
      );
    const proficiencies = Result.getOrThrow(
      characterBuildProficiencies(build, unitLibrary),
    );

    expect(
      Result.getOrThrow(characterBuildHitPoints(build, unitLibrary)).hitDice,
    ).toEqual([
      { classUnitId: "class_barbarian", dieSize: 12, total: 5 },
      { classUnitId: "class_monk", dieSize: 8, total: 5 },
      { classUnitId: "class_rogue", dieSize: 8, total: 3 },
    ]);
    for (const [className, subclass] of [
      ["barbarian", "subclass_barbarian_path_of_the_berserker"],
      ["monk", "subclass_monk_warrior_of_the_open_hand"],
      ["rogue", "subclass_rogue_thief"],
    ])
      expect(chosenFrom(`class_${className}`)).toMatchObject([
        { unitId: subclass },
      ]);
    // Barbarian 4 raises its two weapons to three; Rogue has two.
    expect(chosenFrom("barbarian_weapon_mastery")).toHaveLength(3);
    expect(chosenFrom("rogue_weapon_mastery")).toHaveLength(2);
    // Only the starting class gives saving throws.
    expect(proficiencies.savingThrows).toEqual(["str", "con"]);
    expect(proficiencies.tools).toContain("thieves_tools");
    expect(proficiencies.expertise).toHaveLength(2);
    expect(
      restoreCharacterBuild({
        retained: Result.getOrThrow(
          retainCharacterBuild({ build, unitLibrary }),
        ),
        unitLibrary,
      }),
    ).toEqual(Result.succeed(build));
  });

  test("a level 20 character can't gain a level", () => {
    expect(
      Result.isSuccess(
        gainFighterLevel(["bard", 8], ["cleric", 7], ["fighter", 4]),
      ),
    ).toBe(true);
    expect(
      gainFighterLevel(["bard", 8], ["cleric", 8], ["fighter", 4]),
    ).toMatchObject({ failure: { code: "invalidCharacterProgressionLevel" } });
  });
});
