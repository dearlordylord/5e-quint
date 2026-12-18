import { type BattleSubject } from "../battle-subjects.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleHandledInterruptRouteProjection,
  BattleInterruptRouteOptions,
  BattleInterruptedProcedure,
  BattleObjectOutcomeAccumulation,
  BattleReplayContinuationFrame,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
declare const admittedReplayContinuationSubject: unique symbol;
declare const replayParentContinuation: unique symbol;
export declare function handledInterruptRouteProjection(
  occurrence: BattleHandledInterruptOccurrence,
): Exclude<
  BattleHandledInterruptRouteProjection,
  {
    readonly handledInterruptOccurrence?: never;
  }
>;
export type ReplayParentContinuation = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
  readonly [replayParentContinuation]: true;
};
export declare function replayParentContinuationFor(
  input: Pick<
    ReplayParentContinuation,
    "state" | "subject" | "fills" | "objectOutcomes"
  >,
): ReplayParentContinuation;
export declare function replayParentProcedureAt(
  parent: ReplayParentContinuation,
  position: BattleStartTurnOccurrenceSequenceCheckpoint,
): Extract<
  BattleInterruptedProcedure,
  {
    readonly kind: "replay";
  }
>;
export declare function projectReplayChildResult(
  parent: ReplayParentContinuation,
  child: BattleResolutionResult,
): BattleResolutionResult;
export type AdmittedReplayContinuationSubject = {
  readonly input: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: Extract<
    BattleInterruptRouteOptions,
    {
      readonly replayingInterruptedProcedure: true;
    }
  >;
  readonly [admittedReplayContinuationSubject]: true;
};
type ResolveReplayContinuationSubject = (
  admitted: AdmittedReplayContinuationSubject,
  executionRegistry: SpellProcedureExecutionRegistry,
) => BattleResolutionResult;
export declare class ReplayContinuationExecution {
  private readonly executionRegistry;
  private readonly subjectResolver;
  private constructor();
  static fromExecutionRegistry(
    executionRegistry: SpellProcedureExecutionRegistry,
    subjectResolver: ResolveReplayContinuationSubject,
  ): ReplayContinuationExecution;
  resolveSubject(
    admitted: AdmittedReplayContinuationSubject,
  ): BattleResolutionResult;
  releaseStoredGlyph(
    input: Parameters<SpellProcedureExecutionRegistry["releaseStoredGlyph"]>[0],
  ): ReturnType<SpellProcedureExecutionRegistry["releaseStoredGlyph"]>;
}
type ReplayContinuationResolutionInput = {
  readonly state: BattleState;
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    {
      readonly kind: "replay";
    }
  >;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  readonly fills: readonly BattleFill[];
  readonly execution: ReplayContinuationExecution;
};
export declare function replayContinuationFrame(
  continuation: Extract<
    BattleInterruptedProcedure,
    {
      readonly kind: "replay";
    }
  >,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
): BattleReplayContinuationFrame;
export declare function resolveReplayContinuation(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly execution: ReplayContinuationExecution;
}): BattleResolutionResult;
/**
 * The fills a replay resumes with: the recorded fills, each roll the replay
 * asked again answered by its raw resubmission, then the submitted fills the recording doesn't
 * already hold.
 */
export declare function reconstructReplayContinuationFills(
  recordedFills: readonly BattleFill[],
  submittedFills: readonly BattleFill[],
): readonly BattleFill[];
export declare function resolveReplayContinuationFromState(
  input: ReplayContinuationResolutionInput,
): BattleResolutionResult;
export {};
