import type {
  AdmittedBattleResolutionInput,
  BattleResolutionResult,
} from "../battle-state-execution.ts";
import { currentInterruptCheckpoint } from "./battle-snapshot.ts";
import {
  battleReducerRouteHolesForResolution,
  discoverBattleActsRoute,
} from "./reducer-route-builders.ts";
import type { BattleReducerRouteEvent } from "./reducer-route-protocol.ts";
import { reactionSpellRouteSubjectForInterruptFrame } from "./reaction-spell-routes.ts";

/** Whether the battle waits on a question an action asked after a window. */
export function waitsAfterWindow(
  state: AdmittedBattleResolutionInput["state"],
): boolean {
  const kind = state.interruptStack.at(-1)?.kind;
  return kind === "replayContinuation" || kind === "actionJournal";
}

export function interruptStackResumeDiscoveryRouteForResolution(
  input: AdmittedBattleResolutionInput,
  result: BattleResolutionResult,
): BattleReducerRouteEvent | undefined {
  if (result.tag !== "needsHoles") {
    return undefined;
  }
  const holes = battleReducerRouteHolesForResolution(result);
  const discoversInterruptDecision = holes.includes("interruptDecision");
  const discoversReplayContinuationHole =
    waitsAfterWindow(input.state) &&
    holes.includes("rolledDice");
  if (!discoversInterruptDecision && !discoversReplayContinuationHole) {
    return undefined;
  }

  const frame = currentInterruptCheckpoint(result.state);
  const reactionSpellSubject =
    discoversInterruptDecision && frame !== null
      ? reactionSpellRouteSubjectForInterruptFrame(result.state, frame)
      : undefined;
  return discoverBattleActsRoute(
    reactionSpellSubject ?? "interruptStackResume",
    holes,
    "battleInterruptStack",
  );
}
