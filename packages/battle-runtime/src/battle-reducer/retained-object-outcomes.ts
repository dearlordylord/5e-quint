import { optionalProperty } from "../optional-property.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import type {
  BattleInterruptFrame,
  BattleObjectOutcomeAccumulation,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import {
  appendObjectOutcomeAccumulation,
  mergeObjectOutcomeResult,
} from "./object-outcome-accumulation.ts";

/** Replace the current owner without changing its position on the stack. */
export function stateWithCurrentInterruptFrame(
  state: BattleState,
  frame: BattleInterruptFrame,
): BattleState {
  return {
    ...state,
    interruptStack: [...state.interruptStack.slice(0, -1), frame],
  };
}

/**
 * Outcomes belong to the suspended work until it completes, even when its
 * next question or Reaction is owned by a different continuation kind. A
 * question with no frame, such as a resumed move's, is owned by its subject's
 * continuation phase.
 */
export function continueWithObjectOutcomes(
  result: BattleResolutionResult,
  outcomes: BattleObjectOutcomeAccumulation | undefined,
): BattleResolutionResult {
  if (outcomes === undefined || result.tag === "invalid") return result;
  if (result.tag === "resolved")
    return mergeObjectOutcomeResult(result, outcomes);
  const frame = result.state.interruptStack.at(-1);
  if (frame === undefined && result.frontier.kind === "holes") {
    const phase = subjectContinuationPhaseFor(
      result.state,
      result.frontier.replaySubject,
    );
    return {
      ...result,
      state: {
        ...result.state,
        subjectResolutionPhase: {
          ...phase,
          ...optionalProperty(
            "objectOutcomes",
            appendObjectOutcomeAccumulation(
              outcomes,
              phase.objectOutcomes ?? {},
            ),
          ),
        },
      },
    };
  }
  /* v8 ignore start -- @preserve -- An open Reaction window is always the top frame of its state's stack. */
  if (frame === undefined) {
    throw new Error("Suspended object outcomes require a continuation owner.");
  }
  /* v8 ignore stop -- @preserve */
  const updated = frameWithEarlierObjectOutcomes(frame, outcomes);
  const state = stateWithCurrentInterruptFrame(result.state, updated);
  return { ...result, state, snapshot: snapshotBattle(state) };
}

/**
 * The result of answering a subject whose continuation phase kept outcomes:
 * they are reported once it resolves, and pass to the frame that suspends it
 * when it is interrupted again. A further question keeps them on the phase.
 */
export function continueWithPhaseObjectOutcomes(
  phase: BattleState["subjectResolutionPhase"],
  result: BattleResolutionResult,
): BattleResolutionResult {
  return phase.kind !== "subjectContinuation" ||
    (result.tag === "needsHoles" && result.state.interruptStack.length === 0)
    ? result
    : continueWithObjectOutcomes(result, phase.objectOutcomes);
}

/** Keep earlier completed work before the outcomes already retained by its next owner. */
function frameWithEarlierObjectOutcomes(
  frame: BattleInterruptFrame,
  outcomes: BattleObjectOutcomeAccumulation,
): BattleInterruptFrame {
  if (frame.kind !== "interruptCheckpoint") {
    return {
      ...frame,
      ...optionalProperty(
        "objectOutcomes",
        appendObjectOutcomeAccumulation(outcomes, frame.objectOutcomes ?? {}),
      ),
    };
  }
  const checkpoint = {
    ...frame.frame,
    ...optionalProperty(
      "objectOutcomes",
      appendObjectOutcomeAccumulation(
        outcomes,
        frame.frame.objectOutcomes ?? {},
      ),
    ),
  };
  copyInterruptCheckpointIdentity(frame.frame, checkpoint);
  return { ...frame, frame: checkpoint };
}
