// A Monk that another creature's Fly holds up falls when that spell ends, takes
// its Reaction to the fall, and then lands.
//
// .references/srd-5.2.1/classes.md, Monk "Level 4: Slow Fall": "You can take a
// Reaction when you fall to reduce any damage you take from the fall by an amount
// equal to five times your Monk level."
// .references/srd-5.2.1/rules-glossary.md, "Falling [Hazard]": "When the creature
// lands, it has the Prone condition unless it avoids taking damage from the fall."
import { describe, expect, it } from "vitest";
import { monk } from "./attack-sequence-battle.test-support.ts";
import { flyingWarlock } from "./caster-battles.test-support.ts";
import {
  castsAtWilling,
  landsFor,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import { battleOf, ogre } from "./damage-reaction-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  casts,
  hitPointsOf,
  type Json,
  MONK,
  OGRE,
  reactionIsAvailable,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";

/** A Warlock 5 with Fly, whose turn it is, a Monk 10 and an Ogre. */
const warlockAndMonk = () =>
  battleOf({
    battleIdText: "battle:slow-fall",
    characters: [flyingWarlock(), monk(10)],
    monsters: [ogre(OGRE, 5)],
  });

const falls: Answer = (hole) =>
  hole.kind === "grantedFlightEndDisposition"
    ? { value: { kind: "cannotStopFall", reactionSpellTargetFacts: [] } }
    : undefined;

/** The Warlock's Fly on the Monk ends, and the Monk is offered its Reaction. */
async function monkFalls(table: Table): Promise<Played> {
  await table.act(casts("Use Fly."), [castsAtWilling(MONK)]);
  await table.act(casts("End Concentration"), []);
  const offered = await table.act(() => true, [falls]);
  const { decisionHole, choices } = offered.operation.result.envelope.frontier;
  expect(decisionHole?.eligibleResponders).toEqual([MONK]);
  expect(choices).toMatchObject([
    {
      choice: {
        modifier: {
          kind: "fallDamageReduction",
          reduction: { kind: "flat", amount: 5 * 10 },
        },
      },
    },
  ]);
  return offered;
}

const conditionsOf = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.conditions;

/** The Monk lands, which is all there is to do and asks one thing. */
async function monkLands(table: Table, damage: number): Promise<Played> {
  expect(await table.acts()).toHaveLength(1);
  const questions: Json[] = [];
  const landed = await table.act(
    () => true,
    [noting(questions), landsFor(damage)],
  );
  expect(questions.map(({ kind }) => kind)).toEqual(["fallDamageLanding"]);
  return landed;
}

const cannotCancel = async (table: Table): Promise<void> => {
  const cancelled = await table.call("cancel_battle_action", {
    expectedSelectionId: "battle-action-selection:1",
  });
  expect(cancelled.refused).toBe(true);
  expect(cancelled.text).toContain("BATTLE_ACTION_CANCELLATION_UNAVAILABLE");
};

const cannotEndBattle = async (table: Table): Promise<void> => {
  const ended = await table.call("end_battle", {});
  expect(ended.refused).toBe(true);
  expect(ended.text).toContain("BATTLE_FILLS_PENDING");
};

describe.each(SURFACES)("Slow Fall on the %s surface", (surface) => {
  it.each([
    { raw: 60, taken: 10, conditions: ["prone"] },
    { raw: 50, taken: 0, conditions: [] },
  ])(
    "leaves $taken of $raw damage to a Monk 10",
    async ({ raw, taken, conditions }) => {
      await Table.play(surface, warlockAndMonk(), async (table) => {
        const offered = await monkFalls(table);
        const slowed = await table.reduces(
          offered,
          "fallDamageReduction",
          MONK,
          [],
          [],
        );
        expect(reactionIsAvailable(slowed, MONK)).toBe(false);
        // The damage comes at the end of the fall.
        expect(hitPointsOf(slowed, MONK)).toBe(hitPointsOf(offered, MONK));
        const landed = await monkLands(table, raw);
        expect(hitPointsOf(landed, MONK)).toBe(
          Number(hitPointsOf(offered, MONK)) - taken,
        );
        expect(conditionsOf(landed, MONK)).toEqual(conditions);
        await table.goesOn();
      });
    },
  );

  it("leaves all of the damage to a Monk that declines it", async () => {
    await Table.play(surface, warlockAndMonk(), async (table) => {
      const offered = await monkFalls(table);
      const declined = await table.declinesFor(offered, MONK);
      expect(reactionIsAvailable(declined, MONK)).toBe(true);
      const landed = await monkLands(table, 60);
      expect(hitPointsOf(landed, MONK)).toBe(
        Number(hitPointsOf(offered, MONK)) - 60,
      );
      expect(conditionsOf(landed, MONK)).toEqual(["prone"]);
      await table.goesOn();
    });
  });

  it("stays offered after a wrong answer, and the fall can't be taken back", async () => {
    await Table.play(surface, warlockAndMonk(), async (table) => {
      const offered = await monkFalls(table);
      const { decisionHole, choices } =
        offered.operation.result.envelope.frontier;
      const right = {
        kind: "reactionRollOrDamageReduction",
        procedureRef: choices?.[0]?.choice?.modifier?.procedureRef,
        modifierKind: "fallDamageReduction",
        fills: [],
      };
      for (const wrong of [
        { responderId: CASTER, choice: right },
        {
          responderId: MONK,
          choice: { ...right, procedureRef: "procedure:not-owned" },
        },
        {
          responderId: MONK,
          choice: { ...right, modifierKind: "attackDamageReduction" },
        },
        {
          responderId: MONK,
          choice: {
            ...right,
            fills: [
              { kind: "rolledDice", holeId: "roll", value: [{ results: [1] }] },
            ],
          },
        },
      ]) {
        const fill = {
          kind: "interruptDecision",
          holeId: decisionHole?.holeId,
          value: { kind: "resolve", ...wrong },
        };
        const { refused, text } =
          surface === "chatgpt"
            ? await table.call("reduce_fall_damage", { fill })
            : await table.tries(fill);
        expect(refused || text.includes('"tag":"invalid"'), text).toBe(true);
        await cannotCancel(table);
        await cannotEndBattle(table);
      }
      const slowed = await table.reduces(
        offered,
        "fallDamageReduction",
        MONK,
        [],
        [],
      );
      expect(reactionIsAvailable(slowed, MONK)).toBe(false);
      const landed = await monkLands(table, 51);
      expect(hitPointsOf(landed, MONK)).toBe(
        Number(hitPointsOf(offered, MONK)) - 1,
      );
      await table.goesOn();
    });
  });

  it("waits for a right answer about the landing, which can't be skipped", async () => {
    await Table.play(surface, warlockAndMonk(), async (table) => {
      const offered = await monkFalls(table);
      await table.declinesFor(offered, MONK);
      // Nothing else is offered, and a host that ends the turn anyway is refused.
      expect(await table.acts()).toHaveLength(1);
      if (surface === "regular") {
        const ended = await table.call("end_turn", { actorId: CASTER });
        expect(ended.text).toContain('"tag":"invalid"');
      }
      const questions: Json[] = [];
      await expect(
        table.act(
          () => true,
          [
            noting(questions),
            () => ({ value: { kind: "rawFallDamage", amount: -1 } }),
          ],
        ),
      ).rejects.toThrow("greater than or equal to 0");
      const [{ kind, holeId } = {}] = questions;
      const right = { kind, holeId, ...landsFor(7)({ kind }) };
      for (const [wrong, refusal] of [
        [{ value: { kind: "rawFallDamage", amount: 2.5 } }, "an integer"],
        [{ value: { kind: "rawFallDamage" } }, "Missing key"],
        [{ value: 7 }, "Expected object"],
        [
          { holeId: `battle:fall-damage-landing:${OGRE}` },
          "BATTLE_FILL_HOLE_MISMATCH",
        ],
      ] as const) {
        const answered = await table.tries({ ...right, ...wrong });
        expect(answered.refused).toBe(true);
        expect(answered.text).toContain(refusal);
        await cannotCancel(table);
        // Only a ChatGPT host has begun the act, and has to finish it.
        if (surface === "chatgpt") await cannotEndBattle(table);
      }
      const landed = await table.answer(undefined, right);
      expect(hitPointsOf(landed, MONK)).toBe(
        Number(hitPointsOf(offered, MONK)) - 7,
      );
      await table.goesOn();
    });
  });
});
