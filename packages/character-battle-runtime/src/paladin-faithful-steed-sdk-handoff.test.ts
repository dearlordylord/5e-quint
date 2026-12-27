import {
  battleActSpellPresentation,
  combatantId,
  discoverBattleActs,
} from "@dnd/battle-runtime";
import { finalizeCharacterDraft } from "@dnd/character-creation-runtime";
import {
  completeSupportedProgressionDraft,
  testProgression,
} from "@dnd/character-creation-runtime/test-support";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const paladinId = combatantId("paladin:faithful-steed");

/** A Paladin's prepared spells in battle, and the ones its first turn offers. */
function battleSpellIds(level: number) {
  const id = `paladin-${level}-faithful-steed`;
  const finalized = finalizeCharacterDraft({
    draft: completeSupportedProgressionDraft({
      draftId: `draft:${id}`,
      unitLibrary,
      progression: testProgression(unitLibrary, unitId("class_paladin"), level),
    }),
    unitLibrary,
  });
  if (finalized.tag !== "ready") throw new Error(JSON.stringify(finalized));
  const session = battleSessionFromSheets({
    battleIdText: `battle:${id}`,
    characters: [
      characterSheet({
        characterIdText: `character:${id}`,
        combatantId: paladinId,
        build: finalized.build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("ogre:faithful-steed"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });
  return {
    prepared:
      session.context.characters
        .get(paladinId)
        ?.spellcastingPresentationSource?.preparedSpells.map(
          ({ spell }) => spell.id,
        ) ?? [],
    offered: new Set(
      discoverBattleActs(session).flatMap((act) => {
        const spellId = battleActSpellPresentation(act)?.invocation.spellId;
        return spellId === undefined ? [] : [spellId];
      }),
    ),
  };
}

test("a Paladin 5 enters battle with Find Steed prepared, and battle offers it", () => {
  const four = battleSpellIds(4);
  const five = battleSpellIds(5);

  expect(four.prepared).not.toContain("find_steed");
  expect(five.prepared.filter((id) => id === "find_steed")).toHaveLength(1);
  expect(four.offered).toContain("bless");
  // Aid joins at 5 from Oath of Devotion Spells (classes.md:6025-6026).
  expect(five.offered).toEqual(new Set([...four.offered, "aid", "find_steed"]));
});
