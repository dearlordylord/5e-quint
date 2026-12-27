// .references/srd-5.2.1/spells.md:4709 (Sanctuary): "any creature who targets
// the warded creature with an attack roll or a damaging spell must succeed on a
// Wisdom saving throw or either choose a new target or lose the attack or
// spell."
// The table makes a Cleric with the creation tools and plays an Ogre beside
// it. The Cleric wards itself and walks away, and the Ogre takes its
// Opportunity Attack. The Ogre saves first. The Cleric is the attack's only
// target, so a failed save loses the attack, and a passed one lets it hit.
import { describe, expect, it } from "vitest";
import { hits, rollsTwos } from "./damage-reaction-answers.test-support.ts";
import { ActSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import {
  FAILS_WITHOUT_OUTCOME,
  cannotCancel,
  createsSanctuaryCleric,
  losesTheAttack,
  offersNoNewTarget,
  newTarget,
  openQuestion,
  passesTheSave,
  refusal,
  sanctuaryQuestion,
  wards,
} from "./sanctuary-answers.test-support.ts";

const CLERIC = "cleric";
const OGRE = "ogre";

async function startsBattle(table: Table) {
  const cleric = await createsSanctuaryCleric(table, CLERIC);
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:sanctuary-opportunity-attack",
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

const moves = ({ label }: typeof ActSchema.Type) => label === "Move";

/** Walks 10 feet straight away from the Ogre, out of its 5-foot reach. */
const walksAwayFromOgre: Answer = (hole) =>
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
          provokedOpportunityAttacks: [{ reactorId: OGRE, distanceFeet: 5 }],
        },
      }
    : undefined;

/**
 * The warded Cleric walks away and the Ogre takes its Opportunity Attack: the
 * tools ask the Ogre's save, and offer it no other target.
 */
async function wardedWalkAway(table: Table) {
  await startsBattle(table);
  await table.act(casts("Sanctuary"), [wards(CLERIC)]);
  const provoked = await table.act(moves, [walksAwayFromOgre]);
  await expect(table.react(provoked, "opportunityAttack", [])).rejects.toThrow(
    "Nobody answers",
  );
  const ward = await openQuestion(table);
  expect(sanctuaryQuestion(ward).choices).toEqual([]);
  await offersNoNewTarget(table);
  return ward;
}

/** Every wrong answer to the save is refused, and the question stays open. */
async function refusesWrongAnswers(table: Table, ward: Json) {
  for (const targetId of [OGRE, CLERIC]) {
    expect(await refusal(table, newTarget(ward, targetId, 5))).toContain(
      "isn't one of the creatures",
    );
  }
  expect(await refusal(table, FAILS_WITHOUT_OUTCOME)).toContain(
    "needs failedOutcome loseAttackOrSpell",
  );
  await cannotCancel(table);
}

describe.each(SURFACES)(
  "Sanctuary against an Opportunity Attack on the %s surface",
  (surface) => {
    it(
      "a failed save loses the Ogre's Opportunity Attack",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          const ward = await wardedWalkAway(table);
          await refusesWrongAnswers(table, ward);
          const before = await table.played("read_battle_state", {});
          const after = await table.settle(before, [losesTheAttack]);
          expect(hitPointsOf(after, CLERIC)).toBe(hitPointsOf(before, CLERIC));
          expect(reactionIsAvailable(after, OGRE)).toBe(false);
          await table.goesOn();
        });
      },
    );

    it(
      "a passed save lets the Ogre's Opportunity Attack hit",
      { timeout: 300_000 },
      async () => {
        await Table.open(surface, async (table) => {
          await wardedWalkAway(table);
          const before = await table.played("read_battle_state", {});
          const after = await table.settle(before, [
            passesTheSave,
            hits,
            rollsTwos,
          ]);
          const [was, is] = [before, after].map((played) =>
            Number(hitPointsOf(played, CLERIC)),
          );
          expect(is).toBeLessThan(was ?? Number.NaN);
          expect(reactionIsAvailable(after, OGRE)).toBe(false);
          await table.goesOn();
        });
      },
    );
  },
);
