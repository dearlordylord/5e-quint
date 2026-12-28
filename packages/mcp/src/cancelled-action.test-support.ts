import { Schema } from "effect";
import { expect } from "vitest";
import { JsonSchema } from "./damage-reaction-played.test-support.ts";
import type { Table } from "./damage-reaction-table.test-support.ts";

const AvailableCancellationSchema = Schema.Struct({
  kind: Schema.Literal("available"),
  arguments: JsonSchema,
});

/** The call that cancels the open action, on either surface. */
const CancellationSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      actionCancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  }),
  chatGptBattleOperations: Schema.optionalKey(
    Schema.Struct({
      cancellation: Schema.optionalKey(AvailableCancellationSchema),
    }),
  ),
});

/** Cancels the action whose question is open. */
export async function cancelsAction(table: Table): Promise<void> {
  const { operation, chatGptBattleOperations } = Schema.decodeUnknownSync(
    CancellationSchema,
  )((await table.call("read_battle_state", {})).json);
  const cancellation =
    operation.result.actionCancellation ??
    chatGptBattleOperations?.cancellation;
  if (cancellation === undefined) throw new Error("Nothing to cancel.");
  const { refused, text } = await table.call(
    "cancel_battle_action",
    cancellation.arguments,
  );
  expect(refused).toBe(false);
  expect(text).toContain("battleActionCancelled");
}
