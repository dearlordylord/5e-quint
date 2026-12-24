import { Result } from "effect";
import { describe, expect, test } from "vitest";
import {
  battlePendingActionCancellationForSession,
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  attackInitialTargetHole,
  attackRollFill,
  attackRollHoleAfterTarget,
  battleId,
  battleRuntimeContextForStateForTest,
  characterSeed,
  combatantId,
  cuttingWordsAttackOnlyUnit,
  cuttingWordsResource,
  fighterAttackSubject,
  fighterId,
  findAct,
  goblinAttacksReactionModifierCharacter,
  goblinScimitarHitReactionSetup,
  goblinId,
  interruptDecisionFill,
  startBattleSessionRight,
  statBlockCreatureInit,
  targetFill,
} from "./battle-runtime.test-support.ts";
import { battleRuntimeSessionForTest } from "./battle-runtime-session.test-support.ts";
import type { BattleFill } from "./battle-state-execution.ts";

function pending(result: BattleRuntimeTransactionResult) {
  if (result.tag !== "needsHoles")
    throw new Error(
      `Expected pending action, got ${result.tag}${result.tag === "invalid" ? ": " + result.resolution.message : ""}`,
    );
  return result;
}

function savedAndRestored({
  resolution,
  transaction,
}: ReturnType<typeof pending>) {
  const saved = retainBattleRuntimeContinuation(
    resolution.session,
    transaction,
  );
  if (Result.isFailure(saved)) throw new Error(saved.failure);
  const restored = restoreBattleRuntimeContinuation(
    structuredClone(saved.success),
  );
  if (Result.isFailure(restored)) throw new Error(restored.failure);
  return restored.success;
}

function selectAttack() {
  const session = startBattleSessionRight({
    battleId: battleId("synthetic-cancel-runtime"),
    combatants: [
      characterSeed({ initiative: 20 }),
      statBlockCreatureInit({ initiative: 10 }),
    ],
  });
  const subject = fighterAttackSubject(session.state);
  const selection = pending(
    settleBattleRuntimeTransaction({
      session,
      transaction: null,
      operation: { kind: "ordinarySubject", subject, fills: [] },
    }),
  );
  return { session, subject, selection };
}

describe("Battle pending action cancellation safety", () => {
  test("offers cancellation only for the owning action", () => {
    const { session, selection } = selectAttack();
    const other = selectAttack();
    expect(
      battlePendingActionCancellationForSession(selection.transaction, session),
    ).toEqual({ kind: "available" });
    expect(battlePendingActionCancellationForSession(null, session)).toEqual({
      kind: "unavailable",
      reason: "noPendingTransaction",
    });
    expect(
      battlePendingActionCancellationForSession(
        structuredClone(selection.transaction),
        session,
      ),
    ).toEqual({ kind: "unavailable", reason: "foreignTransaction" });
    expect(
      battlePendingActionCancellationForSession(
        selection.transaction,
        other.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "transactionSessionMismatch" });
  });

  test("offers cancellation after a chosen target and refuses it after the attack roll", () => {
    const { session, subject, selection } = selectAttack();
    const target = attackInitialTargetHole(session.state, subject);
    const answer = (
      transaction: typeof selection.transaction,
      fill: BattleFill,
    ) =>
      pending(
        settleBattleRuntimeTransaction({
          session,
          transaction,
          operation: { kind: "ordinarySubject", subject, fills: [fill] },
        }),
      );
    const aimed = answer(selection.transaction, targetFill(target, goblinId));
    expect(aimed.resolution.session).toBe(session);
    expect(
      battlePendingActionCancellationForSession(aimed.transaction, session),
    ).toEqual({ kind: "available" });
    const restored = savedAndRestored(aimed);
    expect(
      battlePendingActionCancellationForSession(
        restored.transaction,
        restored.session,
      ),
    ).toEqual({ kind: "available" });
    expect(restored.session.state).toEqual(session.state);

    const rolled = answer(
      aimed.transaction,
      attackRollFill(attackRollHoleAfterTarget(session.state, target), {
        total: 20,
        naturalD20: 15,
      }),
    );
    expect(rolled.resolution.session).toBe(session);
    expect(
      battlePendingActionCancellationForSession(rolled.transaction, session),
    ).toEqual({ kind: "unavailable", reason: "acceptedOutcome" });
  });

  test("offers cancellation for a move its player chose", () => {
    const { session } = selectAttack();
    const move = findAct(session, {
      tag: "runtimeCommand",
      command: "move",
      actorId: fighterId,
    });
    const selection = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: move.subject,
          fills: [],
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(selection.transaction, session),
    ).toEqual({ kind: "available" });
  });

  test("keeps turn-boundary continuations outside selection cancellation", () => {
    const session = startBattleSessionRight({
      battleId: battleId("synthetic-cancel-turn-boundary"),
      combatants: [
        characterSeed({ initiative: 20 }),
        characterSeed({
          combatantId: combatantId("synthetic-dying-fighter"),
          displayName: "Synthetic Dying Fighter",
          initiative: 10,
          currentHp: 0,
          attack: null,
        }),
      ],
    });
    const deathSave = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: {
            tag: "runtimeCommand",
            actorId: fighterId,
            command: "endTurn",
          },
          fills: [],
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        deathSave.transaction,
        deathSave.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "runtimeProcedure" });
  });

  test("refuses an interrupt and the resumed committed checkpoint", () => {
    const unit = cuttingWordsAttackOnlyUnit();
    const state = goblinAttacksReactionModifierCharacter({
      unit,
      className: "bard",
      level: 3,
      unitId: unit.id,
      resources: [cuttingWordsResource({ unit })],
    });
    const setup = goblinScimitarHitReactionSetup(state);
    const session = battleRuntimeSessionForTest({
      state,
      context: battleRuntimeContextForStateForTest(state),
    });
    const outer = pending(
      settleBattleRuntimeTransaction({
        session,
        transaction: null,
        operation: {
          kind: "ordinarySubject",
          subject: setup.subject,
          fills: setup.prefixFills,
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        outer.transaction,
        outer.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "interruptDecision" });
    const frontier = outer.resolution.envelope.frontier;
    if (frontier.kind !== "interruptDecision")
      throw new Error("Expected reaction frontier");
    const declined = pending(
      settleBattleRuntimeTransaction({
        session: outer.resolution.session,
        transaction: outer.transaction,
        operation: {
          kind: "interruptDecision",
          fill: interruptDecisionFill(frontier.decisionHole, {
            kind: "decline",
            responderId: fighterId,
          }),
        },
      }),
    );
    expect(
      battlePendingActionCancellationForSession(
        declined.transaction,
        declined.resolution.session,
      ),
    ).toEqual({ kind: "unavailable", reason: "checkpointProgress" });
  });
});
