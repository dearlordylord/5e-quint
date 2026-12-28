// .references/srd-5.2.1/spells.md, "Blink", played from the casting to the end
// of the battle, with a character that the tools make: "Roll 1d6 at the end of
// each of your turns for the duration. On a roll of 4–6, you vanish from your
// current plane of existence and appear in the Ethereal Plane [...]. You return
// to the other plane at the start of your next turn and when the spell ends if
// you are on the Ethereal Plane".
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import { ETHEREAL_PHASE_INSTRUCTION } from "./battle-table-fact-instructions.ts";
import { fillBattleHoleInputSchema } from "./battle-tool-input.ts";
import {
  type CharacterWishes,
  accepted,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  attacksFrom,
  misses,
  rolls,
} from "./damage-reaction-answers.test-support.ts";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  CASTER,
  type Json,
  OGRE,
  SECOND_OGRE,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  offeredCommands,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { castsSpell } from "./impossible-spell-battle.test-support.ts";
import { dispelsEffect } from "./spell-target-answers.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CLASS = "class_sorcerer";
const SORCERER: CharacterWishes = {
  name: CASTER,
  classPath: [CLASS, CLASS, CLASS, CLASS, CLASS],
  abilityScores: { str: 8, dex: 14, con: 13, int: 12, wis: 10, cha: 15 },
  options: [
    "background_soldier",
    "species_human",
    "option_b",
    "two_and_one:cha:con",
    "blink",
    "shield",
    "dispel_magic",
  ],
};
/** One roll at the end of each of the caster's turns, for 1 minute. */
const ROLLS = [4, 3, 6, 1, 5, 2, 4, 6, 3, 5];
const NOT_THERE =
  "A creature that isn't on the battlefield can't be targeted or affected.";

const onD6 =
  (face: number): Answer =>
  ({ kind, label }) =>
    kind === "rolledDice" &&
    label === "Vanish to the Ethereal Plane on 4 or higher (1d6)"
      ? { value: [{ results: [face] }] }
      : undefined;

const endsTurn = (table: Table, ...answers: readonly Answer[]) =>
  table.act(({ label }) => label === "End Turn", answers);

/** Where the caster is while it isn't on the battlefield. */
const awayPlaceOf = (played: Played) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === CASTER,
  )?.awayFromBattlefield;

/** The ogre's Greatclub finds the Sorcerer within its reach. */
const ogreAttacks = (table: Table, roll: Answer) =>
  table.act(casts("Greatclub"), [attacksFrom(CASTER, 5), roll]);

/** The caster is there to be hit by a 16, and turns the hit away with Shield. */
async function ogreMeetsShield(table: Table) {
  const hit = await ogreAttacks(table, rolls(16));
  expect(offeredCommands(hit)).toContain("castTriggeredReactionSpell");
  const shielded = await table.react(hit, "castTriggeredReactionSpell", []);
  expect(hitPointsOf(shielded, CASTER)).toBe(hitPointsOf(hit, CASTER));
  expect(reactionIsAvailable(shielded, CASTER)).toBe(false);
}

const ogre = (combatantId: string, initiative: number) => ({
  kind: "statBlock",
  ammunitionStocks: [],
  statBlockId: "stat_block_ogre",
  combatantId,
  initiative,
  admissionSource: { kind: "encounterParticipant" },
});

/** A battle of the Sorcerer, whose Initiative is 18, and some ogres. */
async function startsBattle(
  table: Table,
  ogres: readonly ReturnType<typeof ogre>[],
): Promise<void> {
  await table.played("start_battle", {
    battleId: "battle:blink",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      {
        kind: "characterSession",
        ammunitionStocks: [],
        characterId: await createsCharacter(table, SORCERER),
        combatantId: CASTER,
        initiative: 18,
      },
      ...ogres,
    ],
  });
}

/** The Sorcerer casts Blink on its turn, before that of an Ogre. */
async function castsBlink(table: Table): Promise<void> {
  await startsBattle(table, [ogre(OGRE, 7)]);
  await table.act(castsSpell("Blink"), []);
}

const DICE_COUNT = "filled dice count does not match current phase";
const WRONG_ROLLS: readonly (readonly [unknown, string])[] = [
  [[{ results: [0] }], "Expected a value greater than or equal to 1"],
  [[{ results: [7] }], "filled die roll 7 is outside d6"],
  [[{ results: [3.5] }], "Expected an integer"],
  [[{ results: [3, 4] }], DICE_COUNT],
  [[{ results: [3] }, { results: [4] }], DICE_COUNT],
  [[{ results: [] }], DICE_COUNT],
  [[], "Missing key"],
];

/** Ends the turn up to the roll, which takes no wrong answer and no way out. */
async function insistsOnTheRoll(
  table: Table,
  surface: (typeof SURFACES)[number],
): Promise<Played> {
  let roll: Json = {};
  const asks: Answer = (hole) => {
    roll = { kind: hole.kind, holeId: hole.holeId };
    return undefined;
  };
  const endTurn = (await table.acts()).find(({ label }) => label === "End Turn")
    ?.readyCalls?.[0];
  // ChatGPT ends a turn with the act's own key, which the roll has outdated.
  const [again, refusal] =
    surface === "regular"
      ? [{ actorId: CASTER }, "BATTLE_FILLS_PENDING"]
      : [endTurn?.arguments, "BATTLE_ACT_KEY_NOT_AVAILABLE"];
  if (again === undefined) throw new Error("Expected End Turn's call.");
  await expect(endsTurn(table, asks)).rejects.toThrow("Nobody answers");
  const open = await table.played("read_battle_state", {});
  const { replaySubject } = open.operation.result.envelope.frontier;
  const answers = async (fill: Json) =>
    table.settle(await table.answer(replaySubject, fill), []);

  for (const [value, message] of WRONG_ROLLS) {
    await expect(answers({ ...roll, value })).rejects.toThrow(message);
  }
  await expect(
    answers({ ...roll, holeId: "another", value: [{ results: [4] }] }),
  ).rejects.toThrow("Battle fill does not match the current Hole frontier.");
  await expect(
    accepted(table, "cancel_battle_action", {
      expectedSelectionId: "battle-action-selection:2",
    }),
  ).rejects.toThrow("This Battle continuation cannot be cancelled");
  await expect(accepted(table, "end_turn", again)).rejects.toThrow(refusal);
  await expect(accepted(table, "end_battle", {})).rejects.toThrow(
    "Cannot end battle with pending battle fills.",
  );
  expect(await table.played("read_battle_state", {})).toEqual(open);
  return open;
}

const CharactersSchema = Schema.Struct({
  characters: Schema.Tuple([
    Schema.Struct({ spellSlots: Schema.Array(JsonSchema) }),
  ]),
});

const EndedSchema = Schema.Struct({
  leftToTable: Schema.Struct({ effects: Schema.Array(JsonSchema) }),
});

describe.each(SURFACES)("Blink played on the %s surface", (surface) => {
  const played = (name: string, game: (table: Table) => Promise<void>) =>
    it(name, () => Table.openSaved(surface, game));

  played(
    "takes the caster away and back until it ends, and the battle ends",
    async (table) => {
      await castsBlink(table);
      for (const [turn, face] of ROLLS.entries()) {
        const vanishes = face >= 4;
        const ogresTurn =
          turn === 0
            ? await table.settle(await insistsOnTheRoll(table, surface), [
                onD6(face),
              ])
            : await endsTurn(table, onD6(face));
        expect(awayPlaceOf(ogresTurn)).toBe(
          vanishes ? "etherealPlane" : undefined,
        );
        if (!vanishes) await ogreMeetsShield(table);
        expect(awayPlaceOf(await endsTurn(table))).toBeUndefined();
      }

      // The minute is over: the turn asks no roll, and the battle can end.
      await table.goesOn();
      const {
        characters: [{ spellSlots }],
      } = Schema.decodeUnknownSync(CharactersSchema)(
        await accepted(table, "list_characters", {}),
      );
      expect(spellSlots).toEqual([
        { spellLevel: 1, count: 4, expended: 4 },
        { spellLevel: 2, count: 3, expended: 0 },
        { spellLevel: 3, count: 2, expended: 1 },
      ]);
    },
  );

  played(
    "brings the caster back when the minute ends before its turn",
    async (table) => {
      // The ogre ahead of the caster starts each round.
      await startsBattle(table, [ogre(OGRE, 25), ogre(SECOND_OGRE, 7)]);
      await endsTurn(table);
      await table.act(castsSpell("Blink"), []);
      for (let turn = 1; turn < ROLLS.length; turn += 1) {
        await endsTurn(table, onD6(1));
        await endsTurn(table);
        await endsTurn(table);
      }
      expect(awayPlaceOf(await endsTurn(table, onD6(4)))).toBe("etherealPlane");
      await table.reopen();
      expect(awayPlaceOf(await endsTurn(table))).toBeUndefined();
      await ogreMeetsShield(table);
      // The caster's turn asks no roll any more.
      await endsTurn(table);
      await endsTurn(table);
      await table.goesOn();
    },
  );

  played("tells the table where the caster comes back", async (table) => {
    await castsBlink(table);
    await expect(endsTurn(table)).rejects.toThrow("Nobody answers");
    // The regular surface says it beside the fill, and ChatGPT beside the roll.
    const told =
      surface === "regular"
        ? fillBattleHoleInputSchema
        : (await table.call("read_battle_state", {})).json;
    expect(JSON.stringify(told)).toContain(ETHEREAL_PHASE_INSTRUCTION);
  });

  played(
    "keeps the caster on the Ethereal Plane out of an attack's reach",
    async (table) => {
      await castsBlink(table);
      await endsTurn(table, onD6(4));
      await expect(ogreAttacks(table, misses)).rejects.toThrow(NOT_THERE);
    },
  );

  played("ends when its caster casts Dispel Magic on it", async (table) => {
    await castsBlink(table);
    await endsTurn(table, onD6(5));
    await endsTurn(table);
    await table.act(castsSpell("Dispel Magic"), [dispelsEffect]);
    // No roll is left to answer.
    expect(awayPlaceOf(await endsTurn(table))).toBeUndefined();
    await ogreMeetsShield(table);
    await table.goesOn();
  });

  played(
    "is left to the table when the battle ends with the caster away",
    async (table) => {
      await castsBlink(table);
      await endsTurn(table, onD6(6));
      const { leftToTable } = Schema.decodeUnknownSync(EndedSchema)(
        await accepted(table, "end_battle", {}),
      );
      expect(leftToTable.effects).toMatchObject([
        { name: "Blink", on: { combatantId: CASTER }, timeLeft: "1 minute" },
      ]);
    },
  );
});

playsGoOnRecord(import.meta.filename);
