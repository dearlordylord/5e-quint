// SRD 5.2.1 spells.md:1062-1066, Command: "Approach. The target moves toward
// you by the shortest and most direct route, ending its turn if it moves within
// 5 feet of you." "Flee. The target spends its turn moving away from you by the
// fastest available means." spells.md:838, Blindness/Deafness: "At the end of
// each of its turns, the target repeats the save, ending the spell on itself on
// a success."
// The tools make a Cleric and a Fighter. The Cleric blinds an Ogre and then
// commands it. On the way the Ogre provokes an Opportunity Attack, which is
// declined, missed, or hits. The game is saved and opened again at the
// Ogre's end-of-turn save, and the save ends its turn.
import { Schema } from "effect";
import { describe, expect, it } from "vitest";
import {
  type CharacterWishes,
  createsCharacter,
} from "./character-over-tools.test-support.ts";
import {
  declines,
  failsSave,
  hits,
  misses,
  rollsTwos,
} from "./damage-reaction-answers.test-support.ts";
import type { Played } from "./damage-reaction-played.test-support.ts";
import {
  type Answer,
  type Json,
  SURFACES,
  Table,
  casts,
  hitPointsOf,
  ifAsked,
  reactionIsAvailable,
} from "./damage-reaction-table.test-support.ts";
import { followsOrder, touches } from "./nowhere-to-go-battle.test-support.ts";
import { playsGoOnRecord } from "./table-plays.test-support.ts";

const CLERIC = "cleric";
const FIGHTER = "fighter";
const OGRE = "ogre";

const levels = (id: string, level: number): CharacterWishes["classPath"] => [
  id,
  ...Array<string>(level - 1).fill(id),
];

async function startsBattle(table: Table) {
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
  const { refused, text } = await table.call("start_battle", {
    battleId: "battle:command-move-end-turn-save",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants: [
      character(cleric, CLERIC, 20),
      {
        kind: "statBlock",
        statBlockId: "stat_block_ogre",
        combatantId: OGRE,
        initiative: 15,
        ammunitionStocks: [],
        admissionSource: { kind: "encounterParticipant" },
      },
      character(fighter, FIGHTER, 10),
    ],
  });
  if (refused) throw new Error(text);
}

/** Blindness, not Deafness. */
const blinds: Answer = (hole) =>
  hole.kind === "conditionChoice" ? { value: "blinded" } : undefined;

const orders =
  (order: "approach" | "flee"): Answer =>
  (hole) =>
    hole.kind === "compelledBehaviorOptionChoice"
      ? { value: order }
      : touches(OGRE)(hole);

const savesAgainstBlindness: Answer = (hole) =>
  hole.kind === "savingThrowOutcome"
    ? {
        value: {
          outcomes: [
            {
              targetId: OGRE,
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
const ogreOf = (played: Played | Json) =>
  stateOf(played).checkpoint.combatants.find(
    ({ combatantId }) => combatantId === OGRE,
  );

type Order = {
  readonly order: "approach" | "flee";
  readonly reactor: string;
  readonly feet: number;
};

/** The Ogre's speed is 40 feet. */
const ORDERS: readonly Order[] = [
  { order: "flee", reactor: CLERIC, feet: 40 },
  { order: "approach", reactor: FIGHTER, feet: 10 },
];
const REACTIONS = {
  declined: undefined,
  missed: [misses],
  hits: [hits, ifAsked(declines), rollsTwos],
} as const;
const CASES = ORDERS.flatMap((order) =>
  (["declined", "missed", "hits"] as const).map((reaction) => ({
    ...order,
    reaction,
  })),
);

/** Commands the blinded Ogre, and plays its turn to the Opportunity Attack. */
async function provokes(table: Table, { order, reactor, feet }: Order) {
  await startsBattle(table);
  await table.act(labelled("Blindness/Deafness"), [
    touches(OGRE),
    blinds,
    failsSave(OGRE),
  ]);
  await table.endTurn();
  await table.act(labelled("End Turn"), [failsSave(OGRE)]);
  await table.endTurn();
  await table.act(labelled("Command"), [orders(order), failsSave(OGRE)]);
  await table.endTurn();
  return table.act(casts(order === "flee" ? "Flee" : "Approach"), [
    followsOrder(feet, [{ reactorId: reactor, distanceFeet: 5 }]),
  ]);
}

describe.each(SURFACES)("Command's move on the %s surface", (surface) => {
  it.each(CASES)(
    "$order, with the Opportunity Attack $reaction: the saved game takes the end-of-turn save",
    { timeout: 300_000 },
    async (played) => {
      await Table.openSaved(surface, async (table) => {
        const offered = await provokes(table, played);
        // The Reaction in the middle; the Ogre goes on to its End Turn.
        const attack = REACTIONS[played.reaction];
        if (attack === undefined) {
          await table.declinesFor(offered, played.reactor);
        } else {
          await expect(
            table.react(offered, "opportunityAttack", attack),
          ).rejects.toThrow("Nobody answers");
        }

        await table.reopen();
        const asked = await table.played("read_battle_state", {});
        expect(stateOf(asked).frontier.holes).toEqual([
          expect.objectContaining({ kind: "savingThrowOutcome" }),
        ]);
        expect(reactionIsAvailable(asked, played.reactor)).toBe(
          played.reaction === "declined",
        );
        // stat_block_ogre has 68 Hit Points.
        const unhurt = hitPointsOf(asked, OGRE) === 68;
        expect(unhurt).toBe(played.reaction !== "hits");
        const ended = await table.settle(asked, [savesAgainstBlindness]);
        expect(stateOf(ended).checkpoint.currentActorId).toBe(FIGHTER);
        // The attack hurt it once, and the save ended its Blindness.
        expect(hitPointsOf(ended, OGRE)).toBe(hitPointsOf(asked, OGRE));
        expect(ogreOf(ended)?.conditions).toEqual([]);
        await table.goesOn();
      });
    },
  );
});

playsGoOnRecord(import.meta.filename);
