// A deployment can give the damage of a Move to the shared Core. That
// implementation then applies the damage or the step is refused: the native
// writer never answers in its place, whatever interrupts the Move.
//
// The numbers come from SRD 5.2.1 (.references/srd-5.2.1), not from a run.
// - spells.md:5145, Spike Growth: "When a creature moves into or within the
//   area, it takes 2d4 Piercing damage for every 5 feet it travels."
//   5 feet, dice 2 + 2: 4 damage.
// - rules-glossary.md:725: "moving 5 feet through Difficult Terrain costs 10
//   feet of movement."
// - playing-the-game.md:1100: "To make the attack, take a Reaction to make one
//   melee attack [...] The attack occurs right before it leaves your reach."
//   The Ogre's Reaction comes before the spikes, and is spent only if it attacks.
// - monsters-A-Z.md, Ogre: Greatclub +6, 2d8 + 4. Dice 2 + 2: 8 damage.
// - spells.md:4510, Ray of Frost: "On a hit, it takes 1d8 Cold damage, and its
//   Speed is reduced by 10 feet until the start of your next turn."
//   Die 3: 3 damage, and Speed 20, which leaves one more crossing.
// - rules-glossary.md:1206, Ready: "you can either take your Reaction right
//   after the trigger finishes or ignore the trigger."
import assert from "node:assert/strict";
import { Schema } from "effect";
import { describe, expect, test } from "vitest";
import { accepted } from "./character-over-tools.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  MOVER,
  OGRE,
  expectOffer,
  nativeMoves,
  ogreStrikes,
  passes,
  playMoveGame,
  selectedMoves,
  spikesRollFour,
  startsCrossing,
  type MoveGame,
} from "./move-selection-public.test-support.ts";
import { SURFACES } from "./surface-connection.test-support.ts";
import {
  DRUID,
  WIZARD_A,
  characterSheet,
  creature,
  dice,
  envelope,
  openRay,
  question,
  rayRoll,
  reply,
} from "./two-core-rays-public.test-support.ts";

const TIMEOUT = { timeout: 200_000 };

type Expected = {
  readonly ogre: "declines" | "hits";
  readonly afterOgre: number;
  readonly afterSpikes: number;
  readonly afterRay: number;
  readonly afterSecondCrossing: number;
};
const DECLINES: Expected = {
  ogre: "declines",
  afterOgre: 22,
  afterSpikes: 18,
  afterRay: 15,
  afterSecondCrossing: 11,
};
const HITS: Expected = {
  ogre: "hits",
  afterOgre: 14,
  afterSpikes: 10,
  afterRay: 7,
  afterSecondCrossing: 3,
};

/** Who applied 4 damage to the mover: the selected callee, or the native writer. */
type Writer = "selected" | "native";
const SPIKE_DAMAGE = { sourceId: DRUID, targetId: MOVER, amount: 4 };

/** The mover leaves the Ogre's reach, and the Ogre is offered its attack. */
async function leavesReach(game: MoveGame): Promise<Played> {
  const offered = await startsCrossing(game, "ogreReach");
  expectOffer(offered, "opportunityAttack", OGRE);
  expect(creature(offered, MOVER).hp).toBe(22);
  return offered;
}

async function ogreAnswers(
  game: MoveGame,
  offered: Played,
  { ogre, afterOgre }: Expected,
): Promise<Played> {
  const waiting =
    ogre === "hits"
      ? await ogreStrikes(game, afterOgre)
      : await passes(game, offered, OGRE);
  expect(creature(waiting, MOVER).hp).toBe(afterOgre);
  expect(creature(waiting, OGRE).reactionAvailable).toBe(ogre === "declines");
  return waiting;
}

/** Answers the damage of a crossing, and says who applied it. */
async function crosses(
  game: MoveGame,
  waiting: Played,
  writer: Writer,
  expected: { readonly hp: number; readonly spentFeet: number },
): Promise<Played> {
  const { played, requests } = await game.requestsDuring(() =>
    reply(game.table(), waiting, "rolledDice", spikesRollFour),
  );
  const { hp, movement } = creature(played, MOVER);
  expect({
    calleeAsked: requests.length > 0,
    hp,
    spentFeet: movement.spentFeet,
  }).toEqual({ calleeAsked: writer === "selected", ...expected });
  for (const request of requests) expect(request).toEqual(SPIKE_DAMAGE);
  return played;
}

/** From the pending Spike damage to the end of the battle. */
async function finishes(
  game: MoveGame,
  waiting: Played,
  writer: Writer,
  { ogre, afterSpikes, afterRay, afterSecondCrossing }: Expected,
): Promise<void> {
  const table = game.table();
  const offered = await crosses(game, waiting, writer, {
    hp: afterSpikes,
    spentFeet: 10,
  });
  expectOffer(offered, "afterDamage", WIZARD_A);

  const target = await openRay(table, game.surface, offered, WIZARD_A);
  const attack = await reply(
    table,
    target,
    "targetChoice",
    castsAt(MOVER, undefined, { distanceFeet: 30 }),
  );
  const hit = await reply(table, attack, "attackRoll", (hole) =>
    rayRoll(hole, 15),
  );
  expectOffer(hit, "attackHit", MOVER);
  const cold = await passes(game, hit, MOVER);
  const returned = await reply(table, cold, "rolledDice", () => dice([3]));
  expect(creature(returned, MOVER)).toMatchObject({
    hp: afterRay,
    reactionAvailable: true,
    movement: { speedFeet: 20, spentFeet: 10 },
  });
  expect(creature(returned, WIZARD_A).reactionAvailable).toBe(false);

  const second = await crosses(
    game,
    await startsCrossing(game, "nobody"),
    writer,
    { hp: afterSecondCrossing, spentFeet: 20 },
  );
  expect(envelope(second).frontier.kind).toBe("acts");
  expect(creature(second, OGRE)).toMatchObject({
    hp: 68,
    reactionAvailable: ogre === "declines",
  });

  await table.endTurn();
  const next = await table.played("read_battle_state", {});
  expect(envelope(next).checkpoint.currentActorId).toBe(OGRE);
  expect(creature(next, MOVER).hp).toBe(afterSecondCrossing);
  await accepted(table, "end_battle", {});
  const { mover, druid, wizard } = game.characterIds;
  expect(await characterSheet(table, mover)).toMatchObject({
    currentHp: afterSecondCrossing,
    spellSlots: [
      { spellLevel: 1, count: 4, expended: 0 },
      { spellLevel: 2, count: 3, expended: 0 },
      { spellLevel: 3, count: 2, expended: 0 },
    ],
  });
  expect((await characterSheet(table, druid)).spellSlots).toEqual([
    { spellLevel: 1, count: 4, expended: 0 },
    { spellLevel: 2, count: 2, expended: 1 },
  ]);
  expect((await characterSheet(table, wizard)).spellSlots).toEqual([
    { spellLevel: 1, count: 2, expended: 0 },
  ]);
}

const archived = (json: string) =>
  Schema.decodeUnknownSync(Schema.Array(JsonSchema))(JSON.parse(json));

/** The refusing callee is asked, and nothing but the log of calls changes. */
async function refusesSpikes(game: MoveGame, waiting: Played, hp: number) {
  const before = game.record();
  const { played, requests } = await game.requestsDuring(() =>
    reply(game.table(), waiting, "rolledDice", spikesRollFour),
  );
  const { result } = played.operation.result;
  expect({
    calleeAsked: requests.length > 0,
    result: result?.tag,
    hp: creature(played, MOVER).hp,
  }).toEqual({ calleeAsked: true, result: "invalid", hp });
  expect(result?.message).toContain("refused");
  expect(envelope(played)).toEqual(envelope(waiting));
  expect(question(played, "rolledDice")).toEqual(
    question(waiting, "rolledDice"),
  );

  const after = game.record();
  expect(after.continuation).toEqual(before.continuation);
  expect(after.diceReplay).toEqual(before.diceReplay);
  const calls = archived(before.operations.json);
  expect(archived(after.operations.json).slice(0, calls.length)).toEqual(calls);
  const read = await game.table().played("read_battle_state", {});
  expect(envelope(read)).toEqual(envelope(waiting));
}

describe.each(SURFACES)("a Move given to the Core on %s", (surface) => {
  test.each([DECLINES, HITS])(
    "asks the selected implementation after the Ogre $ogre, and again on the second Move",
    TIMEOUT,
    (expected) =>
      playMoveGame(surface, selectedMoves("accepts"), async (game) => {
        const waiting = await ogreAnswers(
          game,
          await leavesReach(game),
          expected,
        );
        await finishes(game, waiting, "selected", expected);
      }),
  );

  test.each([DECLINES, HITS])(
    "deals no Spike damage after the Ogre $ogre if the selected implementation refuses",
    TIMEOUT,
    (expected) =>
      playMoveGame(surface, selectedMoves("refuses"), async (game) => {
        const waiting = await ogreAnswers(
          game,
          await leavesReach(game),
          expected,
        );
        await refusesSpikes(game, waiting, expected.afterOgre);
      }),
  );

  // The same scene without the Opportunity Attack tells a lost callee from a
  // wrong set-up.
  test(
    "deals no Spike damage without an Opportunity Attack if the selected implementation refuses",
    TIMEOUT,
    () =>
      playMoveGame(surface, selectedMoves("refuses"), async (game) => {
        await refusesSpikes(game, await startsCrossing(game, "nobody"), 22);
      }),
  );

  test.each(["Opportunity Attack", "Spike damage"] as const)(
    "is still given to it when the saved game reopens with the %s pending",
    TIMEOUT,
    (pending) =>
      playMoveGame(surface, selectedMoves("accepts"), async (game) => {
        const offered = await leavesReach(game);
        const paused =
          pending === "Opportunity Attack"
            ? offered
            : await ogreAnswers(game, offered, DECLINES);
        const saved = game.record();
        const restored = await game.reopen(() => {
          expect(game.openedWithoutDependency()).toContain(
            "The selected Move damage dependency is unavailable",
          );
        });
        expect(envelope(restored)).toEqual(envelope(paused));
        expect(game.record().continuation).toEqual(saved.continuation);
        assert(envelope(restored).frontier.kind !== "acts");

        const waiting =
          pending === "Opportunity Attack"
            ? await ogreAnswers(game, restored, DECLINES)
            : restored;
        await finishes(game, waiting, "selected", DECLINES);
      }),
  );
});

test.each(
  SURFACES.flatMap((surface) => [
    { surface, ...DECLINES },
    { surface, ...HITS },
  ]),
)(
  "a native Move on $surface has the same numbers after the Ogre $ogre",
  TIMEOUT,
  ({ surface, ...expected }) =>
    playMoveGame(surface, nativeMoves(), async (game) => {
      const waiting = await ogreAnswers(
        game,
        await leavesReach(game),
        expected,
      );
      await finishes(game, waiting, "native", expected);
    }),
);
