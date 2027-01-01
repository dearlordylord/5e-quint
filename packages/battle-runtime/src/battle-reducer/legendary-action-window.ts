// RAW-COVERAGE: runtime-owner RAW-STAT-BLOCK-LEGENDARY-ACTION-LIFECYCLE-001
// UNIT-PROFILE-COVERAGE: runtime-owner stat-block.legendary-action-lifecycle
// KERNEL-COVERAGE: runtime-owner BATTLE.STAT_BLOCK.LEGENDARY_ACTION_LIFECYCLE
import type { BattleSubject } from "../battle-subjects.ts";
import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import {
  closeLegendaryActionWindow,
  consumeLegendaryActionWindow,
  isLegendaryAttackSubject,
  normalizeEarlyEndedOngoingFeatures,
} from "./creature-state-execution.ts";

export function consumeOrCloseLegendaryActionWindow(
  subject: BattleSubject,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag !== "resolved") return result;
  const normalized = normalizeEarlyEndedOngoingFeatures(result.state);
  // Each starts the next turn, after which a Legendary Action can follow the last.
  if (
    subject.tag === "runtimeCommand" &&
    (subject.command === "endTurn" || subject.command === "startTurn")
  ) {
    return resultWithState(result, normalized);
  }
  // While a turn waits to start, the window is that of the turn that passed, as when
  // this act dropped a familiar to 0 Hit Points on the familiar's own turn.
  if (normalized.currentTurnStart !== "started")
    return resultWithState(result, normalized);
  return resultWithState(
    result,
    isLegendaryAttackSubject(normalized, subject)
      ? consumeLegendaryActionWindow(normalized)
      : closeLegendaryActionWindow(normalized),
  );
}

function resultWithState(
  result: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  state: BattleState,
): BattleResolutionResult {
  return state === result.state
    ? result
    : { ...result, state, snapshot: snapshotBattle(state) };
}
