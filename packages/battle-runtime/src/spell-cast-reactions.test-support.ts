import { Result } from "effect";
import {
  restoreBattleRuntimeContinuation,
  retainBattleRuntimeContinuation,
  settleBattleRuntimeTransaction,
  type BattleRuntimeTransactionOperation,
  type BattleRuntimeTransactionResult,
} from "./battle-runtime-transaction.ts";
import {
  battleFrontierInterruptDecisionForState,
  interruptDecisionFill,
} from "./battle-runtime.test-support.ts";
import type {
  BattleFill,
  BattleHole,
  BattleInterruptDecision,
  BattleRuntimeSession,
  BattleState,
  BattleSubject,
  CombatantId,
} from "./index.ts";

export type PendingCast = Pick<
  Extract<BattleRuntimeTransactionResult, { readonly tag: "needsHoles" }>,
  "transaction"
> & { readonly session: BattleRuntimeSession };

type InterruptDecisionHole = Extract<
  BattleHole,
  { readonly kind: "interruptDecision" }
>;

/** More questions than a test's cast asks, so a repeated window ends the test. */
const QUESTION_LIMIT = 24;

/**
 * Casts a spell through battle transactions, one answer at a time, and decides
 * each Reaction window on the way. A spell cast in a window asks `answer` too.
 * `reopen` can save and restore the battle
 * before each answer.
 */
export function castThroughReactions({
  session,
  subject,
  firstFills = [],
  answer,
  decide = (responderId) => ({ kind: "decline", responderId }),
  reopen = (pending) => pending,
}: {
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  /** Fills the cast starts with, before it asks for any. */
  readonly firstFills?: readonly BattleFill[];
  readonly answer: (hole: BattleHole) => BattleFill;
  readonly decide?: (
    responderId: CombatantId,
    state: BattleState,
  ) => BattleInterruptDecision;
  readonly reopen?: (pending: PendingCast) => PendingCast;
}) {
  const windows: CombatantId[] = [];
  let latest: BattleRuntimeTransactionResult = settleBattleRuntimeTransaction({
    session,
    transaction: null,
    operation: { kind: "ordinarySubject", subject, fills: firstFills },
  });
  for (
    let asked = 0;
    latest.tag === "needsHoles" && asked < QUESTION_LIMIT;
    asked++
  ) {
    const { frontier } = latest.resolution.envelope;
    const pending = reopen({
      session: latest.resolution.session,
      transaction: latest.transaction,
    });
    const decideWindow = (hole: InterruptDecisionHole) => {
      const [responderId] = hole.eligibleResponders;
      if (responderId === undefined) throw new Error("Expected a responder.");
      windows.push(responderId);
      return interruptDecisionFill(
        hole,
        decide(responderId, pending.session.state),
      );
    };
    const operation: BattleRuntimeTransactionOperation =
      frontier.kind === "interruptDecision"
        ? {
            kind: "interruptDecision",
            fill: decideWindow(frontier.decisionHole),
          }
        : {
            kind: "ordinarySubject",
            subject: frontier.replaySubject,
            fills: [answer(frontier.holes[0])],
          };
    latest = settleBattleRuntimeTransaction({ ...pending, operation });
  }
  if (latest.tag === "invalid") throw new Error(latest.resolution.message);
  return {
    outcome: latest.tag,
    windows,
    state: latest.resolution.session.state,
  };
}

/** Casts the responder's one Reaction spell that takes no fills, such as Shield. */
export function castReactionSpell(
  responderId: CombatantId,
  state: BattleState,
): BattleInterruptDecision {
  const subject = battleFrontierInterruptDecisionForState(state)
    ?.choices.flatMap((choice) =>
      choice.kind === "nestedProcedure" ? [choice.subject] : [],
    )
    .find((candidate) => candidate.command === "castTriggeredReactionSpell");
  if (subject?.command !== "castTriggeredReactionSpell")
    throw new Error("Expected a Reaction spell.");
  return {
    kind: "resolve",
    responderId,
    choice: {
      kind: "castTriggeredReactionSpell",
      procedureRef: subject.procedureRef,
      fills: [],
    },
  };
}

/** Told of each save and load, for measuring them. */
export const reopenListener: {
  current?: (event: {
    readonly saved: SavedCast;
    readonly asked: number;
    readonly reopened: number;
  }) => void;
} = {};

/** The pending battle after a host saved and restored it. */
export function reopenedCast(pending: PendingCast): PendingCast {
  const asked = performance.now();
  const saved = savedCast(pending);
  const restored = restoredCast(saved);
  const listener = reopenListener.current;
  if (listener !== undefined) {
    listener({ saved, asked, reopened: performance.now() });
    // The listener's own work is not the next answer's.
    lastReopened.at = performance.now();
  }
  return restored;
}
export const lastReopened = { at: 0 };

export type SavedCast = Parameters<typeof restoreBattleRuntimeContinuation>[0];

export function savedCast(pending: PendingCast): SavedCast {
  const retained = retainBattleRuntimeContinuation(
    pending.session,
    pending.transaction,
  );
  if (Result.isFailure(retained)) throw new Error(retained.failure);
  return structuredClone(retained.success);
}

export function restoredCast(saved: SavedCast): PendingCast {
  const result = restoreBattleRuntimeContinuation(saved);
  if (Result.isFailure(result)) throw new Error(result.failure);
  const { session, transaction } = result.success;
  if (transaction === null) throw new Error("Expected the cast's transaction.");
  return { session, transaction };
}
