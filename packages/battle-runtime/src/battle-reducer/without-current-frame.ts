import type { BattleState } from "../battle-state-execution.ts";

/** The battle once the last frame of its interrupt stack is done with. */
export function withoutCurrentFrame(state: BattleState): BattleState {
  return { ...state, interruptStack: state.interruptStack.slice(0, -1) };
}
