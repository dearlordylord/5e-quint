import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import { needsHolesResultCommitsState } from "./needs-holes-result.ts";

/**
 * A subject's result with what always follows from the state it commits. A
 * result that commits no state is left as it is.
 */
export function resultWithCommittedState(
  resolvedFrom: BattleState,
  result: BattleResolutionResult,
  stateAfter: (state: BattleState) => BattleState,
): BattleResolutionResult {
  if (
    result.tag === "invalid" ||
    (result.tag === "needsHoles" &&
      !needsHolesResultCommitsState(resolvedFrom, result))
  )
    return result;
  const state = stateAfter(result.state);
  return state === result.state
    ? result
    : { ...result, state, snapshot: snapshotBattle(state) };
}
