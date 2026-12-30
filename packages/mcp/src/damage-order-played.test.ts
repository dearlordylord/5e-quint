// Two Clerics of level 1 stand in a Wizard's Burning Hands. One concentrates on
// the Bless that the other has, and the other concentrates too. Played from the
// characters' creation to the sheets after End Battle.
// .references/srd-5.2.1/rules-glossary.md, "Simultaneous Effects": "If two or
// more things happen at the same time on a turn, the person at the game
// table—player or GM—whose turn it is decides the order in which those things
// happen." spells.md, "Bless": "Whenever a target makes an attack roll or a saving
// throw before the spell ends, the target adds 1d4". ASSUMPTIONS A172.
import { expect, describe, it } from "vitest";
import { SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION } from "./battle-table-fact-instructions.ts";
import type { CharacterWishes } from "./character-over-tools.test-support.ts";
import {
  castsAt,
  keepsConcentration,
  losesConcentration,
} from "./damage-reaction-answers.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
} from "./damage-reaction-table.test-support.ts";
import {
  WHOLE_BATTLE_TIMEOUT,
  dice,
  endsBattle,
  reopensAt,
  sitsDown,
  stands,
  takes,
} from "./hunt-play-table.test-support.ts";
import { castsAtOnly } from "./spell-target-answers.test-support.ts";

const BLESSER = "blesser";
const HOLDER = "holder";
const WIZARD = "wizard";

const cleric = (name: string) =>
  ({
    name,
    classPath: ["class_cleric"],
    abilityScores: { str: 14, dex: 10, con: 13, int: 8, wis: 15, cha: 12 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:cha",
      "sacred_flame",
      "guidance",
      "spare_the_dying",
      "bless",
      "healing_word",
      "cure_wounds",
      "shield_of_faith",
    ],
  }) satisfies CharacterWishes;
const wizard = {
  name: WIZARD,
  classPath: ["class_wizard"],
  abilityScores: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
  options: [
    "background_sage",
    "species_human",
    "two_and_one:int:con",
    "shield",
    "magic_missile",
    "ray_of_frost",
    "burning_hands",
  ],
  byQuestion: { equipment_purchase: ["weapon_dagger"] },
} satisfies CharacterWishes;

/** The cone catches both, listed holder first, and both fail. */
const burnsBoth: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          area: {
            originAnchorId: WIZARD,
            affectedTargetIds: [HOLDER, BLESSER],
          },
          outcomes: [HOLDER, BLESSER].map((targetId) => ({
            targetId,
            succeeded: false,
            d20TestRoll: { tag: "single", naturalD20: 2 },
          })),
        },
      }
    : undefined;

const orders =
  (...damagedIds: readonly string[]): Answer =>
  (hole) => {
    if (hole.kind !== "simultaneousDamageOrder") return undefined;
    // The Wizard's player is asked, and nothing says who comes first.
    expect(hole).toMatchObject({
      actorId: WIZARD,
      damagedIds: [HOLDER, BLESSER],
    });
    return { value: { damagedIds } };
  };

/** This creature's Concentration save, with these dice listed for it. */
const saves =
  (who: string, addsDie: boolean, answer: Answer): Answer =>
  (hole) => {
    if (hole.kind !== "concentrationSavingThrow") return undefined;
    expect(hole).toMatchObject({ combatantId: who, dc: 10 });
    expect(
      JSON.stringify(hole.targetBonuses).includes("rollModifier"),
      `${who} adds a die`,
    ).toBe(addsDie);
    return answer(hole);
  };

const BURNING_HANDS = "Use Burning Hands.";

describe.each(SURFACES)("%s", (surface) => {
  it.each([
    {
      name: "the blesser first: its Bless is gone when the other saves",
      order: [BLESSER, HOLDER],
      after: [
        saves(BLESSER, false, losesConcentration),
        saves(HOLDER, false, losesConcentration),
      ],
      holderConcentrates: false,
    },
    {
      name: "the holder first: it still adds the die",
      order: [HOLDER, BLESSER],
      after: [
        saves(HOLDER, true, keepsConcentration),
        saves(BLESSER, false, losesConcentration),
      ],
      holderConcentrates: true,
    },
  ])(
    "$name",
    async ({ order, after, holderConcentrates }) => {
      await Table.openSaved(surface, async (table) => {
        await sitsDown(table, [
          { initiative: 18, hero: cleric(BLESSER) },
          { initiative: 15, hero: cleric(HOLDER) },
          { initiative: 10, hero: wizard },
        ]);
        await takes(
          table,
          "Use Bless. Level 1 Spell Slot.",
          castsAtOnly(HOLDER),
        );
        await table.endTurn();
        await takes(table, "Use Shield of Faith.", castsAt(HOLDER));
        await table.endTurn();
        await stands(table, {
          turn: WIZARD,
          [BLESSER]: { hp: 9, concentrating: true },
          [HOLDER]: { hp: 9, concentrating: true },
        });
        const questions: Json[] = [];
        // The order isn't answered yet: the server stops here.
        await expect(
          takes(table, BURNING_HANDS, burnsBoth, dice([1, 1, 1]), (hole) => {
            questions.push(hole);
            return undefined;
          }),
        ).rejects.toThrow();
        expect(questions.map(({ kind }) => kind)).toEqual([
          "simultaneousDamageOrder",
        ]);
        await stands(table, { next: "simultaneousDamageOrder" });
        const wrong = await table
          .settle(await reopensAt(table), [orders(BLESSER, BLESSER)])
          .then(
            () => "accepted",
            (error: unknown) => String(error),
          );
        expect(wrong).not.toBe("accepted");
        await stands(table, { next: "simultaneousDamageOrder" });
        await expect(
          table.settle(await reopensAt(table), [orders(...order)]),
        ).rejects.toThrow();
        // The order is given, and the server stops again before the saves.
        await stands(table, { next: "concentrationSavingThrow" });
        const [first, second] = after;
        await expect(
          table.settle(await reopensAt(table), [first!]),
        ).rejects.toThrow();
        await table.settle(await reopensAt(table), [second!]);
        await stands(table, {
          next: "acts",
          [BLESSER]: { hp: 6, concentrating: false },
          [HOLDER]: { hp: 6, concentrating: holderConcentrates },
        });
        await endsBattle(table, {
          [BLESSER]: { hp: 6 },
          [HOLDER]: { hp: 6 },
        });
      });
    },
    WHOLE_BATTLE_TIMEOUT,
  );
});

it("the tools tell the table how to order one damage", () => {
  expect(SIMULTANEOUS_DAMAGE_ORDER_INSTRUCTION).toContain("whose turn it is");
});
