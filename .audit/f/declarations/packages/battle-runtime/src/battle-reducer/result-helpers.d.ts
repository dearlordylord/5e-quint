import {
  type BattleInvalidReasonCode,
  type BattleResolutionResult,
  type BattleState,
} from "../battle-state-execution.ts";
export declare function invalidResult(
  state: BattleState,
  reason: BattleInvalidReasonCode,
  message: string,
): Extract<
  BattleResolutionResult,
  {
    readonly tag: "invalid";
  }
>;
export declare function resolvedResult(state: BattleState): Extract<
  BattleResolutionResult,
  {
    readonly tag: "resolved";
  }
>;
export declare function resolutionFromStateResult(
  result:
    | {
        readonly tag: "resolved";
        readonly state: BattleState;
      }
    | Extract<
        BattleResolutionResult,
        {
          readonly tag: "invalid";
        }
      >,
): BattleResolutionResult;
