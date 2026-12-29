import { Schema } from "effect";
import type { Table } from "./damage-reaction-table.test-support.ts";

const CheckpointSchema = Schema.Struct({
  operation: Schema.Struct({
    result: Schema.Struct({
      envelope: Schema.Struct({
        checkpoint: Schema.Struct({
          combatants: Schema.Array(
            Schema.Struct({
              combatantId: Schema.String,
              tempHp: Schema.Number,
            }),
          ),
        }),
      }),
    }),
  }),
});
/** The creature's Temporary Hit Points, read from the battle. */
export const temporaryHitPointsOf = async (table: Table, id: string) =>
  Schema.decodeUnknownSync(CheckpointSchema)(
    (await table.call("read_battle_state", {})).json,
  ).operation.result.envelope.checkpoint.combatants.find(
    ({ combatantId }) => combatantId === id,
  )?.tempHp;
