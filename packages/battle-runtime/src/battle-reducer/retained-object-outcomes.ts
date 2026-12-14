import { optionalProperty } from "../optional-property.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import type {
  BattleInterruptFrame,
  BattleObjectOutcomeAccumulation,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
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
 * next question or Reaction is owned by a different continuation kind.
 */
export function continueWithObjectOutcomes(
  result: BattleResolutionResult,
  outcomes: BattleObjectOutcomeAccumulation | undefined,
): BattleResolutionResult {
  if (outcomes === undefined || result.tag === "invalid") return result;
  if (result.tag === "resolved")
    return mergeObjectOutcomeResult(result, outcomes);
  const frame = result.state.interruptStack.at(-1);
  /* v8 ignore start -- @preserve -- A suspended post-interrupt procedure must retain a durable owner before its completed outputs can be carried forward. */
  if (frame === undefined) {
    throw new Error("Suspended object outcomes require a continuation owner.");
  }
  /* v8 ignore stop -- @preserve */
  const updated: BattleInterruptFrame =
    frame.kind === "interruptCheckpoint"
      ? {
          ...frame,
          frame: {
            ...frame.frame,
            ...optionalProperty(
              "objectOutcomes",
              appendObjectOutcomeAccumulation(
                outcomes,
                frame.frame.objectOutcomes ?? {},
              ),
            ),
          },
        }
      : {
          ...frame,
          ...optionalProperty(
            "objectOutcomes",
            appendObjectOutcomeAccumulation(
              outcomes,
              frame.objectOutcomes ?? {},
            ),
          ),
        };
  if (
    frame.kind === "interruptCheckpoint" &&
    updated.kind === "interruptCheckpoint"
  ) {
    copyInterruptCheckpointIdentity(frame.frame, updated.frame);
  }
  const state = stateWithCurrentInterruptFrame(result.state, updated);
  return { ...result, state, snapshot: snapshotBattle(state) };
}
