import type { BattleHoleId } from "./battle-state-execution.ts";
import { Option, Result } from "effect";
import {
  type BattleMechanicalFrontier,
  type BattleMechanicalFrontierIssue,
} from "./battle-mechanical-frontier.ts";
import { discoverBattleActs } from "./battle-act-composition.ts";
import {
  type BattleCheckpointFrontierEnvelope,
  type BattleRuntimeResolutionResult,
} from "./battle-session-execution.ts";
import {
  type BattleRuntimeSessionContinuation,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import { type CombatantId, type BattleReplayStackDepth } from "./identity.ts";
import { type InterruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";
import type {
  BattleFill,
  BattleHole,
  BattleFallingCreatureMitigationTriggerFact,
  BattleStatBlockExecutionCatalog,
} from "./battle-state-execution.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import { retainedAttackRollTableSource } from "./d20-test-circumstance.ts";
declare class BattlePendingTransactionToken {
  #private;
  private constructor();
  static create(): BattlePendingTransactionToken;
}
/**
 * Opaque runtime-owned replay transaction. Consumers can retain and pass the
 * token, but cannot construct layers or inspect a parent continuation.
 */
export type BattlePendingTransaction = BattlePendingTransactionToken;
type BattleOrdinaryTransactionHole = Exclude<
  BattleHole,
  {
    readonly kind: "interruptDecision";
  }
>;
type BattleInterruptTransactionHole = Extract<
  BattleHole,
  {
    readonly kind: "interruptDecision";
  }
>;
/**
 * A transaction owns either an ordinary Hole frontier with its pending
 * procedure, or an interrupt decision frontier. Decision layers deliberately
 * carry no ordinary pending-procedure projection.
 */
export type BattlePendingTransactionFrontier =
  | {
      readonly kind: "ordinaryHoles";
      readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryTransactionHole>;
      readonly pendingProcedure: BattlePendingProcedure;
      readonly continuation: Extract<
        BattleCheckpointFrontierEnvelope["frontier"],
        {
          readonly kind: "holes";
        }
      >["continuation"];
    }
  | {
      readonly kind: "interruptDecision";
      readonly decisionHole: BattleInterruptTransactionHole;
    };
/** The presentation projection of the transaction's current layer. */
export type BattlePendingTransactionView = {
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: BattlePendingTransactionFrontier;
};
export type BattlePendingTransactionSessionView =
  | {
      readonly tag: "valid";
      readonly view: BattlePendingTransactionView;
    }
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "transactionSessionMismatch";
    };
/**
 * The runtime-owned envelope for a transaction's current layer.  The
 * transaction remains opaque; callers receive only the envelope after the
 * runtime checks that the token belongs to this runtime and this exact
 * session.
 */
export type BattlePendingTransactionEnvelopeSessionView =
  | {
      readonly tag: "valid";
      readonly envelope: BattleCheckpointFrontierEnvelope;
    }
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "transactionSessionMismatch";
    };
export declare const BATTLE_ACTION_CANCELLATION_UNAVAILABLE_REASONS: readonly [
  "noPendingTransaction",
  "foreignTransaction",
  "transactionSessionMismatch",
  "runtimeProcedure",
  "nestedProcedure",
  "interruptDecision",
  "checkpointProgress",
  "acceptedInput",
];
export type BattleActionCancellationUnavailableReason =
  (typeof BATTLE_ACTION_CANCELLATION_UNAVAILABLE_REASONS)[number];
export type BattleActionCancellation =
  | {
      readonly kind: "available";
    }
  | {
      readonly kind: "unavailable";
      readonly reason: BattleActionCancellationUnavailableReason;
    };
export declare function battlePendingActionCancellationForSession(
  transaction: BattlePendingTransaction | null,
  session: BattleRuntimeSession,
): BattleActionCancellation;
type BattlePendingTransactionData = {
  /** The token that owns this canonical data record. */
  readonly transaction: BattlePendingTransaction;
  readonly baseSession: BattleRuntimeSession;
  /** The exact session at which this token may be consumed next. */
  readonly currentSession: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: BattlePendingTransactionFrontier;
  readonly checkpointOwnership: BattlePendingTransactionCheckpointOwnership;
  /**
   * How completion of this private layer returns to its owner. A report-ready
   * overlay is an admitted one-shot reaction: its report has already been
   * consumed while opening the overlay, so completion refreshes the parent
   * frontier instead of replaying that report. Other layers replay their
   * subject through the normal runtime resolver.
   */
  readonly completion: BattlePendingTransactionCompletion;
};
type BattlePendingTransactionCheckpointOwnership =
  | {
      readonly tag: "ordinaryFrontier";
    }
  | {
      readonly tag: "interruptFrontier";
      readonly checkpoint: InterruptCheckpointIdentity;
      readonly ancestors: readonly InterruptCheckpointIdentity[];
    };
type BattlePendingTransactionCompletion =
  | {
      /** A root report-ready layer closes without refreshing a parent. */
      readonly kind: "standaloneClose";
      readonly parent: null;
    }
  | {
      readonly kind: "replaySubject";
      readonly parent: BattlePendingTransactionData | null;
    }
  | {
      /** A report-ready overlay always refreshes its existing owner. */
      readonly kind: "refreshParentFrontier";
      readonly parent: BattlePendingTransactionData;
    };
type CreatureFallsTransactionInput = {
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
};
type PendingTransactionOperation =
  | BattleRuntimeTransactionOperation
  | ({
      readonly kind: "creatureFalls";
    } & CreatureFallsTransactionInput);
type PendingTransactionReplay<Session> = {
  readonly rootSession: Session;
  readonly operations: ReadonlyNonEmptyArray<PendingTransactionOperation>;
};
type RetainedTransactionFrontier =
  | {
      readonly kind: "spellAttackSequenceHoles";
      readonly continuation: Extract<
        BattlePendingTransactionFrontier,
        {
          readonly kind: "ordinaryHoles";
        }
      >["continuation"];
      readonly holeIds: readonly BattleHoleId[];
    }
  | {
      readonly kind: "heldChargeRoll";
      readonly holeId: BattleHoleId;
    }
  | Pick<
      Extract<
        BattlePendingTransactionFrontier,
        {
          readonly kind: "ordinaryHoles";
        }
      >,
      "kind" | "continuation"
    >
  | Pick<
      Extract<
        BattlePendingTransactionFrontier,
        {
          readonly kind: "interruptDecision";
        }
      >,
      "kind"
    >;
type RetainedTransactionLayer = {
  readonly baseSession: number;
  readonly currentSession: number;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly frontier: RetainedTransactionFrontier;
  readonly checkpointOwnership:
    | {
        readonly tag: "ordinaryFrontier";
      }
    | {
        readonly tag: "interruptFrontier";
        readonly checkpoint: number;
        readonly ancestors: readonly number[];
      };
  readonly completion:
    | {
        readonly kind: "standaloneClose";
        readonly parent: null;
      }
    | {
        readonly kind: "replaySubject";
        readonly parent: RetainedTransactionLayer | null;
      }
    | {
        readonly kind: "refreshParentFrontier";
        readonly parent: RetainedTransactionLayer;
      };
};
export type BattleRuntimeContinuation = {
  readonly sessions: readonly BattleRuntimeSessionContinuation[];
  readonly currentSession: number;
  readonly checkpointLinks: readonly {
    readonly session: number;
    readonly frame: number;
    readonly identity: number;
  }[];
  readonly attackRollTableSources: readonly NonNullable<
    ReturnType<typeof retainedAttackRollTableSource>
  >[];
} & (
  | {
      readonly pending: null;
      readonly pendingReplay: null;
    }
  | {
      readonly pending: RetainedTransactionLayer;
      readonly pendingReplay: PendingTransactionReplay<number>;
    }
);
export declare function retainBattleRuntimeContinuation(
  session: BattleRuntimeSession,
  transaction: BattlePendingTransaction | null,
): Result.Result<BattleRuntimeContinuation, string>;
export declare function restoreBattleRuntimeContinuation(
  continuation: BattleRuntimeContinuation,
  statBlockCatalog?: BattleStatBlockExecutionCatalog,
): Result.Result<
  {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
  },
  string
>;
export type BattleRuntimeTransactionOperation =
  | {
      readonly kind: "ordinarySubject";
      readonly subject: BattleSubject;
      /** Only fills submitted by this operation; prior fills stay in the transaction. */
      readonly fills: readonly BattleFill[];
    }
  | {
      readonly kind: "interruptDecision";
      readonly fill: Extract<
        BattleFill,
        {
          readonly kind: "interruptDecision";
        }
      >;
    };
export type BattleRuntimeTransactionOperationAdmissionIssue =
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "interruptRequiresPendingTransaction";
    }
  | {
      readonly tag: "interruptDecisionRequiresInterruptFrontier";
      readonly pendingSubject: BattleSubject;
    }
  | {
      readonly tag: "ordinarySubjectRequiresOrdinaryFrontier";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "repeatedReadyTrigger";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "readyTriggerOverlayRequiresInterruptFrontier";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    }
  | {
      readonly tag: "differentPendingSubject";
      readonly pendingSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    };
export type BattleRuntimeTransactionOperationAdmission =
  | {
      readonly tag: "admitted";
      readonly operation: BattleRuntimeTransactionOperation;
    }
  | {
      readonly tag: "rejected";
      readonly issue: BattleRuntimeTransactionOperationAdmissionIssue;
    };
/**
 * Admit a typed operation against the runtime-owned transaction layer. MCP and
 * other callers use this result for diagnostics; settlement repeats the same
 * pure admission before executing the operation.
 */
export declare function admitBattleRuntimeTransactionOperation(input: {
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
}): BattleRuntimeTransactionOperationAdmission;
export type BattleRuntimeTransactionDefect =
  | {
      readonly tag: "emptyActsAtSettledPoint";
    }
  | {
      readonly tag: "mechanicalFrontierProjection";
      readonly issue: BattleMechanicalFrontierIssue;
    }
  | {
      readonly tag: "unsettledInterruptStack";
      readonly depth: BattleReplayStackDepth;
    }
  | {
      readonly tag: "unsettledSubjectContinuation";
    }
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "transactionSessionMismatch";
    }
  | {
      readonly tag: "interruptFrontierMissingCheckpoint";
    }
  | {
      readonly tag: "ordinaryFrontierMissingAncestor";
      readonly frontierSubject: BattleSubject;
      readonly requestedSubject: BattleSubject;
    };
export type BattleRuntimeTransactionResult =
  | {
      readonly tag: "invalid";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        {
          readonly tag: "invalid";
        }
      >;
      readonly transaction: BattlePendingTransaction | null;
    }
  | {
      readonly tag: "needsHoles";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        {
          readonly tag: "needsHoles";
        }
      >;
      readonly transaction: BattlePendingTransaction;
      readonly frontier: BattleMechanicalFrontier;
    }
  | {
      readonly tag: "settled";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        {
          readonly tag: "resolved";
        }
      >;
      readonly session: BattleRuntimeSession;
      readonly acts: ReadonlyNonEmptyArray<
        ReturnType<typeof discoverBattleActs>[number]
      >;
    }
  | {
      readonly tag: "defect";
      readonly resolution: BattleRuntimeResolutionResult;
      readonly issue: BattleRuntimeTransactionDefect;
    };
/**
 * Return only the current replay layer. A token that did not come from this
 * runtime is rejected rather than being structurally inspected.
 */
export declare function battlePendingTransactionView(
  transaction: BattlePendingTransaction,
): Option.Option<BattlePendingTransactionView>;
/**
 * Validate and project a transaction for the exact runtime session that will
 * be stored with its next frontier. Callers cannot inspect or reconstruct
 * the transaction's parent.
 */
export declare function battlePendingTransactionViewForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
): BattlePendingTransactionSessionView;
/** Resolve operation ownership from the current layer's original replay state. */
export declare function battlePendingTransactionReplaySessionForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
):
  | {
      readonly tag: "valid";
      readonly replaySession: BattleRuntimeSession;
    }
  | {
      readonly tag: "foreignTransaction";
    }
  | {
      readonly tag: "transactionSessionMismatch";
    };
type BattlePendingTransactionPrivateReplayContext = Omit<
  BattlePendingTransactionData,
  keyof BattlePendingTransactionView | "transaction"
>;
export type BattlePendingTransactionReplayContextCompatibility =
  | {
      readonly tag: "compatible";
    }
  | {
      readonly tag: "foreignTransaction" | "transactionSessionMismatch";
      readonly side: "left" | "right";
    }
  | {
      readonly tag: "incompatible";
      readonly field:
        | keyof BattlePendingTransactionPrivateReplayContext
        | "pendingReplay";
    };
/**
 * Compare only private replay ownership after validating each token/session pair.
 * Callers must separately compare the complete public views and adapter evidence.
 * Compatibility neither transfers token authority nor establishes future equality.
 */
export declare function battlePendingTransactionReplayContextCompatibility(input: {
  readonly left: {
    readonly transaction: BattlePendingTransaction;
    readonly session: BattleRuntimeSession;
  };
  readonly right: {
    readonly transaction: BattlePendingTransaction;
    readonly session: BattleRuntimeSession;
  };
}): BattlePendingTransactionReplayContextCompatibility;
/**
 * Project the current transaction layer through the runtime-owned checkpoint
 * envelope.  Ordinary holes are retained by the opaque token rather than
 * inferred from reducer state, which intentionally has no ordinary pending
 * continuation field.  Interrupt decisions still come from the canonical
 * reducer frontier because the token does not expose authored choices.
 */
export declare function battlePendingTransactionEnvelopeForSession(
  transaction: BattlePendingTransaction,
  session: BattleRuntimeSession,
): BattlePendingTransactionEnvelopeSessionView;
export declare function settleBattleRuntimeTransaction(input: {
  readonly session: BattleRuntimeSession;
  readonly transaction: BattlePendingTransaction | null;
  readonly operation: BattleRuntimeTransactionOperation;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}): BattleRuntimeTransactionResult;
/** Settle the production Creature Falls resolution bound to its witnesses. */
export declare function settleCreatureFallsRuntimeTransaction(
  input: {
    readonly session: BattleRuntimeSession;
    readonly transaction: BattlePendingTransaction | null;
    readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
  } & CreatureFallsTransactionInput,
): BattleRuntimeTransactionResult;
export declare const PENDING_FRONTIER_RESUBMISSION_CHANGED_MESSAGE =
  "A hole asked again keeps its accepted fill; only after-roll decisions may be added to it.";
export {};
