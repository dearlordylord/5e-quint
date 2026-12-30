// .references/srd-5.2.1/spells.md:4709 (Sanctuary): "The spell ends if the
// warded creature makes an attack roll, casts a spell, or deals damage."
// A Cleric made with the creation tools wards itself. An Ogre walks away from
// it, and the Cleric takes its Opportunity Attack and misses. The Ogre then
// throws a Javelin at the Cleric: no save is asked, because the miss was an
// attack roll. Without the Opportunity Attack, the save is asked.
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  hits,
  misses,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { ActSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  createsSanctuaryCleric,
  losesTheAttack,
  openQuestion,
  sanctuaryQuestion,
  wards,
} from "./sanctuary-answers.test-support.ts";

const CLERIC = "cleric";
const OGRE = "ogre";

async function startsBattle(table: Table) {
  const cleric = await createsSanctuaryCleric(table, CLERIC);
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:sanctuary-warded-opportunity-attack",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        characterId: cleric,
        combatantId: CLERIC,
        initiative: 20,
        ammunitionStocks: [],
      },
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
    ],
  });
  if (refused) throw new Error(text);
}

/** The Ogre walks 10 feet straight away, out of the Cleric's 5-foot reach. */
const walksAwayFromCleric: Answer = (hole) =>
  hole.kind === "movement"
    ? {
        value: {
          speedKind: "walk",
          path: [
            {
              distanceFeet: 10,
              activity: "ordinary",
              difficultTerrain: "none",
              movesCloserThroughDirectionalArea: false,
              draggedGrappledTargetIds: [],
            },
          ],
          provokedOpportunityAttacks: [{ reactorId: CLERIC, distanceFeet: 5 }],
        },
      }
    : undefined;

const throwsJavelin = ({ summary }: typeof ActSchema.Type) =>
  summary ===
  "Take the Attack action with Javelin as a ranged attack (roll damage).";

/** The Cleric wards itself, and the Ogre walks away from it. */
async function ogreWalksAwayFromWardedCleric(table: Table) {
  await startsBattle(table);
  await table.act(casts("Sanctuary"), [wards(CLERIC)]);
  await table.endTurn();
  return table.act(({ label }) => label === "Move", [walksAwayFromCleric]);
}

describe.each(SURFACES)(
  "a warded creature's Opportunity Attack on the %s surface",
  (surface) => {
    it(
      "a miss ends the Cleric's Sanctuary, so the Ogre's Javelin asks no save",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const provoked = await ogreWalksAwayFromWardedCleric(table);
          const missed = await table.react(provoked, "opportunityAttack", [
            misses,
          ]);
          expect(reactionIsAvailable(missed, CLERIC)).toBe(false);
          const thrown = await table.act(throwsJavelin, [
            attacksFrom(CLERIC, 10),
            hits,
            rollsTwos,
          ]);
          expect(Number(hitPointsOf(thrown, CLERIC))).toBeLessThan(
            Number(hitPointsOf(missed, CLERIC)),
          );
          await table.goesOn();
        });
      },
    );

    it(
      "without the Opportunity Attack, the Ogre's Javelin asks the save",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const provoked = await ogreWalksAwayFromWardedCleric(table);
          const walked = await table.declinesFor(provoked, CLERIC);
          expect(reactionIsAvailable(walked, CLERIC)).toBe(true);
          await expect(
            table.act(throwsJavelin, [attacksFrom(CLERIC, 10)]),
          ).rejects.toThrow("Nobody answers");
          expect(sanctuaryQuestion(await openQuestion(table))).toMatchObject({
            choices: [],
          });
          const before = await table.played("read_battle_state", {});
          const after = await table.settle(before, [losesTheAttack]);
          expect(hitPointsOf(after, CLERIC)).toBe(hitPointsOf(before, CLERIC));
          await table.goesOn();
        });
      },
    );
  },
);
