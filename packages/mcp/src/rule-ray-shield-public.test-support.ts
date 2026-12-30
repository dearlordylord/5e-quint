// A public game in which a readied Ray of Frost is released at a Fighter while
// another Wizard casts a Ray at the same Fighter. Each step starts from what
// the server says now, so another process can take the next one.
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
  BattlePresentedCheckpointFrontierEnvelopeSchema,
  combatantId,
} from "@dnd/battle-runtime";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { Schema } from "effect";
import {
  accepted,
  createsCharacter,
  type CharacterWishes,
} from "./character-over-tools.test-support.ts";
import { castsAt } from "./damage-reaction-answers.test-support.ts";
import {
  TakesReactionSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import type { Table } from "./damage-reaction-table.test-support.ts";
import type { Surface } from "./surface-connection.test-support.ts";
import {
  FIGHTER,
  WIZARD_A,
  WIZARD_B,
  dice,
  envelope,
  question,
  rayRoll,
  rayWizard,
  reply,
} from "./two-core-rays-public.test-support.ts";

const rayAtFighter = castsAt(FIGHTER, undefined, { distanceFeet: 30 });
const RELEASE = "releaseReadiedSpell";
export const SHIELD = "castTriggeredReactionSpell";

/** A Sage's Magic Initiate gives this Fighter one free Shield and no slot. */
const shieldFighter: CharacterWishes = {
  name: FIGHTER,
  classPath: ["class_fighter"],
  abilityScores: { str: 15, dex: 10, con: 14, int: 13, wis: 12, cha: 8 },
  options: [
    "background_sage",
    "species_human",
    "feat_savage_attacker",
    "two_and_one:int:con",
    "option_c",
    "option_b",
    "weapon_longsword",
    "defense",
    "shield",
  ],
};

const EnvelopeSchema = Schema.Struct({
  envelope: BattlePresentedCheckpointFrontierEnvelopeSchema,
});

/** What the table sees of the fight now. */
export async function look(table: Table) {
  const { frontier, checkpoint } = Schema.decodeUnknownSync(EnvelopeSchema)(
    await accepted(table, "read_battle_state", {}),
  ).envelope;
  const fighter = checkpoint.combatants.find(
    (one) => one.combatantId === combatantId(FIGHTER),
  );
  assert(fighter);
  return {
    turn: checkpoint.currentActorId,
    asks:
      frontier.kind === "holes"
        ? frontier.holes.map(({ kind }) => kind).join()
        : frontier.kind === "interruptDecision"
          ? frontier.decisionHole.trigger
          : frontier.kind,
    offers:
      frontier.kind === "interruptDecision"
        ? frontier.choices.flatMap(({ choice }) =>
            "subject" in choice ? [choice.subject.command] : [choice.kind],
          )
        : [],
    armorClass: Number(fighter.armorClass),
    hp: Number(fighter.hp),
    reaction: fighter.reactionAvailable,
  };
}

/** Everybody is ready, and Wizard A holds a Ray for the next spell. */
export async function startFight(table: Table) {
  const initialCombatants = [];
  for (const wishes of [
    { ...rayWizard, name: WIZARD_A },
    { ...rayWizard, name: WIZARD_B },
    shieldFighter,
  ])
    initialCombatants.push({
      kind: "characterSession",
      characterId: await createsCharacter(table, wishes, "replies"),
      combatantId: wishes.name,
      initiative: 20 - initialCombatants.length * 5,
      ammunitionStocks: [],
    });
  await table.played("start_battle", {
    battleId: "battle:rule-ray-shield-public",
    initiativeMode: "direct",
    companionAdmissions: [],
    initialCombatants,
  });
  await table.act(
    ({ summary }) => summary === "Ready Ray of Frost for a spell cast.",
    [],
  );
  await table.endTurn();
}

const now = (table: Table) => table.played("read_battle_state", {});

/** This creature takes the Reaction of this kind that it is offered now. */
async function takes(
  table: Table,
  surface: Surface,
  responderId: string,
  kind: string,
) {
  const offered = await now(table);
  const { decisionHole, choices, replaySubject } = envelope(offered).frontier;
  const subject = choices
    ?.map(({ choice }) => choice?.subject)
    .find((one) => one?.command === kind);
  assert(decisionHole && subject, `${kind} is not offered`);
  const ready = offered.chatGptBattleOperations?.readyCalls?.find(
    ({ arguments: args }) =>
      Schema.is(TakesReactionSchema)(args) &&
      args.fill.value.choice.kind === kind,
  );
  if (surface === "chatgpt") {
    assert(ready, `No call for ${kind}`);
    return table.played(ready.tool, ready.arguments);
  }
  // A new process has no other subject to name. The refusal names the right one.
  return table.answer(replaySubject ?? subject, {
    kind: "interruptDecision",
    holeId: decisionHole.holeId,
    value: {
      kind: "resolve",
      responderId,
      choice: { kind, procedureRef: subject.procedureRef, fills: [] },
    },
  });
}

/** The attack roll that is asked now comes to this total. */
async function rollsTotal(table: Table, total: number) {
  const asked = await now(table);
  const { attackBonus } = question(asked, "attackRoll");
  assert(typeof attackBonus === "number");
  return reply(table, asked, "attackRoll", (hole) =>
    rayRoll(hole, total - attackBonus),
  );
}

const useRay = ({ summary }: { readonly summary: string }) =>
  summary === "Use Ray of Frost.";

/** One input each. `ac` is the Fighter's Armor Class before anything. */
export const steps = {
  castTurnRay: (table: Table) => table.act(useRay, [rayAtFighter]),
  releaseHeldRay: (table: Table, surface: Surface) =>
    takes(table, surface, WIZARD_A, RELEASE),
  async aimHeldRay(table: Table) {
    return reply(table, await now(table), "targetChoice", rayAtFighter);
  },
  heldRayComesTo: (total: number) => (table: Table) => rollsTotal(table, total),
  castShield: (table: Table, surface: Surface) =>
    takes(table, surface, FIGHTER, SHIELD),
  turnRayComesTo: (total: number) => (table: Table) => rollsTotal(table, total),
  /** A whole native Ray, up to its damage of 1 if it hits. */
  castRayComingTo: (total: number) => (table: Table) =>
    table.act(useRay, [
      rayAtFighter,
      (hole) => {
        if (hole.kind !== "attackRoll") return undefined;
        assert(typeof hole.attackBonus === "number");
        return rayRoll(hole, total - hole.attackBonus);
      },
      ({ kind }) => (kind === "rolledDice" ? dice([1]) : undefined),
    ]),
  endTurn: (table: Table) => table.endTurn(),
} as const;
export type Step = (table: Table, surface: Surface) => Promise<Played | void>;

/** A server of its own process. `absent` has no implementation for the Ray. */
export async function connectRuleRayProcess(
  surface: Surface,
  path: string,
  has: "installed" | "absent",
) {
  const client = new Client({ name: "rule-ray", version: "1" });
  const transport = new StdioClientTransport({
    command: process.execPath,
    args: [
      "--import",
      "tsx",
      fileURLToPath(
        new URL("./rule-ray-shield-process.test-worker.ts", import.meta.url),
      ),
      has,
      path,
      surface,
    ],
    cwd: fileURLToPath(new URL("../", import.meta.url)),
  });
  await client.connect(transport, { timeout: 90_000 });
  const { pid } = transport;
  assert(pid !== null);
  return { client, pid };
}
