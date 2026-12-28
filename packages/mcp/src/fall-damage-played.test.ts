// The table reports that a creature falls, and what the fall deals to it. Only
// the regular surface takes the report: the ChatGPT surface needs an Act for it,
// and none is offered. flight-ended-by-reaction.test.ts plays a landing on both.
import { describe, expect, it } from "vitest";
import {
  castsAt,
  landsFor,
  losesConcentration,
  noting,
} from "./damage-reaction-answers.test-support.ts";
import { flyCasterAndTwoOgres } from "./attack-sequence-battle.test-support.ts";
import { berserkerAndOgre } from "./damage-reaction-battle.test-support.ts";
import {
  type Answer,
  BARBARIAN,
  CASTER,
  type Json,
  OGRE,
  Table,
  casts,
  hitPointsOf,
} from "./damage-reaction-table.test-support.ts";

/** The table reports the fall, which nobody has a Reaction to. */
const reportsFall = (table: Table, fallingCreatureId: string) =>
  table.played("resolve_battle_act", {
    subject: {
      tag: "runtimeCommand",
      command: "creatureFalls",
      actorId: fallingCreatureId,
      fallingCreatureId,
    },
    reactionSpellTargetFacts: [],
  });

const isOnTheGround: Answer = (hole) =>
  hole.kind === "grantedFlightEndDisposition"
    ? { value: { kind: "notAloft" } }
    : undefined;

const kindsOf = (questions: readonly Json[]) =>
  questions.map(({ kind }) => kind);

// rules-glossary.md, "Falling [Hazard]": "A creature that falls takes 1d6
// Bludgeoning damage at the end of the fall for every 10 feet it fell, to a
// maximum of 20d6."
describe("a fall the table reports", () => {
  it("deals its damage to a character and to a monster", async () => {
    await Table.play(
      "regular",
      berserkerAndOgre("barbarian"),
      async (table) => {
        for (const [id, damage] of [
          [BARBARIAN, 9],
          [OGRE, 13],
        ] as const) {
          const falling = await reportsFall(table, id);
          expect(await table.acts()).toHaveLength(1);
          const questions: Json[] = [];
          const landed = await table.act(
            () => true,
            [noting(questions), landsFor(damage)],
          );
          expect(kindsOf(questions)).toEqual(["fallDamageLanding"]);
          expect(hitPointsOf(landed, id)).toBe(
            Number(hitPointsOf(falling, id)) - damage,
          );
        }
        await table.goesOn();
      },
    );
  });

  it("waits for a right answer about the landing", async () => {
    await Table.play(
      "regular",
      berserkerAndOgre("barbarian"),
      async (table) => {
        const falling = await reportsFall(table, BARBARIAN);
        for (const [wrong, refusal] of [
          [
            { value: { kind: "rawFallDamage", amount: -1 } },
            /greater than or equal to 0/,
          ],
          [
            { value: { kind: "rawFallDamage", amount: 2.5 } },
            /Expected an integer/,
          ],
          [{ value: { kind: "rawFallDamage" } }, /Missing key/],
          [{ value: 7 }, /Expected object/],
          [
            { holeId: "battle:fall-damage-landing:ogre" },
            /BATTLE_FILL_HOLE_MISMATCH/,
          ],
        ] as const) {
          await expect(
            table.act(
              () => true,
              [(hole) => ({ ...landsFor(7)(hole), ...wrong })],
            ),
          ).rejects.toThrow(refusal);
        }
        // The first fall has to land before the table can report another.
        expect(await reportsFall(table, OGRE)).toMatchObject({
          operation: { result: { result: { tag: "invalid" } } },
        });
        const landed = await table.act(() => true, [landsFor(7)]);
        expect(hitPointsOf(landed, BARBARIAN)).toBe(
          Number(hitPointsOf(falling, BARBARIAN)) - 7,
        );
        await table.goesOn();
      },
    );
  });

  it("can break the Concentration of the creature that fell", async () => {
    await Table.play("regular", flyCasterAndTwoOgres(), async (table) => {
      await table.act(casts("Use Fly."), [castsAt(CASTER)]);
      await reportsFall(table, CASTER);
      const questions: Json[] = [];
      await table.act(
        () => true,
        [noting(questions), landsFor(7), losesConcentration],
      );
      expect(kindsOf(questions)).toEqual([
        "fallDamageLanding",
        "concentrationSavingThrow",
      ]);
      // The spell is over, and the creature has already landed.
      await table.act(() => true, [isOnTheGround]);
      await table.goesOn();
    });
  });
});
