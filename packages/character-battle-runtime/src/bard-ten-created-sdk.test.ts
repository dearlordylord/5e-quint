import { combatantId } from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import {
  bardCantrips,
  bardLevelPathScenario,
  bardPreparedSpells,
  bardPreparedSpellSwap,
} from "../../character-creation-runtime/src/bard-level-path-scenario.test-support.ts";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { characterBuildClassSpellBattleSupport } from "./character-build-class-spell-battle-support.ts";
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

test("a created Bard 10 enters battle with Magical Secrets spells the catalog has no record for", () => {
  const bardId = combatantId("combatant:secretive-bard");
  // Goodberry is on the Druid list and Alarm on the Wizard list.
  const build = createClassLevelPathBuild(
    {
      ...bardLevelPathScenario,
      levels: {
        ...bardLevelPathScenario.levels,
        10: {
          choices: [
            bardPreparedSpells(["goodberry"]),
            bardCantrips(["mage_hand"]),
          ],
          replacements: [bardPreparedSpellSwap("sleep", "alarm")],
        },
      },
    },
    unitLibrary,
    10,
  );
  const session = battleSessionFromSheets({
    battleIdText: "battle:secretive-bard",
    characters: [
      characterSheet({
        characterIdText: "character:secretive-bard",
        combatantId: bardId,
        build,
        initiative: 20,
      }),
    ],
    monsters: [
      monsterBattleInput(
        combatantId("combatant:secretive-bard-ogre"),
        10,
        srdStatBlock(statBlockId("stat_block_ogre")),
      ),
    ],
  });

  expect(session.state.combatants.has(bardId)).toBe(true);
  expect(characterBuildClassSpellBattleSupport({ build, unitLibrary })).toEqual(
    expect.arrayContaining(
      ["goodberry", "alarm"].map((spellId) => ({
        spellId,
        admission: { tag: "spellRecordUnavailable" },
      })),
    ),
  );
});
