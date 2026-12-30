// SRD 5.2.1 character-origins.md:337, Fiendish Legacy: "When you reach
// character levels 3 and 5, you learn a higher-level spell, as shown on the
// table. You always have that spell prepared. You can cast it once without a
// spell slot, and you regain the ability to cast it in that way when you finish
// a Long Rest." The Infernal legacy's level 3 spell is Hellish Rebuke
// (character-origins.md:368). spells.md:3134: "It makes a Dexterity saving
// throw, taking 2d10 Fire damage on a failed save or half as much damage on a
// successful one."
// The tools make a level 3 Tiefling Fighter, who has no spell slots, and start a
// battle with an Ogre.
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  failsSave,
  hits,
  reportsAsAsked,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  SURFACES,
  Table,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const TIEFLING = "tiefling";
const OGRE = "ogre";
const REBUKE = "castTriggeredReactionSpell";

const FIGHTER: CharacterWishes = {
  name: TIEFLING,
  classPath: ["class_fighter", "class_fighter", "class_fighter"],
  abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 10, cha: 12 },
  options: [
    "background_soldier",
    "species_tiefling",
    "infernal",
    "cha",
    "two_and_one:str:con",
  ],
};

async function startsBattle(table: Table) {
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:free-rebuke",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 20,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      {
        kind: "characterSession",
        characterId: await createsCharacter(table, FIGHTER),
        combatantId: TIEFLING,
        initiative: 10,
        ammunitionStocks: [],
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The Ogre hits the Tiefling, who sees it 5 feet away, for 8 damage. */
const ogreHits = (table: Table, reports = reportsAsAsked) =>
  table.act(
    ({ summary }) =>
      summary === "Take the Attack action with Greatclub (roll damage).",
    [attacksFrom(TIEFLING, 5, reports), hits, rollsTwos],
  );

/** Both creatures end their turns, so the Ogre can attack again. */
async function nextRound(table: Table) {
  await table.endTurn();
  await table.endTurn();
}

const offersRebuke = (played: Played) =>
  offeredCommands(played).includes(REBUKE);

describe.each(SURFACES)(
  "a Tiefling's Hellish Rebuke without a spell slot on the %s surface",
  (surface) => {
    it(
      "burns the creature that hurt the Tiefling, once",
      { timeout: 300_000 },
      async () => {
        await Table.openSaved(surface, async (table) => {
          await startsBattle(table);
          const turnedDown = await ogreHits(table);
          expect(offersRebuke(turnedDown)).toBe(true);
          await table.passesOnce(turnedDown, []);
          await nextRound(table);

          // The use is still there. The game is saved and opened in the window.
          expect(offersRebuke(await ogreHits(table))).toBe(true);
          await table.reopen();
          const window = await table.played("read_battle_state", {});
          expect(offersRebuke(window)).toBe(true);
          const ogreHp = Number(hitPointsOf(window, OGRE));
          const burned = await table.react(window, REBUKE, [
            failsSave(OGRE),
            rollsSpellDamage(4, 7),
          ]);
          expect(hitPointsOf(burned, OGRE)).toBe(ogreHp - 11);
          expect(reactionIsAvailable(burned, TIEFLING)).toBe(false);
          await nextRound(table);

          // The Tiefling has its Reaction back, but not the free casting.
          const again = await ogreHits(table, () => []);
          expect(reactionIsAvailable(again, TIEFLING)).toBe(true);
          expect(offersRebuke(again)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);

playsGoOnRecord(import.meta.filename);
