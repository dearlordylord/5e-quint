import { Result } from "effect";
import {
  admitBattle,
  type InitialInitiativeSetup,
} from "./battle-reducer/api-lifecycle.ts";
import type { BattleInitializationIssue } from "./battle-initialization-issue.ts";
import { type BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { StartBattle } from "./battle-start-protocol.ts";
export { admitBattle };
/**
 * Start a battle: admit its combatants, establish Initiative, and start the
 * first living participant's turn. If the turn needs a roll or choice, the only
 * available Act is Start Turn. Otherwise, the battle opens on ordinary Acts.
 * Initial companions are composed by the Character Battle runtime's
 * `startBattleWithCompanionRoster` before this opening turn is published.
 */
export declare const startBattle: StartBattle;
/**
 * Close initial-initiative setup and start the opening turn, as
 * `startBattle` does once Initiative is final.
 */
export declare function finishInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): Result.Result<BattleRuntimeSession, BattleInitializationIssue>;
/**
 * Start the first living participant's turn once roster and Initiative are
 * final. If all participants are dead, Initiative stays at the opening slot.
 * A start that asks nothing resolves at once. A start that needs a choice or a
 * roll leaves the turn pending, so its `startTurn` Act is discovered and
 * replayed like any other subject. A battle whose opening turn has already
 * started is refused.
 */
export declare function startBattleOpeningTurn(
  session: BattleRuntimeSession,
): Result.Result<BattleRuntimeSession, BattleInitializationIssue>;
