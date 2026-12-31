import { Option, Schema } from "effect";
import { describe, expect, it, vi } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import { failsSave } from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
} from "./damage-reaction-table.test-support.ts";
import { touches } from "./nowhere-to-go-battle.test-support.ts";
import {
  betweenBattles,
  instanceIdOf,
} from "./magic-items-between-battles.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CLERIC = "cleric";
const FIGHTER = "fighter";
const OGRE = "ogre";

const levels = (id: string, level: number): CharacterWishes["classPath"] => [
  id,
  ...Array<string>(level - 1).fill(id),
];

async function startsBattle(table: Table, surface: (typeof SURFACES)[number]) {
  const cleric = await createsCharacter(table, {
    name: CLERIC,
    classPath: levels("class_cleric", 3),
    abilityScores: { str: 13, dex: 10, con: 14, int: 8, wis: 15, cha: 12 },
    options: [
      "background_acolyte",
      "species_human",
      "two_and_one:wis:con",
      "command",
      "blindness_deafness",
    ],
  });
  const fighter = await createsCharacter(table, {
    name: FIGHTER,
    classPath: ["class_fighter"],
    abilityScores: { str: 15, dex: 13, con: 14, int: 8, wis: 12, cha: 10 },
    options: ["background_soldier", "species_human", "two_and_one:str:con"],
  });
  const character = (
    characterId: string,
    name: string,
    initiative: number,
  ) => ({
    kind: "characterSession",
    characterId,
    combatantId: name,
    initiative,
    ammunitionStocks: [],
  });
  const items = betweenBattles(surface, table);
  const item = await items.gives(FIGHTER, {
    kind: "itemInstance",
    unitId: "potion_of_healing",
  });
  await items.equips(FIGHTER, {
    weapon: null,
    shield: null,
    heldItem: { instanceId: instanceIdOf(item), hand: "left" },
  });
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:command-drop-end-turn-save",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(cleric, CLERIC, 20),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 10,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      character(fighter, FIGHTER, 15),
    ],
  });
  if (refused) throw new Error(text);
}

/** Blindness, not Deafness. */
const blinds: Answer = (hole) =>
  hole.kind === "conditionChoice" ? { value: "blinded" } : undefined;

const orders =
  (order: "drop"): Answer =>
  (hole) =>
    hole.kind === "compelledBehaviorOptionChoice"
      ? { value: order }
      : touches(FIGHTER)(hole);

const savesAgainstBlindness: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          outcomes: [
            {
              targetId: FIGHTER,
              succeeded: true,
              d20TestRoll: { tag: "single", naturalD20: 18 },
            },
          ],
        },
      }
    : undefined;

const labelled = (label: string) => (act: { readonly label: string }) =>
  act.label === label;

const StateSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          currentActorId: Schema.String,
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              conditions: Schema.Array(Schema.String),
            }),
          ),
        }),
        frontier: Schema.Struct({
          kind: Schema.String,
          holes: Schema.optionalKey(
            Schema.Array(Schema.Struct({ kind: Schema.String })),
          ),
        }),
      }),
    }),
  }),
});
const stateOf = (played: Played | Json) =>
  Schema.decodeUnknownSync(StateSchema)(played).operation.result.envelope;
const targetOf = (played: Played | Json) =>
  stateOf(played).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === FIGHTER,
  );

const DroppedSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      result: Schema.optionalKey(
        Schema.Struct({
          tag: Schema.String,
          droppedObjects: Schema.optionalKey(
            Schema.Array(
              Schema.Struct({
                kind: Schema.String,
                actorId: Schema.String,
                objectId: Schema.String,
              }),
            ),
          ),
        }),
      ),
    }),
  }),
});

describe.each(SURFACES)("Command Drop on the %s surface", (surface) => {
  it(
    "drops the held copy once through the saved End Turn",
    { timeout: 300_000 },
    async () => {
      await Table.openSaved(surface, async (table) => {
        await startsBattle(table, surface);
        await table.act(labelled("Blindness/Deafness"), [
          touches(FIGHTER),
          blinds,
          failsSave(FIGHTER),
        ]);
        await table.endTurn();
        await table.act(labelled("End Turn"), [failsSave(FIGHTER)]);
        await table.endTurn();
        await table.act(labelled("Command"), [
          orders("drop"),
          failsSave(FIGHTER),
        ]);
        await table.endTurn();
        const calls = vi.spyOn(table, "call");
        let droppedObjectId: unknown;
        const dropAtFeet: Answer = (hole) => {
          if (hole.kind !== "compelledDropPosition") return undefined;
          expect(hole.actorId).toBe(FIGHTER);
          expect(hole.objectId).toBeTypeOf("string");
          droppedObjectId = hole.objectId;
          return { value: { positionId: "fighter-space" } };
        };
        await expect(table.act(casts("Drop"), [dropAtFeet])).rejects.toThrow(
          "Nobody answers",
        );
        await table.reopen();
        const asked = await table.played("read_battle_state", {});
        expect(stateOf(asked).frontier.holes).toEqual([
          expect.objectContaining({ kind: "savingThrowOutcome" }),
        ]);
        expect(stateOf(asked).checkpoint.currentActorId).toBe(FIGHTER);
        const ended = await table.settle(asked, [savesAgainstBlindness]);
        expect(stateOf(ended).checkpoint.currentActorId).toBe(OGRE);
        expect(targetOf(ended)?.conditions).toEqual([]);
        const replies = await Promise.all(
          calls.mock.results.map(({ value }) => value),
        );
        const drops = replies.flatMap(({ json }) => {
          const decoded = Schema.decodeUnknownOption(DroppedSchema)(json);
          return Option.isSome(decoded)
            ? (decoded.value.operation.result.result?.droppedObjects ?? [])
            : [];
        });
        expect(drops).toEqual([
          expect.objectContaining({
            kind: "objectDropped",
            actorId: FIGHTER,
            objectId: droppedObjectId,
          }),
        ]);
        await table.goesOn();
        calls.mockRestore();
      });
    },
  );
});
playsGoOnRecord(import.meta.filename);
