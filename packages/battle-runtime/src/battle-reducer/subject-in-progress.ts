import type { BattleState } from "../battle-state-execution.ts";

/** A subject that has begun, or a Reaction to it, goes on before an owed roll. */
export function subjectIsInProgress(state: BattleState): boolean {
  return (
    state.interruptStack.length > 0 ||
    state.subjectResolutionPhase.kind === "subjectContinuation"
  );
}
