// KERNEL-COVERAGE: parity-witness BATTLE.STAT_BLOCK.TIMED_CONDITION_ON_HIT
// RAW: .references/srd-5.2.1/monsters-A-Z.md, Otyugh, "Bite": "the target has
// the Poisoned condition. Whenever the Poisoned target finishes a Long Rest, it
// is subjected to the following effect."
import { combatantId, resolveBattleSubject } from "@dnd/battle-runtime";
import { resolveBattleRuntimeSubject } from "@dnd/battle-runtime/consumer-protocol";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { settleCharacterSheetFromBattle } from "./index.ts";
import { requireResultSuccess } from "./result.test-support.ts";
import {
  attackRollFill,
  attackSubject,
  attackTargetFill,
  battleSessionFromSheets,
  characterSheet,
  damageRollFillWithGroups,
  monsterBattleInput,
  requireHole,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const otyughId = combatantId("combatant:lasting-poison-otyugh");
const clericId = combatantId("combatant:lasting-poison-cleric");

function earnedClericSheet() {
  const draft = completeSupportedProgressionDraft({
    draftId: "draft:lasting-poison-cleric",
    unitLibrary,
    progression: testProgression(unitLibrary, unitId("class_cleric"), 5),
  });
  const result = finalizeCharacterDraft({ draft, unitLibrary });
  if (result.tag !== "ready") throw new Error(`Cleric creation: ${result.tag}`);
  return characterSheet({
    characterIdText: "character:lasting-poison-cleric",
    combatantId: clericId,
    build: result.build,
    initiative: 10,
  });
}

test("a character's sheet keeps the Otyugh's Poisoned after the battle", () => {
  const cleric = earnedClericSheet();
  const session = battleSessionFromSheets({
    battleIdText: "battle:lasting-poison",
    characters: [cleric],
    monsters: [
      monsterBattleInput(
        otyughId,
        20,
        srdStatBlock(statBlockId("stat_block_otyugh")),
      ),
    ],
  });
  const subject = attackSubject(session, otyughId, "Bite");
  const holesAfter = (
    fills: Parameters<typeof resolveBattleSubject>[0]["fills"],
  ) => resolveBattleSubject({ state: session.state, subject, fills });
  const target = attackTargetFill(
    requireHole(holesAfter([]), "targetChoice"),
    otyughId,
    clericId,
    "Bite",
  );
  const roll = attackRollFill(requireHole(holesAfter([target]), "attackRoll"), {
    total: 25,
    naturalD20: 15,
  });
  const damage = damageRollFillWithGroups(
    requireHole(holesAfter([target, roll]), "rolledDice"),
    [[1, 1]],
  );
  const bitten = resolveBattleRuntimeSubject({
    session,
    subject,
    fills: [target, roll, damage],
  });
  if (bitten.tag !== "resolved") throw new Error(`Bite: ${bitten.tag}`);

  const settled = requireResultSuccess(
    settleCharacterSheetFromBattle({
      sheet: cleric.sheet,
      battleSession: bitten.session,
      combatantId: clericId,
      unitLibrary,
    }),
  );
  expect(cleric.sheet.conditions).toEqual([]);
  expect(settled.conditions).toEqual(["poisoned"]);
});
