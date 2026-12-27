// SRD 5.2.1 playing-the-game.md, "Mounted Combat": "Mounting and Dismounting",
// "Controlling a Mount" and "Falling Off", with the steed of Find Steed, which
// "functions as a controlled mount while you ride it" (spells.md).
import { describe, expect, it } from "vitest";
import {
  attacksFrom,
  rolls,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import { tenFeet } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  hitPointsOf,
  offeredCommands,
  SURFACES,
  type Table,
} from "./damage-reaction-table.test-support.ts";
import {
  appears,
  cancelsAction,
  checkpointOf,
  creatureOf,
  FEY,
  findSteed,
  MONSTER,
  nextTurn,
  PALADIN,
  plays,
  STEED,
  walksAwayFrom,
} from "./find-steed-played.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

/** 25 Hit Points, less three times 1d10 (2) plus 3. */
const BITTEN_THRICE = 10;

const isBesideMount: Answer = (hole) =>
  hole.mountReachRequest === undefined
    ? undefined
    : { spatialFacts: [hole.mountReachRequest] };

const walks: Answer = ({ kind }) =>
  kind === "movement" ? { value: tenFeet("walk", []) } : undefined;

const does = (table: Table, label: string, answers: readonly Answer[] = []) =>
  table.act((act) => act.label === label, answers);

/**
 * The dire wolf's Bite, which knocks a Large or smaller creature Prone. It has
 * no ally there for its Pack Tactics.
 */
const bitesSteed: readonly Answer[] = [rolls(25), rollsTwos];
const wolfBitesSteed = (table: Table) =>
  table.act(
    ({ summary }) => summary.includes("Bite"),
    [attacksFrom(STEED, 5), ...bitesSteed],
  );

/** From the Paladin's turn, past the steed and the Sorcerer, to the wolf's. */
async function wolfsTurn(table: Table): Promise<void> {
  await table.endTurn();
  await table.endTurn();
  await table.endTurn();
}

const saveOf = (targetId: string, naturalD20: number) => ({
  targetId,
  succeeded: naturalD20 >= 10,
  d20TestRoll: { tag: "single", naturalD20 },
});
const saves =
  (...outcomes: readonly ReturnType<typeof saveOf>[]): Answer =>
  ({ kind }) =>
    kind === "savingThrowOutcome" ? { value: { outcomes } } : undefined;

const savesToStayMounted = (table: Table, naturalD20: number) =>
  does(table, "Stay Mounted Saving Throw", [
    saves(saveOf(PALADIN, naturalD20)),
  ]);

const actsOf = ({ operation }: Played) =>
  operation.result.envelope.frontier.acts?.map(({ label }) => label);

describe.each(SURFACES)("mounted combat on the %s surface", (surface) => {
  it(
    "rides the steed, keeps its seat, falls off, and rides away",
    plays(
      surface,
      async (table) => {
        await table.act(findSteed("spellSlot"), [appears(FEY)]);
        const mounted = await does(table, "Mount", [isBesideMount]);
        // Half of 30 feet.
        expect(creatureOf(mounted, PALADIN)).toMatchObject({
          mountId: STEED,
          movement: { spentFeet: 15 },
        });
        await does(table, "Direct Mount: Dodge");
        const ridden = await does(table, "Move Mount", [walks]);
        expect(creatureOf(ridden, STEED)?.movement.spentFeet).toBe(10);
        expect(creatureOf(ridden, PALADIN)?.movement.spentFeet).toBe(15);

        const steedsPlace = await nextTurn(table);
        expect(checkpointOf(steedsPlace).currentActorId).toBe(STEED);
        expect(actsOf(steedsPlace)).toEqual(["End Turn"]);
        await table.endTurn();
        await table.endTurn();

        const bitten = await wolfBitesSteed(table);
        expect(creatureOf(bitten, STEED)?.conditions).toContain("prone");
        expect(actsOf(bitten)).toEqual(["Stay Mounted Saving Throw"]);
        const stayed = await savesToStayMounted(table, 15);
        expect(creatureOf(stayed, PALADIN)?.mountId).toBe(STEED);
        await table.endTurn();

        const stood = await does(table, "Stand Mount Up");
        expect(creatureOf(stood, STEED)).toMatchObject({
          conditions: [],
          movement: { spentFeet: 30 },
        });
        await wolfsTurn(table);
        await wolfBitesSteed(table);
        const fell = await savesToStayMounted(table, 2);
        expect(creatureOf(fell, PALADIN)?.mountId).toBeUndefined();
        expect(creatureOf(fell, PALADIN)?.conditions).toContain("prone");
        await table.endTurn();

        await does(table, "Stand");
        await does(table, "Mount", [isBesideMount]);
        await does(table, "Stand Mount Up");
        const provoked = await does(table, "Move Mount", [
          walksAwayFrom(MONSTER),
        ]);
        expect(offeredCommands(provoked)).toContain("opportunityAttack");
        const struck = await table.react(
          provoked,
          "opportunityAttack",
          bitesSteed,
        );
        // The Bite hits the steed, and not its rider.
        expect(hitPointsOf(struck, STEED)).toBe(BITTEN_THRICE);
        expect(hitPointsOf(struck, PALADIN)).toBe(hitPointsOf(fell, PALADIN));
        // Knocked Prone, the steed gets no further before it stands up again.
        await savesToStayMounted(table, 15);
        await does(table, "Direct Mount: Dash");
        await does(table, "Stand Mount Up");
        const rodeAway = await does(table, "Move Mount", [walks]);
        expect(creatureOf(rodeAway, PALADIN)?.mountId).toBe(STEED);
        expect(creatureOf(rodeAway, STEED)?.movement.spentFeet).toBe(70);
        await table.goesOn();
      },
      { statBlockId: "stat_block_dire_wolf" },
    ),
  );

  it(
    "refuses each wrong answer, and the battle goes on",
    plays(
      surface,
      async (table) => {
        await table.act(findSteed("spellSlot"), [appears(FEY)]);
        const besideAnother: Answer = (hole) =>
          hole.mountReachRequest === undefined
            ? undefined
            : {
                spatialFacts: [
                  { ...hole.mountReachRequest, targetId: MONSTER },
                ],
              };
        const outOfReach: Answer = (hole) =>
          hole.mountReachRequest === undefined
            ? undefined
            : { spatialFacts: [] };
        await expect(does(table, "Mount", [outOfReach])).rejects.toThrow(
          "the mount is within 5 feet of its rider",
        );
        const reach = await table.played("read_battle_state", {});
        await expect(table.settle(reach, [besideAnother])).rejects.toThrow(
          "the mount is within 5 feet of its rider",
        );
        await cancelsAction(table);
        const mounted = await does(table, "Mount", [isBesideMount]);
        expect(creatureOf(mounted, PALADIN)?.mountId).toBe(STEED);

        await wolfsTurn(table);
        await wolfBitesSteed(table);
        await expect(
          does(table, "Stay Mounted Saving Throw", [saves(saveOf(STEED, 15))]),
        ).rejects.toThrow("only the rider's own saving throw");
        const save = await table.played("read_battle_state", {});
        for (const wrong of [
          saves(saveOf(PALADIN, 15), saveOf(STEED, 15)),
          saves(),
        ])
          await expect(table.settle(save, [wrong])).rejects.toThrow(
            "only the rider's own saving throw",
          );
        const stayed = await table.settle(save, [saves(saveOf(PALADIN, 15))]);
        expect(creatureOf(stayed, PALADIN)?.mountId).toBe(STEED);
        await table.goesOn();
      },
      { statBlockId: "stat_block_dire_wolf" },
    ),
  );

  it(
    "gets off the steed, which then has a turn of its own",
    plays(surface, async (table) => {
      await table.act(findSteed("spellSlot"), [appears(FEY)]);
      await does(table, "Mount", [isBesideMount]);
      const onFoot = await does(table, "Dismount");
      expect(creatureOf(onFoot, PALADIN)).toMatchObject({
        movement: { spentFeet: 30 },
      });
      expect(creatureOf(onFoot, PALADIN)?.mountId).toBeUndefined();
      const steedsTurn = await nextTurn(table);
      expect(actsOf(steedsTurn)).toEqual(
        expect.arrayContaining(["Move", "Dash"]),
      );
      await table.goesOn();
    }),
  );
});

playsGoOnRecord(import.meta.filename);
