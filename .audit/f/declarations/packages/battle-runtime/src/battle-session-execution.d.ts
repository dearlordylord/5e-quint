import type { BattleReducerRouteEvents } from "./battle-reducer/reducer-route-protocol.ts";
import { type BattleRuntimeSession } from "./battle-runtime-context.ts";
import type { CombatantId } from "./identity.ts";
import { type BattleSubject } from "./battle-subjects.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleActDiscoveryCandidate,
  BattleFill,
  BattleFallingCreatureMitigationTriggerFact,
  BattleOrdinaryHole,
  BattleHandledInterruptOccurrence,
  BattleInterruptDecisionFrontier,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleMarkedSecondaryOutcome,
  BattleSnapshot,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import type { BattleStatBlockExecutionCatalog } from "./battle-state-execution.ts";
import {
  type BattleD20TestCircumstanceRequest,
  type D20TestResolutionId,
  type TableD20TestCircumstanceDecision,
  type TableD20TestCircumstanceDecisionAdmissionIssue,
} from "./d20-test-circumstance.ts";
export type BattleRuntimeResolutionInput = {
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: BattleResolutionInput["fills"];
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
};
type ResolvedBattleResult = Extract<
  BattleResolutionResult,
  {
    readonly tag: "resolved";
  }
>;
export type BattleCheckpointFrontierEnvelope = {
  readonly checkpoint: BattleSnapshot;
  readonly frontier:
    | {
        readonly kind: "acts";
        readonly acts: readonly BattleActDiscoveryCandidate[];
      }
    | {
        readonly kind: "holes";
        readonly replaySubject: BattleSubject;
        readonly holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>;
        readonly pendingProcedure: BattlePendingProcedure;
        readonly continuation:
          | {
              readonly kind: "ordinaryReplay";
            }
          | {
              readonly kind: "runtimeOwnedInterrupt";
            };
      }
    | BattleInterruptDecisionFrontier;
};
type BattleActsFrontier = Extract<
  BattleCheckpointFrontierEnvelope["frontier"],
  {
    readonly kind: "acts";
  }
>;
export type BattleResolvedCheckpointFrontierEnvelope = Omit<
  BattleCheckpointFrontierEnvelope,
  "frontier"
> & {
  readonly frontier: BattleActsFrontier | BattleInterruptDecisionFrontier;
};
type BattleHolesFrontier = Extract<
  BattleCheckpointFrontierEnvelope["frontier"],
  {
    readonly kind: "holes";
  }
>;
type BattleNeedsHolesEnvelope = Omit<
  BattleCheckpointFrontierEnvelope,
  "frontier"
> & {
  readonly frontier: BattleHolesFrontier | BattleInterruptDecisionFrontier;
};
export type BattleRuntimeResolutionResult =
  | {
      readonly tag: "resolved";
      readonly session: BattleRuntimeSession;
      readonly envelope: BattleResolvedCheckpointFrontierEnvelope;
      readonly markedSecondaryOutcome?: BattleMarkedSecondaryOutcome;
      readonly routeEvents?: BattleReducerRouteEvents;
      readonly fallLanding?: ResolvedBattleResult["fallLanding"];
      readonly objectDamages?: ResolvedBattleResult["objectDamages"];
      readonly objectIgnitions?: ResolvedBattleResult["objectIgnitions"];
      readonly droppedObjects?: ResolvedBattleResult["droppedObjects"];
      readonly shovePushes?: ResolvedBattleResult["shovePushes"];
      readonly teleports?: ResolvedBattleResult["teleports"];
      readonly movements?: ResolvedBattleResult["movements"];
    }
  | {
      readonly tag: "needsHoles";
      readonly session: BattleRuntimeSession;
      readonly envelope: BattleNeedsHolesEnvelope;
      readonly markedSecondaryOutcome?: BattleMarkedSecondaryOutcome;
      readonly routeEvents?: BattleReducerRouteEvents;
    }
  | {
      readonly tag: "invalid";
      readonly session: BattleRuntimeSession;
      readonly reason: Extract<
        BattleResolutionResult,
        {
          readonly tag: "invalid";
        }
      >["reason"];
      readonly message: string;
      readonly envelope: BattleCheckpointFrontierEnvelope;
      readonly routeEvents?: BattleReducerRouteEvents;
    };
/**
 * Read the single runtime-owned checkpoint/frontier envelope for the current
 * state.  Consumers must use this boundary instead of projecting reducer
 * state fields independently.
 */
export declare function currentBattleCheckpointFrontierEnvelope(
  session: BattleRuntimeSession,
): BattleCheckpointFrontierEnvelope;
/** Project the runtime-owned checkpoint and continuation frontier from state. */
export declare function battleCheckpointFrontierEnvelope(
  state: BattleState,
): BattleCheckpointFrontierEnvelope;
export declare function battleFrontierHoles(
  envelope: BattleCheckpointFrontierEnvelope,
): BattleHolesFrontier | null;
export declare function battleFrontierInterruptDecision(
  envelope: BattleCheckpointFrontierEnvelope,
): BattleInterruptDecisionFrontier | null;
/** Read interrupt choices from a live reducer state through its public frontier. */
export declare function battleFrontierInterruptDecisionForState(
  state: BattleState,
): BattleInterruptDecisionFrontier | null;
export type BattleRuntimeTableD20TestResolutionResult =
  | Extract<
      BattleRuntimeResolutionResult,
      {
        readonly tag: "resolved";
      }
    >
  | (Extract<
      BattleRuntimeResolutionResult,
      {
        readonly tag: "needsHoles";
      }
    > & {
      readonly d20TestCircumstanceRequests: readonly BattleD20TestCircumstanceRequest[];
    })
  | (Extract<
      BattleRuntimeResolutionResult,
      {
        readonly tag: "invalid";
      }
    > &
      (
        | {
            readonly tableD20TestCircumstanceDecisionIssue: TableD20TestCircumstanceDecisionAdmissionIssue;
          }
        | {
            readonly tableD20TestCircumstanceDecisionIssue?: never;
          }
      ));
export declare function resolveBattleRuntimeSubject(
  input: BattleRuntimeResolutionInput,
): BattleRuntimeResolutionResult;
/** Resolve the accepted prefix and new fills owned by a transaction layer. */
export declare function resolveBattleRuntimeSubjectForReplay(input: {
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: BattleResolutionInput["fills"];
  readonly handledInterruptOccurrence?: BattleHandledInterruptOccurrence;
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
}): BattleRuntimeResolutionResult;
export declare function resolveBattleRuntimeSubjectWithTableD20TestCircumstances(
  input: BattleRuntimeResolutionInput & {
    readonly d20TestResolutionId: D20TestResolutionId;
    readonly tableD20TestCircumstanceDecisions: readonly TableD20TestCircumstanceDecision[];
  },
): BattleRuntimeTableD20TestResolutionResult;
export declare function resolveBattleRuntimeInterrupt(input: {
  readonly session: BattleRuntimeSession;
  readonly fill: Extract<
    BattleFill,
    {
      readonly kind: "interruptDecision";
    }
  >;
}): BattleRuntimeResolutionResult;
export declare function endBattleRuntimeTurn(input: {
  readonly session: BattleRuntimeSession;
  readonly actorId: CombatantId;
  readonly fills?: readonly BattleFill[];
}): BattleRuntimeResolutionResult;
type BattleRuntimeTurnD20TestResolutionInput = {
  readonly session: BattleRuntimeSession;
  readonly actorId: CombatantId;
  readonly fills: readonly BattleFill[];
  readonly d20TestResolutionId: D20TestResolutionId;
  readonly tableD20TestCircumstanceDecisions: readonly TableD20TestCircumstanceDecision[];
};
export declare function endBattleRuntimeTurnWithTableD20TestCircumstances(
  input: BattleRuntimeTurnD20TestResolutionInput,
): BattleRuntimeTableD20TestResolutionResult;
export declare function openCreatureFallsRuntimeInterruptWindow(input: {
  readonly session: BattleRuntimeSession;
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
}): BattleRuntimeResolutionResult;
export declare function resolveBattleSubject({
  state,
  subject,
  fills,
}: Omit<BattleResolutionInput, "battleBlindsight">): BattleResolutionResult;
export {};
