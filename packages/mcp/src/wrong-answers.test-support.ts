// A host that answers a question wrongly, in each way it can.
import { expect } from "vitest";
import {
  type Answer,
  casts,
  type Table,
} from "./damage-reaction-table.test-support.ts";

/** Wrong answers, and what the tools say to each. */
export type WrongAnswers = readonly [
  readonly [Answer, string],
  ...(readonly (readonly [Answer, string])[]),
];

/** Each answer is refused, and the act's question stays open for the next one. */
export async function refusesEach(
  table: Table,
  act: string,
  wrongs: WrongAnswers,
) {
  // The regular tools open the question only with a first answer.
  const [[first, message]] = wrongs;
  await expect(table.act(casts(act), [first])).rejects.toThrow(message);
  const open = await table.played("read_battle_state", {});
  for (const [wrong, refusal] of wrongs) {
    await expect(table.settle(open, [wrong])).rejects.toThrow(refusal);
  }
  return open;
}
