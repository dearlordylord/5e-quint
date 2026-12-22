import {
  battleResolutionResultCommitsState,
  type BattleResolutionResult,
  type BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";

/**
 * A subject's result with what always follows from the state it commits. A
 * result that commits no state is left as it is.
 */
export function resultWithCommittedState(
  result: BattleResolutionResult,
  stateAfter: (state: BattleState) => BattleState,
): BattleResolutionResult {
  if (result.tag === "invalid" || !battleResolutionResultCommitsState(result))
    return result;
  const state = stateAfter(result.state);
  return state === result.state
    ? result
    : { ...result, state, snapshot: snapshotBattle(state) };
}
