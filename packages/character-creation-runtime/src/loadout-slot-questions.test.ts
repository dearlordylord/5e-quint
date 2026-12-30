// .references/srd-5.2.1/classes.md, the Fighter's Starting Equipment: "(A)
// Chain Mail, Greatsword, Flail, 8 Javelins, Dungeoneer's Pack, and 4 GP; (B)
// Studded Leather Armor, Scimitar, Shortsword, Longbow, 20 Arrows, Quiver,
// Dungeoneer's Pack, and 11 GP". The Rogue's: "(A) Leather Armor, 2 Daggers,
// Shortsword, Shortbow, 20 Arrows, Quiver, Thieves' Tools, Burglar's Pack, and
// 8 GP". equipment.md: "Two-Handed. A Two-Handed weapon requires two hands when
// you attack with it."
import { unitId } from "@dnd/shared/game-facts";
import { describe, expect, test } from "vitest";
import { unitLibrary } from "./class-feature-projections.test-support.ts";
import { discoverCreationHoles } from "./discovery.ts";
import { finalizeCharacterDraft } from "./finalization.ts";
import { loadoutPickForOption } from "./loadout-options.ts";
import {
  completeSupportedProgressionDraft,
  manifestFixtureOptionIds,
  testProgression,
  testUnitChoiceSourceKey,
  type LoadoutOptionIds,
} from "./supported-progression-fill.test-support.ts";
import { creationChoiceOptionId } from "./types.ts";

function finalizedLoadout(input: {
  readonly classId: string;
  readonly packageOption: string;
  readonly loadoutOptionIds?: LoadoutOptionIds;
}) {
  const classUnitId = unitId(input.classId);
  const draft = completeSupportedProgressionDraft({
    draftId: `draft:${input.classId}-${input.packageOption}-loadout`,
    unitLibrary,
    progression: testProgression(unitLibrary, classUnitId, 1),
    preferredOptionIdsBySource: {
      [testUnitChoiceSourceKey(classUnitId, "class_equipment_choice")]: [
        creationChoiceOptionId(input.packageOption),
      ],
    },
    fixtureOptionIds: manifestFixtureOptionIds,
    ...(input.loadoutOptionIds === undefined
      ? {}
      : { loadoutOptionIds: input.loadoutOptionIds }),
  });
  expect(discoverCreationHoles({ draft, unitLibrary })).toEqual([]);
  const finalized = finalizeCharacterDraft({ draft, unitLibrary });
  if (finalized.tag !== "ready") throw new Error(finalized.tag);
  return finalized.build.equipment.loadout;
}

describe("one loadout question for each slot", () => {
  test.each([
    ["class_fighter", "option_a", "armor:armor_chain_mail"],
    ["class_fighter", "option_b", "armor:armor_studded_leather_armor"],
    ["class_rogue", "option_a", "armor:armor_leather"],
  ])("%s %s wears its package armor", (classId, packageOption, armor) => {
    expect(finalizedLoadout({ classId, packageOption }).armor).toBe(armor);
  });

  test("a Greatsword is held two-handed, and none leaves a slot empty", () => {
    expect(
      finalizedLoadout({
        classId: "class_fighter",
        packageOption: "option_a",
        loadoutOptionIds: {
          armor: creationChoiceOptionId("none"),
          weapon: creationChoiceOptionId("weapon_greatsword:two_handed"),
        },
      }),
    ).toEqual({
      weapon: { itemId: "main:weapon_greatsword", grip: "two_handed" },
    });
  });

  test("reads back each option of a slot", () => {
    expect(
      loadoutPickForOption("weapon", creationChoiceOptionId("none")),
    ).toEqual({ tag: "empty" });
    expect(
      loadoutPickForOption(
        "weapon",
        creationChoiceOptionId("weapon_longsword:two_handed"),
      ),
    ).toEqual({ tag: "held", unitId: "weapon_longsword", grip: "two_handed" });
    expect(
      loadoutPickForOption("armor", creationChoiceOptionId("armor_leather")),
    ).toEqual({ tag: "worn", unitId: "armor_leather" });
    expect(
      loadoutPickForOption("armor", creationChoiceOptionId(" ")),
    ).toBeUndefined();
    for (const optionId of [
      "weapon_longsword",
      "weapon_longsword:both",
      ":one_handed",
    ])
      expect(
        loadoutPickForOption("weapon", creationChoiceOptionId(optionId)),
      ).toBeUndefined();
  });
});
