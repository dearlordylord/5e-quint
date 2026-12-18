import type { BattleInterruptCheckpoint } from "../battle-state-execution.ts";
/**
 * Runtime-only identity for one logical interrupt checkpoint. The identity is
 * deliberately not part of BattleState: reducer snapshots remain serializable
 * while runtime transaction layers can still distinguish exact checkpoints.
 */
export type InterruptCheckpointIdentity = object;
export declare function interruptCheckpointIdentity(
  frame: BattleInterruptCheckpoint,
): InterruptCheckpointIdentity;
/** Preserve logical checkpoint identity when a reducer transition copies a frame. */
export declare function copyInterruptCheckpointIdentity(
  source: BattleInterruptCheckpoint,
  target: BattleInterruptCheckpoint,
): void;
export declare function restoreInterruptCheckpointIdentity(
  frame: BattleInterruptCheckpoint,
  identity: InterruptCheckpointIdentity,
): void;
