import type {
  BattleAcceptedSubjectReplayEvidence,
  BattleInterruptCheckpoint,
  BattleInterruptedProcedure,
  BattleState,
} from "../battle-state-execution.ts";
import { type BattleSubject } from "../battle-subjects.ts";
type SubjectContinuationPhase = Extract<
  BattleState["subjectResolutionPhase"],
  {
    readonly kind: "subjectContinuation";
  }
>;
/** Preserve only metadata owned by this exact subject. */
export declare function subjectContinuationPhaseFor(
  state: BattleState,
  subject: BattleSubject,
): SubjectContinuationPhase;
/** Project only the accepted roll and attack witnesses owned by a phase or checkpoint. */
export declare function acceptedSubjectReplayEvidence(
  source: BattleAcceptedSubjectReplayEvidence,
): BattleAcceptedSubjectReplayEvidence;
/** Freeze the parent's accepted witnesses before a nested subject executes. */
export declare function checkpointWithAcceptedSubjectReplayEvidence<
  Checkpoint extends BattleInterruptCheckpoint,
>(state: BattleState, frame: Checkpoint): Checkpoint;
/** Restore the owner's witnesses, never a nested subject's. */
export declare function stateForSubjectContinuation(
  state: BattleState,
  continuation: BattleInterruptedProcedure,
): BattleState;
/** The actual subject owns checkpoint metadata, including specialized damage continuations. */
export declare function interruptedProcedureSubject(
  procedure: BattleInterruptedProcedure,
): BattleSubject;
export {};
