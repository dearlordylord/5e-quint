import {
  battlePendingActionCancellationForSession,
  type BattleActionCancellationUnavailableReason,
  type BattlePendingTransaction,
  type BattleRuntimeSession,
} from "@dnd/battle-runtime";
import { Match, Result, Schema } from "effect";
import {
  BattleActionSelectionIdSchema,
  type BattleActionSelectionId,
} from "./battle-action-selection-id.ts";
import type { McpBattleStateTransitionIssue } from "./session-store-types.ts";

export type McpPendingBattleSelection = {
  readonly transaction: BattlePendingTransaction;
  readonly selectionId: BattleActionSelectionId;
};

export type McpBattleActionCancellationIssue =
  | McpBattleStateTransitionIssue
  | {
      readonly tag: "battleActionCancellationUnavailable";
      readonly reason:
        | BattleActionCancellationUnavailableReason
        | "staleSelection";
    };

function selectionIdForOrdinal(ordinal: bigint): BattleActionSelectionId {
  return Schema.decodeUnknownSync(BattleActionSelectionIdSchema)(
    `battle-action-selection:${ordinal}`,
  );
}

/** The number of the act that the id names, among those begun at this table. */
export const selectionNumber = (selectionId: BattleActionSelectionId): string =>
  selectionId.slice(selectionId.lastIndexOf(":") + 1);

export function selectionOrdinalOwnsId(
  ordinal: bigint,
  selectionId: BattleActionSelectionId,
): boolean {
  return ordinal > 0n && selectionIdForOrdinal(ordinal) === selectionId;
}

export type BattleActionSelectionContinuation = {
  readonly selection: McpPendingBattleSelection | null;
  readonly ordinal: bigint;
};

export function createBattleActionSelectionStore(
  continuation: BattleActionSelectionContinuation = {
    selection: null,
    ordinal: 0n,
  },
) {
  let selection = continuation.selection;
  let ordinal = continuation.ordinal;
  return {
    retainContinuation(): BattleActionSelectionContinuation {
      return { selection, ordinal };
    },
    get nextSelectionId(): BattleActionSelectionId {
      return selectionIdForOrdinal(ordinal + 1n);
    },
    get selection() {
      return selection;
    },
    get transaction() {
      return selection?.transaction ?? null;
    },
    clear(): void {
      selection = null;
    },
    /** An act that the answer to its first question finished has a number too. */
    settleWithAnswer(
      commitSession: () => Result.Result<void, McpBattleStateTransitionIssue>,
    ): Result.Result<void, McpBattleStateTransitionIssue> {
      const begun = selection !== null;
      const committed = commitSession();
      if (Result.isSuccess(committed) && !begun) ordinal += 1n;
      return committed;
    },
    commitContinuation(
      transaction: BattlePendingTransaction,
      commitSession: () => Result.Result<void, McpBattleStateTransitionIssue>,
    ): Result.Result<void, McpBattleStateTransitionIssue> {
      const previous = selection;
      const committed = commitSession();
      if (Result.isFailure(committed)) return committed;
      if (previous === null) ordinal += 1n;
      const selectionId =
        previous?.selectionId ?? selectionIdForOrdinal(ordinal);
      selection = { transaction, selectionId };
      return Result.succeed(undefined);
    },
    cancel(
      expectedSession: BattleRuntimeSession,
      expectedTransaction: BattlePendingTransaction | null,
      expectedSelectionId: BattleActionSelectionId,
    ): Result.Result<void, McpBattleActionCancellationIssue> {
      if ((selection?.transaction ?? null) !== expectedTransaction)
        return Result.fail({
          tag: "battleStateSessionChanged",
          battleId: expectedSession.state.battleId,
        });
      if (selection !== null && selection.selectionId !== expectedSelectionId)
        return Result.fail({
          tag: "battleActionCancellationUnavailable",
          reason: "staleSelection",
        });
      return Match.value(
        battlePendingActionCancellationForSession(
          expectedTransaction,
          expectedSession,
        ),
      ).pipe(
        Match.when({ kind: "unavailable" }, ({ reason }) =>
          Result.fail({
            tag: "battleActionCancellationUnavailable" as const,
            reason,
          }),
        ),
        Match.when({ kind: "available" }, () => {
          selection = null;
          return Result.succeed(undefined);
        }),
        Match.exhaustive,
      );
    },
  };
}
