import { Result } from "effect";
import {
  type ElapsedTimeTicks,
  type PositiveElapsedTimeTicks,
} from "@dnd/shared/elapsed-time";
import type { DieRollResult } from "@dnd/shared/types";
export declare const STABLE_RECOVERY_ROLL_DICE_EXPR: {
  readonly dice: 1;
  readonly dieSize: 4;
};
export type StableRecovery =
  | {
      readonly kind: "regains1HpAfter1d4Hours";
      readonly elapsedBeforeRecoveryRoll: ElapsedTimeTicks;
    }
  | {
      readonly kind: "regains1HpAfter";
      readonly remaining: PositiveElapsedTimeTicks;
    };
type UnsampledStableRecovery = Extract<
  StableRecovery,
  {
    readonly kind: "regains1HpAfter1d4Hours";
  }
>;
type SampledStableRecovery = Extract<
  StableRecovery,
  {
    readonly kind: "regains1HpAfter";
  }
>;
export type StableRecoveryAdvanceInput =
  | {
      readonly recovery: SampledStableRecovery;
      readonly ticks: ElapsedTimeTicks;
    }
  | {
      readonly recovery: UnsampledStableRecovery;
      readonly ticks: ElapsedTimeTicks;
    };
export type StableRecoveryRollInput = {
  readonly recovery: UnsampledStableRecovery;
  readonly ticks: ElapsedTimeTicks;
  readonly roll: DieRollResult;
};
export type StableRecoveryAdvanceResult =
  | {
      readonly tag: "stable";
      readonly recovery: StableRecovery;
      readonly elapsedTicks: ElapsedTimeTicks;
    }
  | {
      readonly tag: "recovered";
      readonly elapsedTicks: ElapsedTimeTicks;
    }
  | {
      readonly tag: "needsStableRecoveryRoll";
      readonly elapsedTicks: ElapsedTimeTicks;
      readonly remainingTicks: PositiveElapsedTimeTicks;
    };
export type StableRecoveryIssue = {
  readonly tag: "stableRecoveryIssue";
  readonly message: string;
};
export declare function advanceStableRecovery(
  input: StableRecoveryAdvanceInput,
): Result.Result<StableRecoveryAdvanceResult, StableRecoveryIssue>;
export declare function advanceStableRecoveryWithRoll(
  input: StableRecoveryRollInput,
): Result.Result<StableRecoveryAdvanceResult, StableRecoveryIssue>;
export {};
