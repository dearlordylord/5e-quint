import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  choosesAsAsked,
  conditionsOf,
  createdBattle,
} from "./chosen-target-battle.test-support.ts";
import {
  attacksFrom,
  castsAt,
  declines,
  noting,
  rollsSpellDamage,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  spendableOf,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";

const BARD = "bard";
const WIZARD = "wizard";
const MONK = "monk";
const SORCERER = "sorcerer";

const givesDie = casts("Bardic Inspiration");

/** The die as the question for the roll offers it, added with this result. */
const addsDie = (hole: Json, dieRoll: number, outcome: Json = {}) =>
  hole.bardicInspirationDice === undefined
    ? {}
    : {
        d20TestAddedDice: [
          {
            kind: "addDie",
            effectKind: "bardic_inspiration_die",
            dieRoll,
            ...outcome,
          },
        ],
      };

/** The attack roll comes to this total, and a held die adds this result. */
const rollsWithDie =
  (total: number, dieRoll: number): Answer =>
  (hole) =>
    hole.kind === "attackRoll"
      ? {
          value: {
            total,
            d20TestRoll: { tag: "single", naturalD20: 8 },
            ...addsDie(hole, dieRoll),
          },
        }
      : undefined;

/** The creature fails its save on a 9, until a held die makes it a success. */
const savesWithDie =
  (targetId: string, dieRoll: number): Answer =>
  (hole) =>
    hole.kind === "savingThrowOutcome"
      ? {
          value: {
            outcomes: [
              {
                targetId,
                succeeded: false,
                d20TestRoll: { tag: "single", naturalD20: 9 },
                ...addsDie(hole, dieRoll, { succeeded: true }),
              },
            ],
          },
        }
      : undefined;

const SpellListSchema = Schema.Struct({
  spellTargetSpatialFactRequest: Schema.Struct({
    casterId: Schema.String,
    sourceProcedureRef: Schema.String,
  }),
});

/** Names one target for a spell that could take more from a higher slot. */
const castsAtOnly =
  (targetId: string): Answer =>
  (hole) => {
    if (hole.kind !== "spellTargetList") return undefined;
    const { casterId, sourceProcedureRef } =
      Schema.decodeUnknownSync(SpellListSchema)(
        hole,
      ).spellTargetSpatialFactRequest;
    return {
      value: { targetIds: [targetId] },
      spatialFacts: [
        { kind: "spellTarget", casterId, targetId, sourceProcedureRef },
      ],
    };
  };

const isResolved = (played: Played) =>
  expect(played.operation.result.result?.tag).toBe("resolved");

// classes.md, "Level 1: Bardic Inspiration": "As a Bonus Action, you can inspire
// another creature within 60 feet of yourself who can see or hear you. ... Once
// within the next hour when the creature fails a D20 Test, the creature can roll
// the Bardic Inspiration die and add the number rolled to the d20".
describe.each(SURFACES)("a Bard's Inspiration on the %s surface", (surface) => {
  it("turns an ally's missed attack into a hit, and Cutting Words can undo it", async () => {
    const battle = createdBattle([BARD, WIZARD, SORCERER]);
    await Table.play(surface, battle, async (table) => {
      const questions: Json[] = [];
      isResolved(
        await table.act(givesDie, [noting(questions), choosesAsAsked(WIZARD)]),
      );
      expect(questions).toEqual([
        expect.objectContaining({
          kind: "targetChoice",
          targetSpatialFactRequest: expect.objectContaining({
            kind: "bardicInspirationTargetWithinRange",
            bardId: BARD,
            rangeFeet: 60,
          }),
          targetHearingFactRequest: expect.objectContaining({
            kind: "bardicInspirationTargetCanHear",
            bardId: BARD,
          }),
        }),
      ]);
      await table.endTurn();
      const answers = [
        castsAt(OGRE, undefined, { distanceFeet: 30 }),
        rollsWithDie(9, 10),
        rollsSpellDamage(4, 4),
        declines,
      ];
      const hit = await table.act(castsSpell("Fire Bolt"), answers);
      const missed = await table.reduces(
        hit,
        "attackRollReduction",
        BARD,
        [10],
        answers,
      );
      isResolved(missed);
      // The Evoker's Potent Cantrip still deals half of a missed cantrip.
      expect(hitPointsOf(missed, OGRE)).toBe(
        Number(hitPointsOf(hit, OGRE)) - 4,
      );
      await table.goesOn();
    });
  });

  it("raises a hit that Shield then turns away", async () => {
    const battle = createdBattle([BARD, MONK, SORCERER]);
    await Table.play(surface, battle, async (table) => {
      await table.act(givesDie, [choosesAsAsked(MONK)]);
      await table.endTurn();
      const answers = [
        attacksFrom(SORCERER, 5),
        rollsWithDie(11, 7),
        rollsTwos,
        declines,
      ];
      const hit = await table.act(casts("Unarmed Strike"), answers);
      const turnedAway = await table.passes(
        await table.react(hit, "castTriggeredReactionSpell", answers),
        answers,
      );
      isResolved(turnedAway);
      expect(hitPointsOf(turnedAway, SORCERER)).toBe(
        hitPointsOf(hit, SORCERER),
      );
      await table.goesOn();
    });
  });

  it("turns an ally's failed save into a success", async () => {
    const battle = createdBattle([BARD, SORCERER, MONK]);
    await Table.play(surface, battle, async (table) => {
      await table.act(givesDie, [choosesAsAsked(MONK, { hears: false })]);
      await table.endTurn();
      const cast = await table.act(castsSpell("Hold Person"), [
        castsAtOnly(MONK),
        savesWithDie(MONK, 6),
      ]);
      isResolved(cast);
      expect(await conditionsOf(table, MONK)).toEqual([]);
      await table.goesOn();
    });
  });

  it("refuses a wrong target and a missing fact, then takes the right answer once", async () => {
    await Table.play(surface, createdBattle([BARD, MONK]), async (table) => {
      const asked: Json[] = [];
      await expect(
        table.act(givesDie, [noting(asked), choosesAsAsked(BARD)]),
      ).rejects.toThrow("another creature");
      const [question = {}] = asked;
      const answers = (answer: Json = {}) =>
        table.answer(undefined, {
          kind: "targetChoice",
          holeId: question.holeId,
          ...answer,
        });
      expect(
        (await answers({ value: MONK, spatialFacts: [] })).operation.result
          .result,
      ).toEqual({
        tag: "invalid",
        message: "Bardic Inspiration target must be within 60 feet.",
      });
      const given = choosesAsAsked(MONK)(question);
      isResolved(await answers(given));
      await expect(answers(given)).rejects.toThrow();
      expect((await table.acts()).some(givesDie)).toBe(false);
      await table.goesOn();
    });
  });
});

it("a ChatGPT host can cancel the choice, and no use is spent", async () => {
  await Table.play("chatgpt", createdBattle([BARD, MONK]), async (table) => {
    const uses = async () =>
      spendableOf(await table.played("read_battle_state", {}), BARD)?.resources;
    const before = await uses();
    await expect(table.act(givesDie, [])).rejects.toThrow("Nobody answers");
    const { refused, text } = await table.call("cancel_battle_action", {
      expectedSelectionId: "battle-action-selection:1",
    });
    expect(refused, text).toBe(false);
    expect(await uses()).toEqual(before);
    expect((await table.acts()).some(givesDie)).toBe(true);
    await table.goesOn();
  });
});
