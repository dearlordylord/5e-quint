import {
  battleActSpellSlotPresentation,
  combatantId,
  discoverBattleActs,
} from "@dnd/battle-runtime";
import { statBlockId } from "@dnd/shared/game-facts";
import { expect, test } from "vitest";
import { createClassLevelPathBuild } from "../../character-creation-runtime/src/class-level-path-comparison.test-support.ts";
import { warlockLevelPathScenario } from "../../character-creation-runtime/src/warlock-level-path-scenario.test-support.ts";
import {
  battleSessionFromSheets,
  characterSheet,
  monsterBattleInput,
  requireCharacterCombatant,
  srdStatBlock,
  unitLibrary,
} from "./sdk-integration.test-support.ts";

const warlockId = combatantId("combatant:created-warlock");
const ogreId = combatantId("combatant:created-warlock-ogre");

test.each([9, 10] as const)(
  "a created Fiend Warlock %i starts a battle and is offered Hold Monster with a level 5 Pact Magic slot",
  (level) => {
    const session = battleSessionFromSheets({
      battleIdText: `battle:created-warlock-${level}`,
      characters: [
        characterSheet({
          characterIdText: "character:created-warlock",
          combatantId: warlockId,
          build: createClassLevelPathBuild(
            warlockLevelPathScenario,
            unitLibrary,
            level,
          ),
          initiative: 20,
          // A Warlock 10 sheet holds a Fiendish Resilience damage type.
          ...(level === 10
            ? { fiendishResilience: { damageType: "fire" as const } }
            : {}),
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
      discoverBattleActs(session).flatMap((act) => {
        const invocation = battleActSpellSlotPresentation(act)?.invocation;
        return invocation?.spellId === "hold_monster"
          ? [invocation.slotLevel]
          : [];
      }),
    ).toContain(5);
    expect(
      requireCharacterCombatant(
        session.state,
        warlockId,
      ).origin.spellcasting?.spellSlots.filter(
        ({ slotPool }) => slotPool === "pactMagic",
      ),
    ).toEqual([
      expect.objectContaining({ spellLevel: 5, count: 2, expended: 0 }),
    ]);
  },
);
