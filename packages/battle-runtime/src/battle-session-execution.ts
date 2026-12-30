import { MoveDamageRoute } from "./move-damage-deployment.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.DAMAGE.HEROIC_INSPIRATION_WEAPON_DAMAGE_DIE
import { resultAfterEmanationAuraSuppressionLapses } from "./battle-reducer/emanation-aura-lapse.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import {
  bindCorePause,
  coreControl,
  isDeferredCoreReturn,
  withoutCoreControl,
  type BoundCorePause,
  type CoreWaitBinding,
  type CoreAttackHitReturn,
  type NativeCoreReturn,
} from "./battle-core-wait.ts";
import { invalidResult } from "./battle-reducer/result-helpers.ts";
import { heldChargeActivationSubmissionIssue } from "./battle-reducer/held-item-charge-activation.ts";
import { battleObserverSensesForContext } from "./creature-perception-communication.ts";
import type { BattleObserverSenses } from "./battle-reducer/observer-sight.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.SHARED_TURN_START
import { afterWalkOf } from "./battle-reducer/after-walk.ts";
import { goesAnotherWay } from "./battle-reducer/another-way.ts";
import {
  asksOfPausedWalk,
  resolveMoveAfterMovement,
} from "./battle-reducer/movement-procedures.ts";
import { resolveD20TestRerollFills } from "./battle-reducer/d20-test-reroll-fills.ts";
import { isD20TestOutcome } from "./battle-reducer/d20-test-rolls-that-stand.ts";
import { retainAcceptedHeroicInspirationDamageReroll } from "./battle-reducer/heroic-inspiration-weapon-damage.ts";
import { needsHolesResultCommitsState } from "./battle-reducer/needs-holes-result.ts";
import { continueWithPhaseObjectOutcomes } from "./battle-reducer/retained-object-outcomes.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.MOVEMENT.FRONTIER_AND_RESOURCE_SPEND
// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.TABLE_CIRCUMSTANCE_DECISION
import { optionalProperty } from "./optional-property.ts";
import { Match, Result } from "effect";
import type { BattleReducerRouteEvents } from "./battle-reducer/reducer-route-protocol.ts";
import { battleReducerRouteForResolution } from "./battle-reducer/reducer-route.ts";
import {
  completeRoutedBattleSubject,
  discoverBattleActCandidates,
  endTurn,
  openCreatureFallsInterruptWindow,
  resolveRoutedBattleSubject,
  resolveAdmittedCompanionReappearanceSubject,
  resolveBattleInterruptForRuntimeSession,
  snapshotBattle,
} from "./battle-execution-composition.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import {
  battleRuntimeSessionWithState,
  type BattleRuntimeSession,
} from "./battle-runtime-context.ts";
import { isTableFallResolutionFrame } from "./battle-reducer/falling-creature.ts";
import type { CombatantId } from "./identity.ts";
import {
  isBattleReadyTriggerReportSubject,
  sameBattleSubject,
  type BattleSubject,
} from "./battle-subjects.ts";
import {
  currentInterruptFrame,
  interruptDecisionFrontier,
} from "./battle-reducer/battle-snapshot.ts";
import type { ReadonlyNonEmptyArray } from "@dnd/shared/types";
import type {
  BattleActDiscoveryCandidate,
  BattleD20TestOutcome,
  BattleFill,
  BattleHoleId,
  BattleFallingCreatureMitigationTriggerFact,
  BattleHole,
  BattleOrdinaryHole,
  BattleHandledInterruptOccurrence,
  BattleInterruptDecisionFrontier,
  BattleInterruptRouteOptions,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleMarkedSecondaryOutcome,
  BattleSnapshot,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattlePendingProcedure } from "./battle-pending-procedure.ts";
import type { BattleStatBlockExecutionCatalog } from "./battle-state-execution.ts";
import { admitSpawnedCompanionReappearance } from "./companion-admission.ts";
import { resolveWithSavingThrowOutcomeCheck } from "./battle-reducer/saving-throw-outcome-check.ts";
import {
  admitTableD20TestCircumstanceDecisions,
  battleD20TestCircumstanceRequests,
  retainAdmittedTableSource,
  type BattleD20TestCircumstanceRequest,
  type D20TestResolutionId,
  type TableD20TestCircumstanceDecision,
  type TableD20TestCircumstanceDecisionAdmissionIssue,
} from "./d20-test-circumstance.ts";

export type BattleRuntimeResolutionInput = {
  readonly procedureRoute?: BattleProcedureRoute;
  readonly session: BattleRuntimeSession;
  readonly subject: BattleSubject;
  readonly fills: BattleResolutionInput["fills"];
  readonly statBlockCatalog?: BattleStatBlockExecutionCatalog;
};

/** A subject in a transaction, which says who applies the damage of its Move. */
export type RoutedBattleRuntimeResolutionInput =
  BattleRuntimeResolutionInput & {
    readonly moveDamageRoute: MoveDamageRoute;
    readonly handledInterruptOccurrence?: BattleHandledInterruptOccurrence;
  };

type ResolvedBattleResult = Extract<
  BattleResolutionResult,
  { readonly tag: "resolved" }
>;
type NeedsHolesBattleResult = Extract<
  BattleResolutionResult,
  { readonly tag: "needsHoles" }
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
          | { readonly kind: "ordinaryReplay" }
          | { readonly kind: "runtimeOwnedInterrupt" };
      }
    | BattleInterruptDecisionFrontier;
};

type BattleActsFrontier = Extract<
  BattleCheckpointFrontierEnvelope["frontier"],
  { readonly kind: "acts" }
>;
export type BattleResolvedCheckpointFrontierEnvelope = Omit<
  BattleCheckpointFrontierEnvelope,
  "frontier"
> & {
  readonly frontier: BattleActsFrontier | BattleInterruptDecisionFrontier;
};

type BattleHolesFrontier = Extract<
  BattleCheckpointFrontierEnvelope["frontier"],
  { readonly kind: "holes" }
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
      readonly completion?: ResolvedBattleResult["completion"];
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
      readonly divineSense?: ResolvedBattleResult["divineSense"];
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
        { readonly tag: "invalid" }
      >["reason"];
      readonly message: string;
      readonly envelope: BattleCheckpointFrontierEnvelope;
      readonly routeEvents?: BattleReducerRouteEvents;
    };

export type BattleOperationEvaluation =
  | {
      readonly kind: "battleResult";
      readonly resolution: BattleRuntimeResolutionResult;
    }
  | {
      readonly kind: "corePause";
      readonly resolution: Extract<
        BattleRuntimeResolutionResult,
        { tag: "needsHoles" }
      >;
      readonly control: BoundCorePause;
    }
  | {
      readonly kind: "deferredCoreReturn";
      readonly nativeResult: NativeCoreReturn;
      readonly attackHit?: CoreAttackHitReturn;
      readonly binding: CoreWaitBinding;
    };

/**
 * Read the single runtime-owned checkpoint/frontier envelope for the current
 * state.  Consumers must use this boundary instead of projecting reducer
 * state fields independently.
 */
export function currentBattleCheckpointFrontierEnvelope(
  session: BattleRuntimeSession,
): BattleCheckpointFrontierEnvelope {
  return battleCurrentFrontierEnvelope(
    session.state,
    battleObserverSensesForContext(session.context),
  );
}

/** Project the runtime-owned checkpoint and continuation frontier from state. */
export function battleCheckpointFrontierEnvelope(
  state: BattleState,
): BattleCheckpointFrontierEnvelope {
  return battleCurrentFrontierEnvelope(state);
}

export function battleFrontierHoles(
  envelope: BattleCheckpointFrontierEnvelope,
): BattleHolesFrontier | null {
  return Match.value(envelope.frontier).pipe(
    Match.when({ kind: "holes" }, (frontier) => frontier),
    Match.orElse(() => null),
  );
}

export function battleFrontierInterruptDecision(
  envelope: BattleCheckpointFrontierEnvelope,
): BattleInterruptDecisionFrontier | null {
  return Match.value(envelope.frontier).pipe(
    Match.when({ kind: "interruptDecision" }, (frontier) => frontier),
    Match.orElse(() => null),
  );
}

/** Read interrupt choices from a live reducer state through its public frontier. */
export function battleFrontierInterruptDecisionForState(
  state: BattleState,
): BattleInterruptDecisionFrontier | null {
  return battleFrontierInterruptDecision(
    battleCheckpointFrontierEnvelope(state),
  );
}

export type BattleRuntimeTableD20TestResolutionResult =
  | Extract<BattleRuntimeResolutionResult, { readonly tag: "resolved" }>
  | (Extract<BattleRuntimeResolutionResult, { readonly tag: "needsHoles" }> & {
      readonly d20TestCircumstanceRequests: readonly BattleD20TestCircumstanceRequest[];
    })
  | (Extract<BattleRuntimeResolutionResult, { readonly tag: "invalid" }> &
      (
        | {
            readonly tableD20TestCircumstanceDecisionIssue: TableD20TestCircumstanceDecisionAdmissionIssue;
          }
        | { readonly tableD20TestCircumstanceDecisionIssue?: never }
      ));

const byBattleResolutionTag = Match.discriminator("tag");

function battleActsEnvelope(
  state: BattleRuntimeSession["state"],
  battleObserverSenses: BattleObserverSenses | undefined,
): BattleResolvedCheckpointFrontierEnvelope {
  return {
    checkpoint: snapshotBattle(state),
    frontier: {
      kind: "acts",
      acts: discoverBattleActCandidates(state, battleObserverSenses),
    },
  };
}

function battleResolvedFrontierEnvelope(
  state: BattleRuntimeSession["state"],
  context: BattleRuntimeSession["context"],
): BattleResolvedCheckpointFrontierEnvelope {
  const interruptFrontier = interruptDecisionFrontier(state);
  return interruptFrontier === null
    ? battleActsEnvelope(state, battleObserverSensesForContext(context))
    : {
        checkpoint: snapshotBattle(state),
        frontier: interruptFrontier,
      };
}

function battleCurrentFrontierEnvelope(
  state: BattleRuntimeSession["state"],
  battleObserverSenses?: BattleObserverSenses,
): BattleCheckpointFrontierEnvelope {
  const interruptFrontier = interruptDecisionFrontier(state);
  if (interruptFrontier !== null) {
    return {
      checkpoint: snapshotBattle(state),
      frontier: interruptFrontier,
    };
  }
  const continuation = battleCurrentContinuation(state);
  if (continuation !== null) {
    // Only the open question is read here: no answer to it applies damage.
    const pending = resolveBattleSubjectWithInterruptRoute(
      {
        state,
        subject: continuation.subject,
        fills: continuation.fills,
        ...optionalProperty("battleObserverSenses", battleObserverSenses),
      },
      MoveDamageRoute.native,
    );
    if (pending.tag === "needsHoles" && pending.frontier.kind === "holes") {
      return battleHolesEnvelope(
        state,
        pending.frontier.replaySubject,
        pending.frontier.holes,
        pending.frontier.pendingProcedure,
        "runtimeOwnedInterrupt",
      );
    }
  }
  return battleActsEnvelope(state, battleObserverSenses);
}

function battleCurrentContinuation(state: BattleRuntimeSession["state"]): {
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
} | null {
  const frame = currentInterruptFrame(state);
  if (frame === null) return null;
  const attackDamageContinuation = ({
    continuation,
  }: {
    readonly continuation: { readonly participant: BattleSubject };
  }) => ({ subject: continuation.participant, fills: [] });
  return Match.value(frame).pipe(
    Match.when({ kind: "interruptCheckpoint" }, ({ frame: checkpoint }) => {
      const activeInterrupt = checkpoint.activeInterrupt;
      return activeInterrupt === undefined
        ? null
        : {
            subject: activeInterrupt.subject,
            fills: activeInterrupt.fills,
          };
    }),
    Match.when({ kind: "replayContinuation" }, ({ continuation }) => ({
      subject: continuation.subject,
      fills: continuation.fills,
    })),
    Match.when(
      { kind: "attackDamageContinuationConcentration" },
      attackDamageContinuation,
    ),
    Match.when(
      { kind: "attackDamageContinuationMarkedSecondary" },
      (frame) => ({
        subject: frame.continuation.participant,
        fills: frame.acceptedFills,
      }),
    ),
    Match.when({ kind: "primaryAttackFollowUp" }, ({ continuation }) => ({
      subject: continuation.subject,
      fills: continuation.fills,
    })),
    Match.when({ kind: "followUpAttack" }, ({ continuation }) => ({
      subject: continuation.subject,
      fills: continuation.fills,
    })),
    Match.when({ kind: "markedSecondaryAfterPrimary" }, ({ continuation }) => ({
      subject: continuation.subject,
      fills: continuation.deferredMarkedSecondary.lifecycleFills,
    })),
    Match.when(
      { kind: "attackDamageContinuationRepeatSave" },
      attackDamageContinuation,
    ),
    Match.when(
      { kind: "attackDamageContinuationCunningStrike" },
      attackDamageContinuation,
    ),
    Match.when({ kind: "grantedFlightEndFallCleanup" }, () => null),
    Match.when({ kind: "fallDamageLanding" }, () => null),
    Match.when({ kind: "meleeHitRetaliatoryDamage" }, () => null),
    Match.exhaustive,
  );
}

function battleHolesEnvelope(
  state: BattleRuntimeSession["state"],
  subject: BattleSubject,
  holes: ReadonlyNonEmptyArray<BattleOrdinaryHole>,
  pendingProcedure: BattlePendingProcedure,
  continuation: "ordinaryReplay" | "runtimeOwnedInterrupt",
): BattleNeedsHolesEnvelope {
  return {
    checkpoint: snapshotBattle(state),
    frontier: {
      kind: "holes",
      replaySubject: subject,
      holes,
      pendingProcedure,
      continuation: { kind: continuation },
    },
  };
}

type BattleRetryFrontier = {
  readonly session: BattleRuntimeSession;
  readonly envelope: BattleCheckpointFrontierEnvelope;
};

function precedingBattleRetryFrontier(
  input: RoutedBattleRuntimeResolutionInput,
): BattleRetryFrontier {
  if (input.fills.length === 0) {
    return {
      session: input.session,
      envelope: currentBattleCheckpointFrontierEnvelope(input.session),
    };
  }
  const preceding = resolveRoutedBattleRuntimeSubject({
    ...input,
    fills: input.fills.slice(0, -1),
  });
  return preceding.tag === "resolved"
    ? {
        // A rejected fill does not commit a resolved prefix. Keep its retry
        // frontier on the incoming session so the result is one correlated
        // session/envelope pair and remains directly presentable by MCP.
        session: input.session,
        envelope: battleResolvedFrontierEnvelope(
          input.session.state,
          input.session.context,
        ),
      }
    : { session: preceding.session, envelope: preceding.envelope };
}

function invalidBattleRuntimeResult(
  input: RoutedBattleRuntimeResolutionInput,
  reason: Extract<
    BattleResolutionResult,
    { readonly tag: "invalid" }
  >["reason"],
  message: string,
): Extract<BattleRuntimeResolutionResult, { readonly tag: "invalid" }> {
  const retry = precedingBattleRetryFrontier(input);
  return {
    tag: "invalid",
    session: retry.session,
    reason,
    message,
    envelope: retry.envelope,
  };
}

function rolledD20TestRequests(
  requests: readonly BattleD20TestCircumstanceRequest[],
  fill: BattleFill | undefined,
): readonly BattleD20TestCircumstanceRequest[] {
  const rolledTargetIds =
    fill === undefined ? undefined : rolledSavingThrowTargetIds(fill);
  return rolledTargetIds === undefined
    ? requests
    : requests.filter(
        (request) =>
          request.testKind !== "savingThrow" ||
          (request.targetId !== undefined &&
            rolledTargetIds.has(request.targetId)),
      );
}

/**
 * The creatures that rolled the saving throw a fill answers. Undefined when
 * the fill doesn't say that a creature made its save without a roll.
 */
function rolledSavingThrowTargetIds(
  fill: BattleFill,
): ReadonlySet<CombatantId> | undefined {
  if (fill.kind === "savingThrowOutcome") {
    return new Set(
      fill.value.outcomes.flatMap((outcome) =>
        outcome.withoutRoll === true ? [] : [outcome.targetId],
      ),
    );
  }
  return (fill.kind === "concentrationSavingThrow" ||
    fill.kind === "grappleOutcome" ||
    fill.kind === "shoveOutcome" ||
    fill.kind === "targetingSaveInterdictionOutcome") &&
    fill.value.withoutRoll === true
    ? new Set()
    : undefined;
}

/** Resolves a subject outside a transaction: only a transaction selects. */
export function resolveBattleRuntimeSubject(
  input: BattleRuntimeResolutionInput,
): BattleRuntimeResolutionResult {
  return resolveRoutedBattleRuntimeSubject({
    ...input,
    moveDamageRoute: MoveDamageRoute.native,
  });
}

export function resolveRoutedBattleRuntimeSubject(
  input: RoutedBattleRuntimeResolutionInput,
): BattleRuntimeResolutionResult {
  const issue = heldChargeActivationSubmissionIssue(input.subject, input.fills);
  return issue === null
    ? runtimeResolutionOutsideTransaction(
        input.session,
        evaluateBattleRuntimeSubjectForReplay(input),
      )
    : invalidBattleRuntimeResult(input, "invalidFill", issue);
}

/** Resolve the accepted prefix and new fills owned by a transaction layer. */
export function resolveBattleRuntimeSubjectForReplay(
  input: Omit<RoutedBattleRuntimeResolutionInput, "moveDamageRoute">,
): BattleRuntimeResolutionResult {
  return resolveRoutedBattleRuntimeSubjectForReplay({
    ...input,
    moveDamageRoute: MoveDamageRoute.native,
  });
}

export function resolveRoutedBattleRuntimeSubjectForReplay(
  input: RoutedBattleRuntimeResolutionInput,
): BattleRuntimeResolutionResult {
  return runtimeResolutionOutsideTransaction(
    input.session,
    evaluateBattleRuntimeSubjectForReplay(input),
  );
}

export function evaluateBattleRuntimeSubjectForReplay(
  input: RoutedBattleRuntimeResolutionInput,
): BattleOperationEvaluation {
  if (
    input.subject.tag === "companionLifecycle" &&
    input.subject.action === "reappear"
  ) {
    if (input.statBlockCatalog === undefined) {
      return {
        kind: "battleResult",
        resolution: invalidBattleRuntimeResult(
          input,
          "invalidFill",
          "Familiar reappearance requires a Stat Block catalog.",
        ),
      };
    }
    const admission = admitSpawnedCompanionReappearance({
      state: input.session.state,
      casterId: input.subject.actorId,
      catalog: input.statBlockCatalog,
    });
    if (Result.isFailure(admission)) {
      return {
        kind: "battleResult",
        resolution: invalidBattleRuntimeResult(
          input,
          "invalidFill",
          admission.failure.message,
        ),
      };
    }
    const result = resolveAdmittedCompanionReappearanceSubject({
      fills: input.fills,
      admission: admission.success.mechanics,
    });
    return battleOperationEvaluationFromMechanical(
      input.session,
      result,
      "ordinary",
      input,
    );
  }
  return battleOperationEvaluationFromMechanical(
    input.session,
    resolveBattleSubjectWithInterruptRoute(
      {
        state: input.session.state,
        subject: input.subject,
        fills: input.fills,
        battleObserverSenses: battleObserverSensesForContext(
          input.session.context,
        ),
      },
      input.moveDamageRoute,
      input.handledInterruptOccurrence,
      input.procedureRoute,
    ),
    "ordinary",
    input,
  );
}

function battleOperationEvaluationFromMechanical(
  session: BattleRuntimeSession,
  result: BattleResolutionResult,
  checkpointMode: "ordinary" | "interrupt",
  retryInput?: RoutedBattleRuntimeResolutionInput,
): BattleOperationEvaluation {
  const control = coreControl(result);
  if (control?.kind === "deferredCoreReturn" && result.tag === "resolved") {
    return {
      kind: "deferredCoreReturn",
      nativeResult: withoutCoreControl(result),
      ...optionalProperty("attackHit", control.attackHit),
      binding: control.binding,
    };
  }
  const resolution = battleRuntimeResolutionFromMechanical(
    session,
    result,
    checkpointMode,
    retryInput,
  );
  return control?.kind === "boundCorePause" && resolution.tag === "needsHoles"
    ? { kind: "corePause", resolution, control }
    : { kind: "battleResult", resolution };
}

function runtimeResolutionOutsideTransaction(
  session: BattleRuntimeSession,
  evaluation: BattleOperationEvaluation,
): BattleRuntimeResolutionResult {
  return evaluation.kind === "deferredCoreReturn"
    ? battleRuntimeResolutionFromMechanical(
        session,
        invalidResult(
          session.state,
          "staleSubject",
          "A selected Core return requires its pending transaction.",
        ),
        "ordinary",
      )
    : evaluation.resolution;
}

export function evaluateCompletedSelectedCoreCall(input: {
  readonly session: BattleRuntimeSession;
  readonly result: BattleResolutionResult;
  readonly route: BattleProcedureRoute;
  readonly moveDamageRoute: MoveDamageRoute;
  readonly checkpointMode: "ordinary" | "interrupt";
}): BattleOperationEvaluation {
  const { session, result, route, moveDamageRoute, checkpointMode } = input;
  const completed =
    result.tag === "resolved"
      ? completeRoutedBattleSubject({
          procedureRoute: route,
          moveDamageRoute,
          inputState: session.state,
          result,
          subject: route.subject,
          battleObserverSenses: battleObserverSensesForContext(session.context),
        })
      : (bindCorePause(result, route) ??
        invalidResult(
          session.state,
          "staleSubject",
          "The selected Core call did not open its next native response window.",
        ));
  return battleOperationEvaluationFromMechanical(
    session,
    completed,
    checkpointMode,
  );
}

function appendUnseenD20TestRequests(
  accumulated: BattleD20TestCircumstanceRequest[],
  projected: readonly BattleD20TestCircumstanceRequest[],
): void {
  for (const request of projected) {
    const alreadyAccumulated = accumulated.some(
      ({ requestRef }) => requestRef === request.requestRef,
    );
    if (!alreadyAccumulated) accumulated.push(request);
  }
}

function retainAttackRollTableSourceForFrontier(input: {
  readonly fill: BattleFill | undefined;
  readonly holes: readonly BattleHole[];
  readonly requests: readonly BattleD20TestCircumstanceRequest[];
  readonly decisions: ReadonlyMap<
    BattleD20TestCircumstanceRequest["requestRef"],
    TableD20TestCircumstanceDecision
  >;
}): void {
  if (input.fill?.kind !== "attackRoll") return;
  const attackHole = input.holes.find(
    (hole) => hole.kind === "attackRoll" && hole.holeId === input.fill?.holeId,
  );
  const attackRequest = input.requests.find(
    (request) =>
      request.testKind === "attackRoll" &&
      request.holeInstanceKey === attackHole?.holeInstanceKey,
  );
  const decision =
    attackRequest === undefined
      ? undefined
      : input.decisions.get(attackRequest.requestRef);
  if (decision?.testKind === "attackRoll") {
    retainAdmittedTableSource(input.fill.value, decision.source);
  }
}

function decisionsByRequestRef(
  decisions: readonly TableD20TestCircumstanceDecision[],
): ReadonlyMap<
  BattleD20TestCircumstanceRequest["requestRef"],
  TableD20TestCircumstanceDecision
> {
  return new Map(decisions.map((decision) => [decision.requestRef, decision]));
}

/** Keeps the table's ruling with each outcome of the saving throw it was made for. */
function retainSavingThrowTableSourcesForFrontier({
  fill,
  holes,
  requests,
  decisions,
}: Parameters<typeof retainAttackRollTableSourceForFrontier>[0]): void {
  const hole = holes.find((candidate) => candidate.holeId === fill?.holeId);
  if (fill === undefined || hole === undefined) return;
  for (const request of requests) {
    const decision = decisions.get(request.requestRef);
    if (
      request.holeInstanceKey !== hole.holeInstanceKey ||
      decision?.testKind !== "savingThrow"
    )
      continue;
    const outcome = savingThrowOutcomeOfTarget(fill, request.targetId);
    if (outcome !== undefined)
      retainAdmittedTableSource(outcome, decision.source);
  }
}

/** The outcome of a saving throw whose roll mode is checked, if the fill has it. */
function savingThrowOutcomeOfTarget(
  fill: BattleFill,
  targetId: CombatantId | undefined,
): BattleD20TestOutcome | undefined {
  if (fill.kind === "savingThrowOutcome")
    return fill.value.outcomes.find((outcome) => outcome.targetId === targetId);
  if (
    fill.kind === "shoveOutcome" ||
    fill.kind === "targetingSaveInterdictionOutcome"
  )
    return fill.value;
  return fill.kind === "grappleOutcome" && isD20TestOutcome(fill.value)
    ? fill.value
    : undefined;
}

/**
 * The fill with values of its own, so that the table's ruling on this
 * resolution's roll isn't kept with the caller's.
 */
function fillWithOwnRolls(fill: BattleFill): BattleFill {
  if (fill.kind === "savingThrowOutcome")
    return {
      ...fill,
      value: {
        ...fill.value,
        outcomes: fill.value.outcomes.map((outcome) => ({ ...outcome })),
      },
    };
  if (fill.kind === "attackRoll") return { ...fill, value: { ...fill.value } };
  if (fill.kind === "shoveOutcome")
    return { ...fill, value: { ...fill.value } };
  if (fill.kind === "targetingSaveInterdictionOutcome")
    return { ...fill, value: { ...fill.value } };
  return fill.kind === "grappleOutcome"
    ? { ...fill, value: { ...fill.value } }
    : fill;
}

function subjectD20TestRequests(input: {
  readonly resolution: BattleRuntimeResolutionInput;
  readonly resolutionId: D20TestResolutionId;
  readonly fills: readonly BattleFill[];
  readonly decisions: ReadonlyMap<
    BattleD20TestCircumstanceRequest["requestRef"],
    TableD20TestCircumstanceDecision
  >;
}): readonly BattleD20TestCircumstanceRequest[] {
  const requests: BattleD20TestCircumstanceRequest[] = [];
  for (let fillIndex = 0; fillIndex <= input.fills.length; fillIndex += 1) {
    const frontier = resolveBattleRuntimeSubject({
      ...input.resolution,
      fills: input.fills.slice(0, fillIndex),
    });
    if (frontier.tag !== "needsHoles") continue;
    if (frontier.envelope.frontier.kind !== "holes") continue;
    const fill = input.fills[fillIndex];
    const frontierRequests = rolledD20TestRequests(
      battleD20TestCircumstanceRequests({
        resolutionId: input.resolutionId,
        holes: frontier.envelope.frontier.holes,
        resolvedFills: input.fills.slice(0, fillIndex),
      }),
      fill,
    );
    appendUnseenD20TestRequests(requests, frontierRequests);
    const ruled = {
      fill,
      holes: frontier.envelope.frontier.holes,
      requests: frontierRequests,
      decisions: input.decisions,
    };
    retainAttackRollTableSourceForFrontier(ruled);
    retainSavingThrowTableSourcesForFrontier(ruled);
  }
  return requests;
}

export function resolveBattleRuntimeSubjectWithTableD20TestCircumstances(
  input: BattleRuntimeResolutionInput & {
    readonly d20TestResolutionId: D20TestResolutionId;
    readonly tableD20TestCircumstanceDecisions: readonly TableD20TestCircumstanceDecision[];
  },
): BattleRuntimeTableD20TestResolutionResult {
  const routed = { ...input, moveDamageRoute: MoveDamageRoute.native };
  const issue = heldChargeActivationSubmissionIssue(input.subject, input.fills);
  if (issue !== null)
    return invalidBattleRuntimeResult(routed, "invalidFill", issue);
  const fills = input.fills.map(fillWithOwnRolls);
  const requests = subjectD20TestRequests({
    resolution: input,
    resolutionId: input.d20TestResolutionId,
    fills,
    decisions: decisionsByRequestRef(input.tableD20TestCircumstanceDecisions),
  });
  const admission = admitTableD20TestCircumstanceDecisions({
    requests,
    decisions: input.tableD20TestCircumstanceDecisions,
  });
  if (Result.isFailure(admission)) {
    return {
      ...invalidBattleRuntimeResult(
        routed,
        "invalidFill",
        admission.failure.issues.map(({ message }) => message).join(" "),
      ),
      tableD20TestCircumstanceDecisionIssue: admission.failure,
    };
  }
  const result = resolveBattleRuntimeSubject({
    ...input,
    fills,
  });
  return result.tag === "needsHoles"
    ? {
        ...result,
        d20TestCircumstanceRequests:
          result.envelope.frontier.kind === "holes"
            ? battleD20TestCircumstanceRequests({
                resolutionId: input.d20TestResolutionId,
                holes: result.envelope.frontier.holes,
                resolvedFills: fills,
              })
            : [],
      }
    : result;
}

function battleRuntimeResolutionFromMechanical(
  session: BattleRuntimeSession,
  result: BattleResolutionResult,
  checkpointMode: "ordinary" | "interrupt",
  retryInput?: RoutedBattleRuntimeResolutionInput,
): BattleRuntimeResolutionResult {
  return Match.value(result).pipe(
    byBattleResolutionTag(
      "resolved",
      ({ state, snapshot: _snapshot, ...outcome }) => ({
        ...outcome,
        envelope: battleResolvedFrontierEnvelope(state, session.context),
        session: battleRuntimeSessionWithState(session, state),
      }),
    ),
    byBattleResolutionTag(
      "needsHoles",
      ({
        state,
        snapshot: _snapshot,
        checkpointBoundary: _checkpointBoundary,
        ...outcome
      }) => {
        const runtimeOwnedInterrupt =
          battleResolutionRequiresRuntimeOwnedInterruptCheckpoint({
            checkpointBoundary: _checkpointBoundary,
            checkpointMode,
            frontier: outcome.frontier,
            session,
            state,
          });
        const checkpointState = runtimeOwnedInterrupt
          ? state
          : outcome.frontier.kind === "holes"
            ? retainAcceptedHeroicInspirationDamageReroll(
                session.state,
                state,
                outcome.frontier.replaySubject,
              )
            : session.state;
        const checkpointSession =
          checkpointState === session.state
            ? session
            : battleRuntimeSessionWithState(session, checkpointState);
        const envelope =
          outcome.frontier.kind === "interruptDecision"
            ? {
                checkpoint: snapshotBattle(state),
                frontier: outcome.frontier,
              }
            : battleHolesEnvelope(
                checkpointState,
                outcome.frontier.replaySubject,
                outcome.frontier.holes,
                outcome.frontier.pendingProcedure,
                runtimeOwnedInterrupt
                  ? "runtimeOwnedInterrupt"
                  : "ordinaryReplay",
              );
        return {
          tag: "needsHoles" as const,
          session: checkpointSession,
          envelope,
          ...optionalProperty("routeEvents", outcome.routeEvents),
          ...optionalProperty(
            "markedSecondaryOutcome",
            outcome.markedSecondaryOutcome,
          ),
        };
      },
    ),
    byBattleResolutionTag("invalid", ({ snapshot: _snapshot, ...outcome }) => {
      const retry = retryInput
        ? precedingBattleRetryFrontier(retryInput)
        : {
            session,
            envelope: currentBattleCheckpointFrontierEnvelope(session),
          };
      return {
        ...outcome,
        session: retry.session,
        envelope: retry.envelope,
      };
    }),
    Match.exhaustive,
  );
}

function battleResolutionRequiresRuntimeOwnedInterruptCheckpoint(input: {
  readonly checkpointBoundary: NeedsHolesBattleResult["checkpointBoundary"];
  readonly checkpointMode: "ordinary" | "interrupt";
  readonly frontier: NeedsHolesBattleResult["frontier"];
  readonly session: BattleRuntimeSession;
  readonly state: BattleState;
}): boolean {
  return (
    input.checkpointMode === "interrupt" ||
    (!asksIfLinkedDefenseEnds(input.frontier) &&
      needsHolesResultCommitsState(input.session.state, {
        checkpointBoundary: input.checkpointBoundary,
        state: input.state,
      }))
  );
}

/**
 * The end of a Warding Bond can be reported while a creature falls. Its one
 * question changes nothing and has no true answer while the two are within 60
 * feet, so the table has to be able to take the report back.
 */
const asksIfLinkedDefenseEnds = (
  frontier: NeedsHolesBattleResult["frontier"],
): boolean =>
  frontier.kind === "holes" &&
  frontier.replaySubject.tag === "runtimeCommand" &&
  frontier.replaySubject.command ===
    "linkedDefenseResistanceDamageShareSeparation";

export function resolveBattleRuntimeInterrupt(input: {
  readonly procedureRoute?: BattleProcedureRoute;
  readonly session: BattleRuntimeSession;
  readonly fill: Extract<BattleFill, { readonly kind: "interruptDecision" }>;
}): BattleRuntimeResolutionResult {
  return runtimeResolutionOutsideTransaction(
    input.session,
    evaluateBattleRuntimeInterrupt({
      ...input,
      moveDamageRoute: MoveDamageRoute.native,
    }),
  );
}

export function evaluateBattleRuntimeInterrupt(
  input: Parameters<typeof resolveBattleRuntimeInterrupt>[0] & {
    readonly moveDamageRoute: MoveDamageRoute;
  },
): BattleOperationEvaluation {
  return battleOperationEvaluationFromMechanical(
    input.session,
    resolveBattleInterruptForRuntimeSession(
      input.session,
      input.fill,
      input.moveDamageRoute,
      input.procedureRoute,
    ),
    "interrupt",
  );
}

export function endBattleRuntimeTurn(input: {
  readonly session: BattleRuntimeSession;
  readonly actorId: CombatantId;
  readonly fills?: readonly BattleFill[];
}): BattleRuntimeResolutionResult {
  return battleRuntimeResolutionFromMechanical(
    input.session,
    endTurn({
      state: input.session.state,
      actorId: input.actorId,
      ...optionalProperty("fills", input.fills),
    }),
    "ordinary",
    {
      session: input.session,
      subject: {
        tag: "runtimeCommand",
        actorId: input.actorId,
        command: "endTurn",
      },
      fills: input.fills ?? [],
      moveDamageRoute: MoveDamageRoute.native,
    },
  );
}

type BattleRuntimeTurnD20TestResolutionInput = {
  readonly session: BattleRuntimeSession;
  readonly actorId: CombatantId;
  readonly fills: readonly BattleFill[];
  readonly d20TestResolutionId: D20TestResolutionId;
  readonly tableD20TestCircumstanceDecisions: readonly TableD20TestCircumstanceDecision[];
};

function endBattleRuntimeTurnD20TestRequests(
  input: BattleRuntimeTurnD20TestResolutionInput,
): readonly BattleD20TestCircumstanceRequest[] {
  const requests: BattleD20TestCircumstanceRequest[] = [];
  for (let fillIndex = 0; fillIndex <= input.fills.length; fillIndex += 1) {
    const frontier = endBattleRuntimeTurn({
      session: input.session,
      actorId: input.actorId,
      fills: input.fills.slice(0, fillIndex),
    });
    if (frontier.tag !== "needsHoles") continue;
    if (frontier.envelope.frontier.kind !== "holes") continue;
    const fill = input.fills[fillIndex];
    const frontierRequests = rolledD20TestRequests(
      battleD20TestCircumstanceRequests({
        resolutionId: input.d20TestResolutionId,
        holes: frontier.envelope.frontier.holes,
        resolvedFills: input.fills.slice(0, fillIndex),
      }),
      fill,
    );
    appendUnseenD20TestRequests(requests, frontierRequests);
    retainSavingThrowTableSourcesForFrontier({
      fill,
      holes: frontier.envelope.frontier.holes,
      requests: frontierRequests,
      decisions: decisionsByRequestRef(input.tableD20TestCircumstanceDecisions),
    });
  }
  return requests;
}

export function endBattleRuntimeTurnWithTableD20TestCircumstances(
  submitted: BattleRuntimeTurnD20TestResolutionInput,
): BattleRuntimeTableD20TestResolutionResult {
  const input = { ...submitted, fills: submitted.fills.map(fillWithOwnRolls) };
  const requests = endBattleRuntimeTurnD20TestRequests(input);
  const admission = admitTableD20TestCircumstanceDecisions({
    requests,
    decisions: input.tableD20TestCircumstanceDecisions,
  });
  if (Result.isFailure(admission)) {
    const retry = endBattleRuntimeTurn({
      session: input.session,
      actorId: input.actorId,
      fills: input.fills,
    });
    const retryFrontier =
      retry.tag === "resolved"
        ? {
            session: input.session,
            envelope: battleResolvedFrontierEnvelope(
              input.session.state,
              input.session.context,
            ),
          }
        : {
            session: retry.session,
            envelope: retry.envelope,
          };
    return {
      tag: "invalid",
      session: retryFrontier.session,
      reason: "invalidFill",
      message: admission.failure.issues.map(({ message }) => message).join(" "),
      envelope: retryFrontier.envelope,
      tableD20TestCircumstanceDecisionIssue: admission.failure,
    };
  }
  const result = endBattleRuntimeTurn(input);
  return result.tag === "needsHoles"
    ? {
        ...result,
        d20TestCircumstanceRequests:
          result.envelope.frontier.kind === "holes"
            ? battleD20TestCircumstanceRequests({
                resolutionId: input.d20TestResolutionId,
                holes: result.envelope.frontier.holes,
                resolvedFills: input.fills,
              })
            : [],
      }
    : result;
}

export function openCreatureFallsRuntimeInterruptWindow(input: {
  readonly session: BattleRuntimeSession;
  readonly fallingCreatureId: CombatantId;
  readonly reactionSpellTargetFacts: readonly BattleFallingCreatureMitigationTriggerFact[];
}): BattleRuntimeResolutionResult {
  const frame = currentInterruptFrame(input.session.state);
  if (isTableFallResolutionFrame(frame)) {
    return {
      tag: "invalid",
      session: input.session,
      reason: "staleSubject",
      message: "Resolve the current fall request before reporting a new fall.",
      envelope: currentBattleCheckpointFrontierEnvelope(input.session),
    };
  }
  return battleRuntimeResolutionFromMechanical(
    input.session,
    openCreatureFallsInterruptWindow({
      state: input.session.state,
      fallingCreatureId: input.fallingCreatureId,
      reactionSpellTargetFacts: input.reactionSpellTargetFacts,
    }),
    "ordinary",
  );
}

export function resolveBattleSubject({
  state,
  subject,
  fills,
}: Omit<
  BattleResolutionInput,
  "battleObserverSenses"
>): BattleResolutionResult {
  const issue = heldChargeActivationSubmissionIssue(subject, fills);
  if (issue !== null)
    return {
      tag: "invalid",
      reason: "invalidFill",
      message: issue,
      snapshot: snapshotBattle(state),
    };
  return resolveBattleSubjectWithInterruptRoute(
    { state, subject, fills },
    MoveDamageRoute.native,
  );
}

function resolveBattleSubjectWithInterruptRoute(
  input: BattleResolutionInput,
  moveDamageRoute: MoveDamageRoute,
  handledInterruptOccurrence?: BattleHandledInterruptOccurrence,
  procedureRoute?: BattleProcedureRoute,
): BattleResolutionResult {
  return resolveWithSavingThrowOutcomeCheck({
    fills: input.fills,
    resolveFills: (fills) =>
      resolveBattleSubjectFillsWithInterruptRoute(
        { ...input, fills },
        moveDamageRoute,
        handledInterruptOccurrence,
        procedureRoute,
      ),
    invalid: (message) => ({
      tag: "invalid",
      reason: "invalidFill",
      message,
      snapshot: snapshotBattle(input.state),
    }),
  });
}

function resolveBattleSubjectFillsWithInterruptRoute(
  input: BattleResolutionInput,
  moveDamageRoute: MoveDamageRoute,
  handledInterruptOccurrence?: BattleHandledInterruptOccurrence,
  procedureRoute?: BattleProcedureRoute,
): BattleResolutionResult {
  const phase = input.state.subjectResolutionPhase;
  const reportsReadyTrigger = isBattleReadyTriggerReportSubject(input.subject);
  if (hasStaleSubjectContinuation(phase, reportsReadyTrigger, input.subject)) {
    return {
      tag: "invalid",
      reason: "staleSubject",
      message:
        "The pending subject continuation must resolve before another subject can begin.",
      snapshot: snapshotBattle(input.state),
    };
  }
  const dispatchState = input.state;
  const admittedInput = { ...input, state: dispatchState };
  const admission = admitBattleResolutionInput(admittedInput);
  if (admission.tag === "staleCharacterProcedure") {
    return {
      tag: "invalid",
      reason: "staleSubject",
      message:
        "The selected character procedure reference is not bound to this actor.",
      snapshot: snapshotBattle(input.state),
    };
  }
  const mechanical = resolveSubjectMechanicalContinuation({
    moveDamageRoute,
    ...optionalProperty("procedureRoute", procedureRoute),
    input: admission.input,
    phase,
    reportsReadyTrigger,
    routeOptions: interruptRouteOptionsForSubjectResolution({
      phase,
      reportsReadyTrigger,
      ...optionalProperty(
        "handledInterruptOccurrence",
        handledInterruptOccurrence,
      ),
    }),
  });
  if (isDeferredCoreReturn(mechanical)) return mechanical;
  const result = reportsReadyTrigger
    ? mechanicalResultWithPreservedSubjectPhase(
        mechanical,
        input.state.subjectResolutionPhase,
      )
    : continueWithPhaseObjectOutcomes(phase, mechanical);
  const routeEvents = battleReducerRouteForResolution(admission.input, result);
  const routed =
    routeEvents === undefined ? result : { ...result, routeEvents };
  return resultAfterEmanationAuraSuppressionLapses(input.state, routed);
}

/** The fills without the one that answered each of these questions. */
function answersNotUsedBefore(
  fills: readonly BattleFill[],
  answeredHoleIds: readonly BattleHoleId[],
): readonly BattleFill[] {
  const used = new Set(answeredHoleIds);
  return fills.filter(({ holeId }) => !used.delete(holeId));
}

function resolveSubjectMechanicalContinuation(input: {
  readonly moveDamageRoute: MoveDamageRoute;
  readonly procedureRoute?: BattleProcedureRoute;
  readonly input: Parameters<typeof resolveRoutedBattleSubject>[0];
  readonly phase: BattleState["subjectResolutionPhase"];
  readonly reportsReadyTrigger: boolean;
  readonly routeOptions: BattleInterruptRouteOptions;
}): BattleResolutionResult {
  const phase = input.phase;
  if (
    phase.kind !== "subjectContinuation" ||
    phase.admittedMovement === undefined ||
    input.reportsReadyTrigger
  )
    return resolveRoutedBattleSubject(
      input.input,
      input.moveDamageRoute,
      input.routeOptions,
      input.procedureRoute,
    );
  const movement = phase.admittedMovement;
  // A transaction gives all the answers of its subject again, also those up to
  // the movement, which are used up: only the later ones belong to its effects.
  // A Reaction on the way leaves behind those that its walked legs used too.
  const movementIndex = input.input.fills.findIndex(
    (fill) => fill.kind === "movement" && !goesAnotherWay(fill),
  );
  const effectInput = {
    ...input.input,
    fills: answersNotUsedBefore(
      input.input.fills.slice(movementIndex + 1),
      movement.answeredHoleIds,
    ),
  };
  const resolveAfterMovement = (admitted: {
    readonly state: BattleState;
    readonly fills: readonly BattleFill[];
  }): BattleResolutionResult => {
    const result = resolveMoveAfterMovement({
      state: {
        ...admitted.state,
        subjectResolutionPhase: { kind: "subjectSelection" },
      },
      subject: phase.subject,
      movement,
      remainingFills: admitted.fills,
      moveDamageRoute: input.moveDamageRoute.of(phase.subject),
      afterWalk: afterWalkOf(phase.subject),
      battleObserverSenses: input.input.battleObserverSenses,
    });
    // Keep the admitted path while asking for its remaining answers.
    // A Reaction to the completed movement owns its own next question.
    return asksOfPausedWalk(result)
      ? mechanicalResultWithPreservedSubjectPhase(
          result,
          admitted.state.subjectResolutionPhase,
        )
      : result;
  };
  // The fills after an admitted movement skip the dispatcher, so their rolled
  // D20 Test outcomes are checked, and their Heroic Inspiration spent, here.
  const d20TestRerolls = resolveD20TestRerollFills({
    resolutionInput: effectInput,
    resolvePrefix: resolveAfterMovement,
    interruptRouteOptions: input.routeOptions,
  });
  const result =
    d20TestRerolls.tag === "settled"
      ? d20TestRerolls.result
      : resolveAfterMovement({
          state: d20TestRerolls.state,
          fills: effectInput.fills,
        });
  return completeRoutedBattleSubject({
    ...optionalProperty("procedureRoute", input.procedureRoute),
    moveDamageRoute: input.moveDamageRoute,
    inputState: input.input.state,
    result,
    subject: phase.subject,
    battleObserverSenses: input.input.battleObserverSenses,
  });
}

function interruptRouteOptionsForSubjectResolution(input: {
  readonly phase: BattleResolutionInput["state"]["subjectResolutionPhase"];
  readonly reportsReadyTrigger: boolean;
  readonly handledInterruptOccurrence?: BattleHandledInterruptOccurrence;
}): BattleInterruptRouteOptions {
  if (input.handledInterruptOccurrence !== undefined) {
    return {
      replayingInterruptedProcedure: true,
      handledInterruptOccurrence: input.handledInterruptOccurrence,
    };
  }
  const effectiveHandledInterruptTrigger =
    input.phase.kind === "subjectContinuation" && !input.reportsReadyTrigger
      ? input.phase.handledInterruptTrigger
      : undefined;
  return effectiveHandledInterruptTrigger === undefined
    ? {}
    : {
        handledInterruptTrigger: effectiveHandledInterruptTrigger,
      };
}

function hasStaleSubjectContinuation(
  phase: BattleResolutionInput["state"]["subjectResolutionPhase"],
  reportsReadyTrigger: boolean,
  subject: BattleSubject,
): boolean {
  return (
    phase.kind === "subjectContinuation" &&
    !reportsReadyTrigger &&
    !sameBattleSubject(phase.subject, subject)
  );
}

function mechanicalResultWithPreservedSubjectPhase(
  result: BattleResolutionResult,
  subjectResolutionPhase: BattleResolutionInput["state"]["subjectResolutionPhase"],
): BattleResolutionResult {
  return result.tag === "invalid"
    ? result
    : {
        ...result,
        state: { ...result.state, subjectResolutionPhase },
        snapshot: snapshotBattle({ ...result.state, subjectResolutionPhase }),
      };
}
