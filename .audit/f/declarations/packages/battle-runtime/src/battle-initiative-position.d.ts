import { Schema } from "effect";
import type { BattleState } from "./battle-state-execution.ts";
export declare const BattleInitiativePositionSchema: Schema.Struct<{
  readonly roundReached: Schema.brand<
    Schema.brand<Schema.Number, "PositiveInteger">,
    "Round"
  >;
  readonly activeTurnActorId: Schema.brand<
    Schema.brand<Schema.Trimmed, "CreatureId">,
    "CombatantId"
  >;
}>;
export type BattleInitiativePosition =
  typeof BattleInitiativePositionSchema.Type;
/** Projects the current position in a Battle's Initiative order. */
export declare function battleInitiativePosition(
  state: Pick<BattleState, "initiative">,
): BattleInitiativePosition;
