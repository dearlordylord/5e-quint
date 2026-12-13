import type { BattleSheetHistory } from "./battle-creature-init.ts";
import { combatantId, initiativeScore } from "@dnd/battle-runtime";
import { unitId as authoredUnitId } from "@dnd/shared/game-facts";
import {
  buildStatBlockCatalog,
  srdStatBlockCollection,
} from "@dnd/surface/surface/stat-block-catalog";
import { Result } from "effect";
import { describe, expect, test } from "vitest";
import type { CharacterSheet } from "@dnd/character-sheet-runtime";
import { characterSheetBattleInit } from "./index.ts";
import {
  characterSheet,
  levelFiveMartialBuild,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const statBlockCatalogResult = buildStatBlockCatalog({
  collections: [srdStatBlockCollection],
});
if (statBlockCatalogResult.tag !== "ok") {
  throw new Error("SRD Stat Block catalog must build.");
}
const statBlockCatalog = statBlockCatalogResult.catalog;
const fighterCombatantId = combatantId("combatant:sheet-conditions-fighter");

function fighterSheet(): CharacterSheet<BattleSheetHistory> {
  const fixture = characterSheet({
    characterIdText: "character:sheet-conditions-fighter",
    combatantId: fighterCombatantId,
    build: levelFiveMartialBuild({
      classUnitId: authoredUnitId("class_fighter"),
      weaponUnitId: authoredUnitId("weapon_longsword"),
    }),
    initiative: 20,
  });
  return fixture.sheet;
}

function sheetWithConditions(
  conditions: CharacterSheet["conditions"],
): CharacterSheet<BattleSheetHistory> {
  return { ...fighterSheet(), conditions };
}

function sheetWithExhaustion(
  exhaustionLevel: CharacterSheet["exhaustionLevel"],
): CharacterSheet<BattleSheetHistory> {
  return { ...fighterSheet(), exhaustionLevel };
}

function battleInitFromSheet(sheet: CharacterSheet<BattleSheetHistory>) {
  return characterSheetBattleInit({
    sheet,
    unitLibrary,
    statBlockCatalog,
    combatantId: fighterCombatantId,
    displayName: "Fighter",
    initiative: initiativeScore(20),
    ammunitionStocks: [],
  });
}

describe("character sheet conditions at battle start", () => {
  test("carry the sheet's conditions into the battle's initial conditions", () => {
    const init = battleInitFromSheet(sheetWithConditions(["poisoned"]));

    expect(init).toMatchObject({
      _tag: "Success",
      success: { creatureInit: { conditions: ["poisoned"] } },
    });
  });

  test("reject a sheet's Grappled condition, which names no grappler or escape DC", () => {
    const init = battleInitFromSheet(
      sheetWithConditions(["poisoned", "grappled"]),
    );

    expect(Result.isFailure(init)).toBe(true);
    expect(init).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "battleCreatureInitIssue",
        reason: "characterBattleInitialConditions",
        constraint: "grappledNeedsInitialGrapple",
      },
    });
  });
});

describe("character sheet Exhaustion at battle start", () => {
  test.each([1, 2, 3, 4, 5] as const)(
    "carry the sheet's Exhaustion level %s into the battle",
    (exhaustionLevel) => {
      const init = battleInitFromSheet(sheetWithExhaustion(exhaustionLevel));

      expect(init).toMatchObject({
        _tag: "Success",
        success: { creatureInit: { exhaustionLevel } },
      });
    },
  );

  test("a sheet without Exhaustion starts the battle with none", () => {
    const init = battleInitFromSheet(sheetWithExhaustion(0));

    expect(Result.isSuccess(init)).toBe(true);
    if (Result.isSuccess(init)) {
      expect(init.success.creatureInit).not.toHaveProperty("exhaustionLevel");
    }
  });

  // rules-glossary.md, "Exhaustion [Condition]": "You die if your Exhaustion
  // level is 6."
  test("reject a sheet at Exhaustion level 6, which is dead of Exhaustion", () => {
    const init = battleInitFromSheet(sheetWithExhaustion(6));

    expect(init).toMatchObject({
      _tag: "Failure",
      failure: {
        tag: "battleCreatureInitIssue",
        reason: "characterBattleInitialConditions",
        constraint: "exhaustionLevelBelowLethal",
      },
    });
  });
});
