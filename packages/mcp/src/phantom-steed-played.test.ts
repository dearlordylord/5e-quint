// SRD 5.2.1 spells.md, "Phantom Steed", with ASSUMPTIONS.md A223. The tools make
// a Wizard 9 and start a battle with an Ogre. The Wizard casts for ten turns, and
// the steed carries it, or its Apprentice, until a blow ends the spell and the
// steed has faded.
import { describe, expect, it } from "vitest";
import { cancelsAction } from "./cancelled-action.test-support.ts";
import { accepted } from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  hits,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";
import { checkpointOf, creatureOf } from "./find-steed-played.test-support.ts";
import {
  APPRENTICE,
  castsForTenTurns,
  longCastingOf,
  startsWizardBattle,
  turnsABlow,
  untilOffered,
  WIZARD,
} from "./long-casting-played.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";
import {
  refusesEach,
  type WrongAnswers,
} from "./wrong-answers.test-support.ts";

const STEED = "phantom-steed";
const PHANTOM_STEED = longCastingOf("Phantom Steed");
const { turn: castingAt, finish: FINISH } = PHANTOM_STEED;
const MOUNT = `Mount ${STEED}.`;
const STEEDS_HIT_POINTS = 13;
/** 2d8 (4) plus 4. */
const GREATCLUB = 8;

/** The steed appears beside its caster, with this Initiative roll. */
const appears =
  (value: Json = { initiativeD20: 10 }): Answer =>
  (hole) =>
    hole.kind === "summonedCreaturePlacement"
      ? {
          value: {
            combatantId: STEED,
            formOrdinal: 1,
            positionId: "beside-the-wizard",
            distanceFeet: 5,
            occupancy: "unoccupied",
            ...value,
          },
        }
      : undefined;

const WRONG_APPEARANCES: WrongAnswers = [
  [appears({ distanceFeet: 35, initiativeD20: 10 }), "within 30 feet"],
  [
    appears({ combatantId: OGRE, initiativeD20: 10 }),
    "has the summoned creature's id",
  ],
  [appears({}), "needs its own Initiative roll"],
];

const isBesideMount: Answer = (hole) =>
  hole.mountReachRequest === undefined
    ? undefined
    : { spatialFacts: [hole.mountReachRequest] };

/** The Wizard didn't choose this rider. */
const wasNotChosen: Answer = ({ mountReachRequest }) => {
  if (mountReachRequest === undefined) return undefined;
  const { chosenBySummonerId: _chosenBy, ...reach } = mountReachRequest as {
    readonly [key: string]: Json;
  };
  return { spatialFacts: [reach] };
};
const isOutOfReach: Answer = ({ mountReachRequest }) =>
  mountReachRequest === undefined ? undefined : { spatialFacts: [] };

const walks: Answer = ({ kind }) =>
  kind === "movement" ? { value: tenFeet("walk", []) } : undefined;

const does = (table: Table, label: string, answers: readonly Answer[] = []) =>
  table.act((act) => act.label === label, answers);
const labels = async (table: Table) =>
  (await table.acts()).map(({ label }) => label);

const ogreHitsSteed = async (table: Table) => {
  await untilOffered(table, "Greatclub");
  return table.act(casts("Greatclub"), [
    attacksFrom(STEED, 5),
    hits,
    rollsTwos,
  ]);
};

describe.each(SURFACES)(
  "Phantom Steed on the %s surface",
  { timeout: 120_000 },
  (surface) => {
    it("carries its caster, also while it fades after a blow", async () => {
      await Table.open(surface, async (table) => {
        await startsWizardBattle(table, ["phantom_steed"]);
        const starts = (await table.acts()).filter(casts("Phantom Steed"));
        expect(starts.map(({ summary }) => summary)).toEqual(
          [3, 4, 5].map((level) => castingAt("Start", level)),
        );
        await castsForTenTurns(table, PHANTOM_STEED, 3, turnsABlow);
        const appeared = await table.act(casts(FINISH), [appears()]);
        expect(creatureOf(appeared, STEED)).toMatchObject({
          hp: STEEDS_HIT_POINTS,
          initiative: 11,
          movement: { speedFeet: 100 },
        });

        const mounted = await table.act(casts(MOUNT), [isBesideMount]);
        expect(creatureOf(mounted, WIZARD)?.mountId).toBe(STEED);
        expect(creatureOf(mounted, STEED)?.initiative).toBe(20);
        await does(table, "Direct Mount: Dash");
        const ridden = await does(table, "Move Mount", [walks]);
        expect(creatureOf(ridden, STEED)?.movement.spentFeet).toBe(10);
        // Its own place, now directly after its rider's, has nothing left.
        await table.endTurn();
        expect(await labels(table)).toEqual(["End Turn"]);

        const struck = await ogreHitsSteed(table);
        expect(hitPointsOf(struck, STEED)).toBe(STEEDS_HIT_POINTS - GREATCLUB);
        expect(creatureOf(struck, WIZARD)?.mountId).toBe(STEED);
        expect(creatureOf(struck, STEED)?.fadesUntilRound).toBe(
          checkpointOf(struck).round + 10,
        );

        for (let round = 1; round < 10; round += 1) {
          await untilOffered(table, "Move Mount");
          const rides = await does(table, "Move Mount", [walks]);
          expect(creatureOf(rides, WIZARD)?.mountId).toBe(STEED);
        }
        await untilOffered(table, "Greatclub");
        await table.endTurn();
        const gone = await table.played("read_battle_state", {});
        expect(creatureOf(gone, STEED)).toBeUndefined();
        expect(creatureOf(gone, WIZARD)?.mountId).toBeUndefined();
        expect(creatureOf(gone, WIZARD)?.conditions).toEqual([]);
        await table.goesOn();
      });
    });

    it("acts on its own turn, and carries whom its caster chooses", async () => {
      await Table.open(surface, async (table) => {
        await startsWizardBattle(table, ["phantom_steed"], {
          withApprentice: true,
        });
        await castsForTenTurns(table, PHANTOM_STEED, 3);
        await table.act(casts(FINISH), [appears()]);
        await table.endTurn();
        // Its 11 comes before the Ogre's 10.
        expect(await labels(table)).toEqual(
          expect.arrayContaining(["Move", "Dash", "Dodge"]),
        );
        await does(table, "Move", [walks]);

        await untilOffered(table, MOUNT);
        const NOT_ITS_RIDER = "the mount is within 5 feet of its rider";
        await refusesEach(table, MOUNT, [
          [isOutOfReach, NOT_ITS_RIDER],
          [wasNotChosen, NOT_ITS_RIDER],
        ]);
        await cancelsAction(table);
        const mounted = await table.act(casts(MOUNT), [isBesideMount]);
        expect(creatureOf(mounted, APPRENTICE)?.mountId).toBe(STEED);
        // A whole turn as a mount, though it moved on its own before (A223).
        const ridden = await does(table, "Move Mount", [walks]);
        expect(creatureOf(ridden, STEED)?.movement.spentFeet).toBe(10);

        const struck = await ogreHitsSteed(table);
        expect(creatureOf(struck, STEED)?.fadesUntilRound).toBe(
          checkpointOf(struck).round + 10,
        );
        await untilOffered(table, "Dismount");
        const onFoot = await does(table, "Dismount");
        expect(creatureOf(onFoot, APPRENTICE)?.mountId).toBeUndefined();
        // A steed that fades takes nobody up again.
        expect(await labels(table)).not.toContain("Mount");
        await accepted(table, "end_battle", {});
      });
    });

    it("refuses each wrong answer, and can be cancelled", async () => {
      await Table.open(surface, async (table) => {
        await startsWizardBattle(table, ["phantom_steed"]);
        await castsForTenTurns(table, PHANTOM_STEED, 4);
        await refusesEach(table, FINISH, WRONG_APPEARANCES);
        await cancelsAction(table);
        expect((await table.acts()).some(casts(FINISH))).toBe(true);
        await table.act(casts(FINISH), [appears()]);
        await table.goesOn();
      });
    });
  },
);

playsGoOnRecord(import.meta.filename);
