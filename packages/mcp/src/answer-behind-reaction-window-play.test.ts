// A Wizard who knows Shield walks away from an Ogre. A Reaction is the one call
// that can carry several answers, in choice.fills. The Ogre's damage, sent along
// with its roll, lies behind Shield's window: nobody has asked for it yet.
import { Schema } from "effect";
import { expect, it } from "vitest";
import { rollsTwos } from "./damage-reaction-answers.test-support.ts";
import { ogre } from "./damage-reaction-battle.test-support.ts";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  Table,
  hitPointsOf,
  offeredCommands,
} from "./damage-reaction-table.test-support.ts";
import { offer, takesWith } from "./opportunity-attack-choice.test-support.ts";
import { battle, wizard } from "./repeated-answers-battle.test-support.ts";

const ROLL_VALUE = {
  total: 25,
  d20TestRoll: { tag: "single", naturalD20: 15 },
};
const ROLL: Json = {
  kind: "attackRoll",
  holeId: "battle:attack:roll",
  value: ROLL_VALUE,
};
const DAMAGE: Json = {
  kind: "rolledDice",
  holeId: "battle:attack:damage-result:2d8+4-bludgeoning",
  value: [{ results: [8, 8] }],
};

const leavesOgre: Answer = (hole) =>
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

const wizardAndOgre = () => battle([wizard(CASTER, 20)], [ogre(OGRE, 10)]);

const walksAway = (table: Table) =>
  table.act(({ label }) => label === "Move", [leavesOgre]);

const FrontierSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({ frontier: JsonSchema }),
    }),
  }),
});
const openQuestion = async (table: Table) =>
  Schema.decodeUnknownSync(FrontierSchema)(
    (await table.call("read_battle_state", {})).json,
  ).operation.result.envelope.frontier;

/** Shield is offered, the Wizard keeps it, and only then the damage is asked. */
async function asksForDamageAfterShield(
  table: Table,
  hit: Awaited<ReturnType<Table["played"]>>,
) {
  expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
  const struck = await table.passesOnce(hit, [rollsTwos]);
  expect(
    Number(hitPointsOf(hit, CASTER)) - Number(hitPointsOf(struck, CASTER)),
  ).toBe(2 + 2 + 4);
}

it("refuses a regular host's answer behind the window that its roll opens, and asks for it in its place", async () => {
  await Table.play("regular", wizardAndOgre(), async (table) => {
    await walksAway(table);
    const before = await openQuestion(table);
    await expect(
      takesWith(table, "regular", "Greatclub", [], [ROLL, DAMAGE]),
    ).rejects.toThrow("An answer comes before its question");
    expect(await openQuestion(table)).toEqual(before);
    await asksForDamageAfterShield(
      table,
      await takesWith(table, "regular", "Greatclub", [], [ROLL]),
    );
    await table.goesOn();
  });
});

it("a ChatGPT host can't send answers with the attack that it takes, and is asked each in turn", async () => {
  await Table.play("chatgpt", wizardAndOgre(), async (table) => {
    await walksAway(table);
    const offered = await offer(table);
    const call = offered.chatGptBattleOperations?.readyCalls.find(
      ({ tool }) => tool === "attack",
    );
    const packed = JSON.stringify(call?.arguments).replace(
      '"fills":[]',
      `"fills":${JSON.stringify([ROLL, DAMAGE])}`,
    );
    expect(packed).toContain("rolledDice");
    const { refused, text } = await table.call(
      "attack",
      Schema.decodeUnknownSync(JsonSchema)(JSON.parse(packed)),
    );
    expect(refused, text).toBe(true);
    expect(text).toContain("INVALID_ARGUMENTS");
    await asksForDamageAfterShield(
      table,
      await takesWith(table, "chatgpt", "Greatclub", [
        (hole) =>
          hole.kind === "attackRoll" ? { value: ROLL_VALUE } : undefined,
      ]),
    );
    await table.goesOn();
  });
});
