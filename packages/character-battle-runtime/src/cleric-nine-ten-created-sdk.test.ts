import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { clericLevelPathScenario } from "../../character-creation-runtime/src/cleric-level-path-scenario.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  spellSlotActForProcedure,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const clericId = combatantId("combatant:created-cleric");
const ogreId = combatantId("combatant:created-cleric-ogre");

test.each([
  { level: 9, fifthLevelSlots: 1 },
  { level: 10, fifthLevelSlots: 2 },
] as const)(
  "a created Cleric $level starts a battle and is offered Flame Strike with a 5th-level slot",
  ({ level, fifthLevelSlots }) => {
    const session = battleSessionFromSheets({
      battleIdText: `battle:created-cleric-${level}`,
      characters: [
        characterSheet({
          characterIdText: "character:created-cleric",
          combatantId: clericId,
          build: createClassLevelPathBuild(
            clericLevelPathScenario,
            unitLibrary,
            level,
          ),
          initiative: 20,
        }),
      ],
      monsters: [
        monsterBattleInput(
          ogreId,
          10,
          srdStatBlock(statBlockId("stat_block_ogre")),
        ),
      ],
    });

    expect(
      spellSlotActForProcedure(session, "flame_strike", 5, "saveGatedDamage")
        .subject,
    ).toMatchObject({ actorId: clericId, mode: { tag: "cast" } });
    expect(
      requireCharacterCombatant(
        session.state,
        clericId,
      ).origin.spellcasting?.spellSlots.find(
        ({ spellLevel }) => spellLevel === 5,
      ),
    ).toMatchObject({ count: fifthLevelSlots, expended: 0 });
  },
);
