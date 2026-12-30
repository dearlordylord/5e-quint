import type {
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import * as cast from "./spells-resolve.ts";

export function resolveSpellAct(
  ...act: Parameters<typeof cast.resolveSpellAct>
): BattleResolutionResult {
  return questionAskedOf(act[0].state, cast.resolveSpellAct(...act));
}

export function resolveBonusActionSpellAct(
  ...act: Parameters<typeof cast.resolveBonusActionSpellAct>
): BattleResolutionResult {
  return questionAskedOf(act[0].state, cast.resolveBonusActionSpellAct(...act));
}

export function resolveBonusActionDashSpellAct(
  ...act: Parameters<typeof cast.resolveBonusActionDashSpellAct>
): BattleResolutionResult {
  return questionAskedOf(
    act[0].state,
    cast.resolveBonusActionDashSpellAct(...act),
  );
}

/**
 * What a casting asks before it is paid for is only a question, asked of the
 * battle as it was. When the start of the casting ends a Fly, the fall that
 * follows the casting is already on the stack, and would make a checkpoint of
 * that question that nothing but the fall can answer.
 */
function questionAskedOf(
  battle: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  return result.tag === "needsHoles" &&
    result.frontier.kind === "holes" &&
    result.checkpointBoundary === undefined &&
    battle.interruptStack.length === 0 &&
    result.state.interruptStack.length > 0 &&
    result.state.interruptStack.every(
      ({ kind }) => kind === "grantedFlightEndFallCleanup",
    )
    ? { ...result, state: battle, snapshot: snapshotBattle(battle) }
    : result;
}
