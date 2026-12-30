// The tool errors for an operation that the stored battle transaction refuses.
import {
  type BattleRuntimeTransactionOperationAdmissionIssue,
  type BattleSubject,
} from "@dnd/battle-runtime";
import { Match } from "effect";

import type { ToolError } from "./schema-codec.ts";
import { errorContent } from "./tool-content.ts";

export type BattleTransactionOperationContext = "fill" | "resolve";

export function battleRuntimeTransactionAdmissionError(input: {
  readonly context: BattleTransactionOperationContext;
  readonly issue: BattleRuntimeTransactionOperationAdmissionIssue;
  readonly requestedSubject: BattleSubject;
}): ToolError {
  return Match.value(input.issue).pipe(
    Match.when({ tag: "foreignTransaction" }, (issue) =>
      errorContent("The stored battle transaction is invalid.", {
        code: "BATTLE_TRANSACTION_DEFECT",
        issue,
      }),
    ),
    Match.when({ tag: "interruptRequiresPendingTransaction" }, () =>
      errorContent("Battle act is not currently available.", {
        code: "BATTLE_ACT_NOT_AVAILABLE",
        subject: input.requestedSubject,
      }),
    ),
    Match.when({ tag: "interruptDecisionRequiresInterruptFrontier" }, (issue) =>
      battleRuntimeTransactionPendingAdmissionError(
        input.context,
        issue.pendingSubject,
        "The pending battle transaction requires ordinary hole fills.",
        input.requestedSubject,
      ),
    ),
    Match.when({ tag: "ordinarySubjectRequiresOrdinaryFrontier" }, (issue) =>
      battleRuntimeTransactionPendingAdmissionError(
        input.context,
        issue.pendingSubject,
        "The pending interrupt decision requires an interrupt-decision fill.",
        issue.requestedSubject,
      ),
    ),
    Match.when({ tag: "repeatedReadyTrigger" }, (issue) =>
      battleRuntimeTransactionPendingAdmissionError(
        input.context,
        issue.pendingSubject,
        "The Ready trigger report is already pending.",
        input.requestedSubject,
      ),
    ),
    Match.when(
      { tag: "readyTriggerOverlayRequiresInterruptFrontier" },
      (issue) =>
        battleRuntimeTransactionSubjectAdmissionError(
          input.context,
          issue.pendingSubject,
          issue.requestedSubject,
        ),
    ),
    Match.when({ tag: "differentPendingSubject" }, (issue) =>
      battleRuntimeTransactionSubjectAdmissionError(
        input.context,
        issue.pendingSubject,
        issue.requestedSubject,
      ),
    ),
    Match.exhaustive,
  );
}

function battleRuntimeTransactionPendingAdmissionError(
  context: BattleTransactionOperationContext,
  pendingSubject: BattleSubject,
  fillMessage: string,
  requestedSubject: BattleSubject,
): ToolError {
  return Match.value(context).pipe(
    Match.when("fill", () =>
      errorContent(fillMessage, {
        code: "BATTLE_FILLS_PENDING",
        pendingSubject,
      }),
    ),
    Match.when("resolve", () =>
      errorContent("Cannot resolve another act with pending fills.", {
        code: "BATTLE_FILLS_PENDING",
        pendingSubject,
        requestedSubject,
      }),
    ),
    Match.exhaustive,
  );
}

function battleRuntimeTransactionSubjectAdmissionError(
  context: BattleTransactionOperationContext,
  pendingSubject: BattleSubject,
  requestedSubject: BattleSubject,
): ToolError {
  return Match.value(context).pipe(
    Match.when("fill", () =>
      errorContent("A different battle subject has pending fills.", {
        code: "BATTLE_FILL_SUBJECT_MISMATCH",
        pendingSubject,
        requestedSubject,
      }),
    ),
    Match.when("resolve", () =>
      errorContent("Cannot resolve another act with pending fills.", {
        code: "BATTLE_FILLS_PENDING",
        pendingSubject,
        requestedSubject,
      }),
    ),
    Match.exhaustive,
  );
}
