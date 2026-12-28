// What a host reads about the battle that is under way, and how it calls off
// an act whose question is open.
import { Schema } from "effect";
import { expect } from "vitest";
import {
  JsonSchema,
  type Played,
} from "./damage-reaction-played.test-support.ts";
import type { Table } from "./damage-reaction-table.test-support.ts";

/**
 * Everything the host can read about the battle. The keys of the acts are new
 * after each selection.
 */
export async function stateOf(table: Table): Promise<unknown> {
  const { text } = await table.call("read_battle_state", {});
  return JSON.parse(text.replaceAll(/"act:[0-9a-f]{32}"/gu, '"act"'));
}

const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.Struct({
        tool: Schema.Literal("cancel_battle_action"),
        arguments: JsonSchema,
      }),
    }),
  }),
});

/** The table calls off the act whose question is open. */
export async function callsOff(table: Table): Promise<void> {
  const { json } = await table.call("read_battle_state", {});
  const { tool, arguments: args } =
    Schema.decodeUnknownSync(CancellationSchema)(json).operation.result
      .actionCancellation;
  const { refused, text } = await table.call(tool, args);
  expect(refused, text).toBe(false);
}

/** Whether the creature is concentrating on something. */
export const isConcentrating = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.concentrating;
