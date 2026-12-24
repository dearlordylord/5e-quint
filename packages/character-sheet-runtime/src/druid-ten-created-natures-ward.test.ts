import type { CharacterBuild } from "@dnd/character-creation-runtime";
import { Hp } from "@dnd/shared/types";
import { describe, expect, test } from "vitest";

import {
  advanceClassLevelPathBuild,
  createClassLevelPathBuild,
} from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  druidLevelEightKnownFormStatBlockIds,
  druidLevelPathScenario as druid,
} from "../../character-creation-runtime/src/druid-level-path-scenario.test-support.ts";
import { characterSheetPassiveDefenseProjection } from "./passive-defenses.ts";
import type { CharacterSheetDruidCircleLand } from "./sheet-types.ts";
import { retainCharacterSheet } from "./stored-character-sheet.ts";
import {
  characterSheetId,
  completeLongRest,
  createFreshCharacterSheet,
  parseCharacterSheet,
  requireSuccess,
  statBlockCatalog,
  unitLibrary,
} from "./test-support.test-support.ts";

type Land = CharacterSheetDruidCircleLand["land"];

function druidSheet(build: CharacterBuild, land: Land) {
  return requireSuccess(
    createFreshCharacterSheet({
      characterId: characterSheetId("character:created-land-druid"),
      build,
      unitLibrary,
      tempHp: Hp(0),
      hitPointMaximumReduction: Hp(0),
      conditions: [],
      druidCircleLand: { land },
      druidWildShapeKnownFormStatBlockIds: druidLevelEightKnownFormStatBlockIds,
    }),
  );
}

const passiveDefenses = (
  sheet: Parameters<typeof characterSheetPassiveDefenseProjection>[0]["sheet"],
) =>
  requireSuccess(
    characterSheetPassiveDefenseProjection({ sheet, unitLibrary }),
  );

const createdNine = createClassLevelPathBuild(druid, unitLibrary, 9);
const createdTen = createClassLevelPathBuild(druid, unitLibrary, 10);
const advancedTen = requireSuccess(
  advanceClassLevelPathBuild(druid, unitLibrary, createdNine, 10),
);

describe("Nature's Ward on a Druid of the Land 10", () => {
  // SRD 5.2.1 Nature's Ward table (classes.md:4544-4571).
  test.each([
    { land: "arid", damageType: "fire" },
    { land: "polar", damageType: "cold" },
    { land: "temperate", damageType: "lightning" },
    { land: "tropical", damageType: "poison" },
  ] as const)(
    "a $land Druid 10 is immune to Poisoned and resists $damageType damage, created directly or advanced from 9",
    ({ land, damageType }) => {
      for (const build of [createdTen, advancedTen])
        expect(passiveDefenses(druidSheet(build, land))).toMatchObject({
          damageResistances: [damageType],
          conditionImmunities: ["poisoned"],
        });
    },
  );

  test("after a Long Rest on another land, the resistance follows the new land, also after a save and load", () => {
    const rested = requireSuccess(
      completeLongRest({
        sheet: druidSheet(createdTen, "temperate"),
        unitLibrary,
        druidCircleLandChoice: "arid",
        statBlockCatalog,
      }),
    );
    const saved = requireSuccess(
      retainCharacterSheet({ sheet: rested, unitLibrary }),
    );
    const loaded = requireSuccess(
      parseCharacterSheet(JSON.parse(JSON.stringify(saved)), unitLibrary),
    );

    for (const sheet of [rested, loaded])
      expect(passiveDefenses(sheet)).toMatchObject({
        damageResistances: ["fire"],
        conditionImmunities: ["poisoned"],
      });
  });

  test("a created Druid 9 has neither the immunity nor the resistance", () => {
    expect(passiveDefenses(druidSheet(createdNine, "temperate"))).toEqual({
      damageResistances: [],
      damageImmunities: [],
      conditionImmunities: [],
    });
  });
});
