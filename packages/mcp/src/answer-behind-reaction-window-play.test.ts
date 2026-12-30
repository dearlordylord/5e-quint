// A Sorcerer who knows Shield and Counterspell walks away from a Paladin. An
// Opportunity Attack is the one call that can carry several answers, in
// choice.fills. A report on who sees Divine Smite cast, sent along with the roll,
// lies behind Shield's window, and nobody has asked the table for it.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  PALADIN,
  SECOND_CASTER,
  paladinSorcererAndOgre,
  seesTheCasting,
} from "./cancelled-battle-action.test-support.ts";
import {
  inTurn,
  declines,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  Table,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { offer, takesWith } from "./opportunity-attack-choice.test-support.ts";

const UNARMED = "Unarmed Strike";

const ROLL: Json = {
  kind: "attackRoll",
  holeId: "battle:attack:roll",
  value: { total: 25, d20TestRoll: { tag: "single", naturalD20: 15 } },
};
const NOBODY_SEES_THE_CASTING: Json = {
  kind: "targetSpatialFacts",
  holeId: "battle:attack-hit-spell-cast:reaction-facts",
  spatialFacts: [],
};

const leavesPaladin: Answer = (hole) =>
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
          provokedOpportunityAttacks: [{ reactorId: PALADIN, distanceFeet: 5 }],
        },
      }
    : undefined;

const takesSmite: Answer = (hole) =>
  hole.kind === "triggeredUseDecision" ? { value: "use" } : undefined;

const walksAway = async (table: Table) => {
  await table.endTurn();
  await table.act(({ label }) => label === "Move", [leavesPaladin]);
};

/** The Sorcerer keeps Shield, and the Paladin smites: Counterspell is asked. */
const asksWhoSeesTheSmite = async (
  table: Table,
  hit: Awaited<ReturnType<Table["played"]>>,
) => {
  expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
  const questions: Json[] = [];
  const smitten = await table.passesOnce(hit, [
    noting(questions),
    // The Paladin's Savage Attacker is asked first.
    inTurn(declines, takesSmite),
    seesTheCasting,
  ]);
  expect(questions).toContainEqual(
    expect.objectContaining({
      spellCastReactionRequests: [
        expect.objectContaining({
          reactorId: SECOND_CASTER,
          casterId: PALADIN,
        }),
      ],
    }),
  );
  expect(offeredCommands(smitten)).toContain("castTriggeredReactionSpell");
};

const FrontierSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({ frontier: Schema.Unknown }),
    }),
  }),
});

it("refuses a regular host's report behind the window that its roll opens, and asks for it in its place", async () => {
  await Table.play("regular", paladinSorcererAndOgre(), async (table) => {
    await walksAway(table);
    const open = async () =>
      Schema.decodeUnknownSync(FrontierSchema)(
        (await table.call("read_battle_state", {})).json,
      ).operation.result.envelope.frontier;
    const before = await open();
    await expect(
      takesWith(table, "regular", UNARMED, [], [ROLL, NOBODY_SEES_THE_CASTING]),
    ).rejects.toThrow("An answer comes before its question");
    expect(await open()).toEqual(before);
    await asksWhoSeesTheSmite(
      table,
      await takesWith(table, "regular", UNARMED, [], [ROLL]),
    );
  });
});

describe("a ChatGPT host", () => {
  it("can't send an answer with the attack that it takes, and is asked each in turn", async () => {
    await Table.play("chatgpt", paladinSorcererAndOgre(), async (table) => {
      await walksAway(table);
      const offered = await offer(table);
      const [call] = offered.chatGptBattleOperations?.readyCalls ?? [];
      expect(JSON.stringify(call?.arguments)).toContain('"fills":[]');
      const packed: unknown = JSON.parse(
        JSON.stringify(call?.arguments).replace(
          '"fills":[]',
          `"fills":${JSON.stringify([ROLL, NOBODY_SEES_THE_CASTING])}`,
        ),
      );
      const refused = await table.call(
        String(call?.tool),
        Schema.decodeUnknownSync(Schema.Record(Schema.String, Schema.Unknown))(
          packed,
        ),
      );
      expect(refused.refused).toBe(true);
      expect(refused.text).toContain("INVALID_ARGUMENTS");
      await asksWhoSeesTheSmite(
        table,
        await takesWith(table, "chatgpt", UNARMED, [
          (hole) =>
            hole.kind === "attackRoll" ? { value: ROLL.value } : undefined,
        ]),
      );
    });
  });
});
