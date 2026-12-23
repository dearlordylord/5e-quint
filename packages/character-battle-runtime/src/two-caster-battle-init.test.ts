import { combatantId, initiativeScore } from "@dnd/battle-runtime";
import { srdStatBlockCatalog } from "@dnd/surface/surface/stat-block-catalog";
import { expect, test } from "vitest";

import { twoCasterBuild } from "../../character-creation-runtime/src/two-caster-build.test-support.ts";
import { characterSheetBattleInit } from "./character-sheet-battle-init.ts";
import { characterSheet, unitLibrary } from "./sdk-integration.test-support.ts";

test("a character with Spellcasting from two classes can't enter battle yet", () => {
  const caster = characterSheet({
    characterIdText: "character:cleric-wizard",
    combatantId: combatantId("cleric-wizard:caster"),
    initiative: 10,
    build: twoCasterBuild("cleric", "wizard"),
  });

  expect(
    characterSheetBattleInit({
      sheet: caster.sheet,
      combatantId: caster.combatantId,
      displayName: "Cleric / Wizard",
      ammunitionStocks: [],
      initiative: initiativeScore(caster.initiative),
      unitLibrary,
      statBlockCatalog: srdStatBlockCatalog,
    }),
  ).toMatchObject({
    _tag: "Failure",
    failure: {
      tag: "battleCreatureInitIssue",
      message: "Battle spellcasting projection requires one source class.",
    },
  });
});
