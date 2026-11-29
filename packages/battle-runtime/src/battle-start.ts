// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.SHARED_TURN_START
import { Match, Result } from "effect";

import {
  admitBattle,
  closeInitialInitiativeSetup,
  type InitialInitiativeSetup,
} from "./battle-reducer/api-lifecycle.ts";
import { currentActorId } from "./battle-reducer/creature-state-leaves.ts";
import {
  endTurnAdvance,
  participantIsDead,
} from "./battle-reducer/turn-order-advance.ts";
import type { BattleInitializationIssue } from "./battle-initialization-issue.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import { resolveBattleRuntimeSubject } from "./battle-session-execution.ts";
import type { CombatantId } from "./identity.ts";
import type { StartBattle } from "./battle-start-protocol.ts";

export { admitBattle };

/**
 * Start a battle: admit its combatants, establish Initiative, and start the
 * first living participant's turn. If the turn needs a roll or choice, the only
 * available Act is Start Turn. Otherwise, the battle opens on ordinary Acts.
 * Initial companions are composed by the Character Battle runtime's
 * `startBattleWithCompanionRoster` before this opening turn is published.
 */
export const startBattle: StartBattle = (input) => {
  const admitted = admitBattle(input);
  return Result.isFailure(admitted)
    ? admitted
    : startBattleOpeningTurn(admitted.success);
};

/**
 * Close initial-initiative setup and start the opening turn, as
 * `startBattle` does once Initiative is final.
 */
export function finishInitialInitiativeSetup(
  setup: InitialInitiativeSetup,
): Result.Result<BattleRuntimeSession, BattleInitializationIssue> {
  return startBattleOpeningTurn(closeInitialInitiativeSetup(setup));
}

/**
 * Start the first living participant's turn once roster and Initiative are
 * final. If all participants are dead, Initiative stays at the opening slot.
 * A start that asks nothing resolves at once. A start that needs a choice or a
 * roll leaves the turn pending, so its `startTurn` Act is discovered and
 * replayed like any other subject. A battle whose opening turn has already
 * started is refused.
 */
export function startBattleOpeningTurn(
  session: BattleRuntimeSession,
): Result.Result<BattleRuntimeSession, BattleInitializationIssue> {
  if (session.state.currentTurnStart !== "pending") {
    return openingTurnStartFailure(
      currentActorId(session.state),
      "Only a battle awaiting its opening turn can start that turn.",
    );
  }
  const openingSession = battleSessionAtOpeningTurn(session);
  const actorId = currentActorId(openingSession.state);
  if (participantIsDead(openingSession.state, actorId)) {
    return Result.succeed(openingSession);
  }
  const started = resolveBattleRuntimeSubject({
    session: openingSession,
    subject: { tag: "runtimeCommand", actorId, command: "startTurn" },
    fills: [],
  });
  return Match.value(started).pipe(
    Match.discriminatorsExhaustive("tag")({
      resolved: ({ session: startedSession }) => Result.succeed(startedSession),
      needsHoles: () => Result.succeed(openingSession),
      invalid: ({ message }) => openingTurnStartFailure(actorId, message),
    }),
  );
}

function openingTurnStartFailure(combatantId: CombatantId, message: string) {
  return Result.fail({
    tag: "battleStateInitIssue" as const,
    kind: "openingTurnStartInvalid" as const,
    combatantId,
    message,
  });
}

function battleSessionAtOpeningTurn(
  session: BattleRuntimeSession,
): BattleRuntimeSession {
  const { state } = session;
  if (!participantIsDead(state, currentActorId(state))) {
    return session;
  }
  return Match.value(endTurnAdvance(state)).pipe(
    Match.discriminatorsExhaustive("tag")({
      living: ({ initiative }) =>
        battleRuntimeSessionWithState(session, { ...state, initiative }),
      noLivingParticipant: () => session,
    }),
  );
}
