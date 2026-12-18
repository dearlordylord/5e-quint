import { Result } from "effect";
import { type BattleRuntimeSession } from "./battle-runtime-context.ts";
import type {
  BattleResolutionResult,
  BattleStateInitIssue,
} from "./battle-state-execution.ts";
import {
  type CompanionBattleAdmissionInput,
  type SpawnedCompanionCastInput,
} from "./companion-lifecycle.ts";
type WithoutBattleState<Input> = Input extends unknown
  ? Omit<Input, "state">
  : never;
export declare function admitCompanionToBattleRuntime(
  input: WithoutBattleState<CompanionBattleAdmissionInput> & {
    readonly session: BattleRuntimeSession;
  },
): Result.Result<BattleRuntimeSession, BattleStateInitIssue>;
export type RetainedCompanionRuntimeCastResult =
  | {
      readonly tag: "resolved";
      readonly session: BattleRuntimeSession;
      readonly snapshot: Extract<
        BattleResolutionResult,
        {
          readonly tag: "resolved";
        }
      >["snapshot"];
    }
  | {
      readonly tag: "invalid";
      readonly session: BattleRuntimeSession;
      readonly reason: Extract<
        BattleResolutionResult,
        {
          readonly tag: "invalid";
        }
      >["reason"];
      readonly message: string;
      readonly snapshot: Extract<
        BattleResolutionResult,
        {
          readonly tag: "invalid";
        }
      >["snapshot"];
    };
export declare function castRetainedSpawnedCompanionRuntime(
  input: WithoutBattleState<SpawnedCompanionCastInput> & {
    readonly session: BattleRuntimeSession;
  },
): RetainedCompanionRuntimeCastResult;
export {};
