import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { bardLevelPathScenario } from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireHoleFromList,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

test("a created Bard 10 casts the Fireball gained through Magical Secrets with the Bard's Charisma save DC", () => {
  const bardId = combatantId("combatant:created-bard");
  const session = battleSessionFromSheets({
    battleIdText: "battle:created-bard-fireball",
    characters: [
      characterSheet({
        characterIdText: "character:created-bard",
        combatantId: bardId,
        build: createClassLevelPathBuild(
          bardLevelPathScenario,
          unitLibrary,
          10,
        ),
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("combatant:created-bard-ogre"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });

  const fireball = spellSlotActForProcedure(
    session,
    "fireball",
    3,
    "saveGatedDamage",
  );

  // Charisma 17 (+3) and proficiency bonus +4.
  expect(
    requireHoleFromList(fireball.initialHoles, "savingThrowOutcome"),
  ).toMatchObject({ dc: { kind: "fixed", dc: 15 } });
});
