// What a host reads about the battle that is under way.
import type { Played } from "./damage-reaction-played.test-support.ts";
import type { Table } from "./damage-reaction-table.test-support.ts";

/**
 * Everything the host can read about the battle. The keys of the acts are new
 * after each selection.
 */
export async function stateOf(table: Table): Promise<unknown> {
  const { text } = await table.call("read_battle_state", {});
  return JSON.parse(text.replaceAll(/"act:[0-9a-f]{32}"/gu, '"act"'));
}

/** Whether the creature is concentrating on something. */
export const isConcentrating = (played: Played, id: string) =>
  played.operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId: candidate }) => candidate === id,
  )?.concentrating;
