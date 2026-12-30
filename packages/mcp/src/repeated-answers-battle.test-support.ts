// Battles in which a concentrating Wizard is hit more than once.
import { combatantId } from "@dnd/battle-runtime";
import { statBlockId, unitId } from "@dnd/shared/game-facts";
import {
  characterSheet,
  legalFighterBuild,
  levelFiveWizardBuild,
  monsterBattleInput,
  srdStatBlock,
  unitLibrary,
} from "../../character-battle-runtime/src/sdk-integration.test-support.ts";
import { battleOf } from "./damage-reaction-battle.test-support.ts";
import {
  type Battle,
  CASTER,
  FIGHTER,
} from "./damage-reaction-table.test-support.ts";

const APE = "ape";

/** A Wizard 5 with Shield for each hit and Haste to concentrate on. */
export const wizard = (id: string, initiative: number) =>
  characterSheet({
    characterIdText: `character:${id}`,
    combatantId: combatantId(id),
    build: levelFiveWizardBuild({
      preparedSpells: ["shield", "haste", "scorching_ray", "fireball"].map(
        unitId,
      ),
    }),
    initiative,
    unitLibrary,
  });

export const fighter = (initiative: number) =>
  characterSheet({
    characterIdText: "character:fighter",
    combatantId: combatantId(FIGHTER),
    build: legalFighterBuild(5),
    initiative,
    unitLibrary,
  });

const ape = (initiative: number) =>
  monsterBattleInput(
    combatantId(APE),
    initiative,
    srdStatBlock(statBlockId("stat_block_ape")),
  );

export const battle = (
  characters: Parameters<typeof battleOf>[0]["characters"],
  monsters: Parameters<typeof battleOf>[0]["monsters"] = [],
): Battle =>
  battleOf({ battleIdText: "battle:repeated-answers", characters, monsters });

/** The Wizard, on its turn before the Ape's. */
export const wizardAndApe = (): Battle =>
  battle([wizard(CASTER, 20)], [ape(10)]);
