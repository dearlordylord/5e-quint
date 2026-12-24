import { battleObserverSensesForContext } from "./creature-perception-communication.ts";
import { stateWithDueMeleeHitRetaliatoryDamage } from "./battle-reducer/melee-hit-retaliatory-damage.ts";
import type { BattleObserverSenses } from "./battle-reducer/observer-sight.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.COMPOSITION.SHARED_TURN_START
import { acceptedSubjectReplayEvidence } from "./battle-reducer/subject-continuation-phase.ts";
import { optionalProperty } from "./optional-property.ts";
import { resolveWithSavingThrowOutcomeCheck } from "./battle-reducer/saving-throw-outcome-check.ts";
import type {
  BattleActDiscoveryCandidate,
  AdmittedBattleResolutionInput,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleHole,
  BattleInterruptedProcedure,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleSnapshot,
  BattleState,
  BattleAcceptedSubjectReplayEvidence,
  BattleInterruptRouteOptions,
  BattleObjectOutcomeAccumulation,
} from "./battle-state-execution.ts";
import type {
  BattleActionJournal,
  BattleJournaledActionSubject,
} from "./battle-state-execution.ts";
import { invalidResult } from "./battle-reducer/result-helpers.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  isBattleReadyTriggerReportSubject,
  battleSubjectForReplay,
  sameBattleSubject,
} from "./battle-subjects.ts";
import {
  endTurn as endTurnWithRegistry,
  resolveAdmittedBattleSubject as resolveAdmittedBattleSubjectWithRegistry,
  resolveBattleInterrupt as resolveBattleInterruptWithRegistry,
  resolveAdmittedReplayContinuationSubject,
} from "./battle-reducer/dispatcher.ts";
import {
  openCreatureFallsInterruptWindow as openCreatureFallsInterruptWindowStateOnly,
  resolveFallDamageLanding as resolveFallDamageLandingStateOnly,
  resolveFallingCreatureMitigationLanding as resolveFallingCreatureMitigationLandingStateOnly,
  resolveFlySpeedGrantEndFallCleanup as resolveFlySpeedGrantEndFallCleanupStateOnly,
} from "./battle-reducer/environmental-fall-procedures.ts";
import {
  CompanionLifecycleProcedureExecution,
  resolveAdmittedCompanionReappearanceSubject as resolveAdmittedCompanionReappearanceSubjectStateOnly,
  resolveSpawnedCompanionTouchSpellSubject,
  shareSpawnedCompanionSenses as shareSpawnedCompanionSensesStateOnly,
} from "./battle-reducer/companion-lifecycle-procedures.ts";
import { spawnedCompanionConnectionHole } from "./companion-subjects.ts";
import {
  ReplayContinuationExecution,
  resolveReplayContinuationFromState as resolveReplayContinuationFromStateWithRegistry,
} from "./battle-reducer/replay-continuation.ts";
import type { BattleInterruptTrigger } from "./battle-interrupt-triggers.ts";
import { spellProcedureExecutionRegistry } from "./battle-reducer/spell-procedure-profiles/execution-composition.ts";
import { discoverBattleActCandidatesWithExecutionRegistry } from "./battle-reducer/battle-discovery.ts";
import { metamagicPairActCandidates } from "./battle-reducer/metamagic-pair-discovery.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import {
  battleSnapshotProjection as battleSnapshotProjectionFromState,
  snapshotBattle as snapshotBattleFromState,
  currentInterruptCheckpoint,
} from "./battle-reducer/battle-snapshot.ts";
import { interruptedProcedureSubject } from "./battle-reducer/subject-continuation-phase.ts";
import type { SpawnedCompanionWithinCommunicationRangeFact } from "./companion-communication.ts";
import { spawnedCompanionLifecycleExecutionFactsForOwner } from "./companion-reaction-feature-facts.ts";
import type { CombatantId } from "./identity.ts";
import { ATTACK_RESOLVERS } from "./battle-reducer/attack-main.ts";
import {
  type ActionJournalHost,
  journaledActionSubject,
  journalWithActionAnswers,
  journalWithWindowAnswer,
  pendingActionJournal,
  resultOutsideActionJournal,
  runActionJournal,
  standingFills,
} from "./battle-reducer/action-journal.ts";
import { continueWithPhaseObjectOutcomes } from "./battle-reducer/retained-object-outcomes.ts";
import { withThrownWeaponDropsReported } from "./battle-reducer/thrown-weapon-release.ts";
import { resolveMonkFocusFlurryOfBlowsStrike } from "./battle-reducer/monk-flurry-attack.ts";
import { resolvePactOfTheChainFamiliarReactionAttack } from "./companion-reaction-attack.ts";
import type { BattleAttackRouteResolvers } from "./battle-reducer/attack-resolvers.ts";
import {
  battleStateWithRecordedDeaths,
  battleStateWithoutTerminalAttunementBenefits,
} from "./battle-reducer/creature-death.ts";
import { participantTakesNoTurns } from "./battle-reducer/turn-order-advance.ts";
import { advancePastActorWithoutTurns } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { resultWithCommittedState } from "./battle-reducer/committed-result-state.ts";
import { normalizeBattleMonsterHolds } from "./battle-reducer/monster-holds.ts";
import { normalizeBattleGrapples } from "./battle-reducer/creature-state-leaves.ts";
import { battleStateWithReconciledActionBar } from "./battle-reducer/turn-action-bar.ts";
import { battleReducerRouteForInterrupt } from "./battle-reducer/interrupt-route-projection.ts";

const BATTLE_ATTACK_ROUTE_RESOLVERS = {
  ...ATTACK_RESOLVERS,
  resolveMonkFocusFlurryOfBlowsStrike,
  resolvePactOfTheChainFamiliarReactionAttack,
} satisfies BattleAttackRouteResolvers;

export function resolveAdmittedBattleSubject(
  input: AdmittedBattleResolutionInput,
  options: BattleInterruptRouteOptions = {},
): BattleResolutionResult {
  const pending = pendingActionJournal(input.state);
  if (pending !== null) {
    if (
      !pending.inWindow &&
      !sameBattleSubject(pending.subject, input.subject)
    ) {
      return invalidResult(
        input.state,
        "staleSubject",
        "The action a Reaction interrupted must be resolved before other battle subjects.",
      );
    }
    return answerActionJournal({
      state: input.state,
      subject: pending.subject,
      journal: pending.inWindow
        ? journalWithWindowAnswer(pending.journal, {
            kind: "reaction",
            subject: input.subject,
            fills: input.fills,
          })
        : journalWithActionAnswers(pending.journal, input.fills),
      ...(pending.inWindow ? {} : { submitted: input.fills }),
      battleObserverSenses: input.battleObserverSenses,
    });
  }
  const journaled =
    Object.keys(options).length === 0 && input.state.interruptStack.length === 0
      ? journaledActionSubject(input.subject)
      : null;
  if (journaled !== null) {
    return answerActionJournal({
      state: input.state,
      subject: journaled,
      journal: { before: input.state, fills: input.fills, windows: [] },
      submitted: input.fills,
      battleObserverSenses: input.battleObserverSenses,
    });
  }
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    input.state,
    resolveAdmittedBattleSubjectWithRegistry(
      input,
      executionRegistry,
      BATTLE_ATTACK_ROUTE_RESOLVERS,
      options,
    ),
    "handledInterruptTrigger" in options
      ? options.handledInterruptTrigger
      : undefined,
  );
}

/** Runs a journaled action from the battle before it, to its next question or its end. */
function answerActionJournal(input: {
  /** The battle the newest answer was given in. */
  readonly state: BattleState;
  readonly subject: BattleJournaledActionSubject;
  readonly journal: BattleActionJournal;
  /** The answers to the action that came together with the newest one. */
  readonly submitted?: readonly BattleFill[];
  readonly battleObserverSenses: BattleObserverSenses | undefined;
}): BattleResolutionResult {
  const { state, subject, battleObserverSenses } = input;
  const host = actionJournalHost(battleObserverSenses);
  // A roll is answered again only by a later answer. Twice in one submission,
  // the action meets both and refuses them.
  const { submitted = [] } = input;
  const fillsToRun =
    standingFills(submitted).length < submitted.length
      ? (fills: readonly BattleFill[]) => fills
      : standingFills;
  const result = runActionJournal(input.journal, (journal) => {
    const admission = admitBattleResolutionInput({
      state: journal.before,
      subject,
      fills: fillsToRun(journal.fills),
      ...optionalProperty("battleObserverSenses", battleObserverSenses),
    });
    if (admission.tag === "staleCharacterProcedure") {
      return invalidResult(
        state,
        "staleSubject",
        "The interrupted character procedure reference is no longer bound to its actor.",
      );
    }
    return resolveAdmittedBattleSubjectWithRegistry(
      admission.input,
      spellProcedureExecutionRegistry(),
      BATTLE_ATTACK_ROUTE_RESOLVERS,
      {},
      { subject, journal, host, answeredIn: state },
    );
  });
  return battleResolutionWithExecutionSnapshot(
    state,
    result.tag === "invalid"
      ? { ...result, ...invalidResult(state, result.reason, result.message) }
      : resultOutsideActionJournal(result),
  );
}

/** The engine's present ways of answering a Reaction window, one answer each. */
function actionJournalHost(
  battleObserverSenses: BattleObserverSenses | undefined,
): ActionJournalHost {
  const executionRegistry = spellProcedureExecutionRegistry();
  return {
    decide: (state, fill) =>
      resolveBattleInterruptWithRegistry(
        {
          state,
          fill,
          ...optionalProperty("battleObserverSenses", battleObserverSenses),
        },
        executionRegistry,
        BATTLE_ATTACK_ROUTE_RESOLVERS,
      ),
    react: (state, subject, fills) => {
      const admission = admitBattleResolutionInput({
        state,
        subject,
        fills,
        ...optionalProperty("battleObserverSenses", battleObserverSenses),
      });
      if (admission.tag === "staleCharacterProcedure") {
        return invalidResult(
          state,
          "staleSubject",
          "The selected character procedure reference is not bound to this actor.",
        );
      }
      const reportsReady = isBattleReadyTriggerReportSubject(subject);
      const phase = state.subjectResolutionPhase;
      const handledInterruptTrigger =
        phase.kind === "subjectContinuation" && !reportsReady
          ? phase.handledInterruptTrigger
          : undefined;
      const result = resolveAdmittedBattleSubjectWithRegistry(
        admission.input,
        executionRegistry,
        BATTLE_ATTACK_ROUTE_RESOLVERS,
        optionalProperty("handledInterruptTrigger", handledInterruptTrigger),
      );
      return reportsReady
        ? result
        : continueWithPhaseObjectOutcomes(phase, result);
    },
    commit: (before, result, answer) => {
      const committed = battleResolutionWithExecutionSnapshot(
        before,
        resultOutsideActionJournal(result),
      );
      // A report leaves whose turn it is to answer as it was.
      return answer?.kind === "reaction" &&
        isBattleReadyTriggerReportSubject(answer.subject) &&
        committed.tag !== "invalid"
        ? {
            ...committed,
            state: {
              ...committed.state,
              subjectResolutionPhase: before.subjectResolutionPhase,
            },
          }
        : committed;
    },
  };
}

type BattleInterruptDecisionFill = Extract<
  BattleFill,
  { readonly kind: "interruptDecision" }
>;

export function resolveBattleInterrupt({
  state,
  fill,
}: {
  readonly state: BattleState;
  readonly fill: BattleInterruptDecisionFill;
}): BattleResolutionResult {
  return resolveComposedBattleInterrupt({ state, fill });
}

export function resolveBattleInterruptForRuntimeSession(
  session: import("./battle-runtime-context.ts").BattleRuntimeSession,
  fill: BattleInterruptDecisionFill,
): BattleResolutionResult {
  return resolveComposedBattleInterrupt({
    state: session.state,
    fill,
    battleObserverSenses: battleObserverSensesForContext(session.context),
  });
}

function resolveComposedBattleInterrupt(
  input: Parameters<typeof resolveBattleInterruptWithRegistry>[0],
): BattleResolutionResult {
  const pending = pendingActionJournal(input.state);
  if (pending !== null) {
    if (!pending.inWindow) {
      return invalidResult(
        input.state,
        "staleSubject",
        "No interrupt checkpoint is pending.",
      );
    }
    const result = answerActionJournal({
      state: input.state,
      subject: pending.subject,
      journal: journalWithWindowAnswer(pending.journal, {
        kind: "interruptDecision",
        fill: input.fill,
      }),
      battleObserverSenses: input.battleObserverSenses,
    });
    // The decision's route goes by what the whole answer came to, not by the
    // window's own end inside the run.
    return result.tag === "invalid"
      ? result
      : {
          ...result,
          routeEvents: battleReducerRouteForInterrupt(
            input.state,
            input.fill,
            result,
          ),
        };
  }
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    input.state,
    resolveBattleInterruptWithRegistry(
      input,
      executionRegistry,
      BATTLE_ATTACK_ROUTE_RESOLVERS,
    ),
  );
}

export function resolveAdmittedCompanionReappearanceSubject(
  input: Parameters<
    typeof resolveAdmittedCompanionReappearanceSubjectStateOnly
  >[0],
): BattleResolutionResult {
  return battleResolutionWithExecutionSnapshot(
    input.admission.state,
    resolveAdmittedCompanionReappearanceSubjectStateOnly(input),
  );
}

export function endTurn(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly fills?: readonly BattleFill[];
}): BattleResolutionResult {
  return resolveWithSavingThrowOutcomeCheck({
    fills: input.fills ?? [],
    resolveFills: (fills) => endTurnWithFills({ ...input, fills }),
    invalid: (message) => invalidSavingThrowFill(input.state, message),
  });
}

function invalidSavingThrowFill(
  state: BattleState,
  message: string,
): BattleResolutionResult {
  return {
    tag: "invalid",
    reason: "invalidFill",
    message,
    snapshot: snapshotBattle(state),
  };
}

function endTurnWithFills(input: {
  readonly state: BattleState;
  readonly actorId: CombatantId;
  readonly fills?: readonly BattleFill[];
}): BattleResolutionResult {
  const subject = {
    tag: "runtimeCommand" as const,
    actorId: input.actorId,
    command: "endTurn" as const,
  };
  const phase = input.state.subjectResolutionPhase;
  if (
    phase.kind === "subjectContinuation" &&
    !sameBattleSubject(phase.subject, subject)
  ) {
    return {
      tag: "invalid",
      reason: "staleSubject",
      message:
        "The pending subject continuation must resolve before the turn can end.",
      snapshot: snapshotBattle(input.state),
    };
  }
  const dispatchState =
    phase.kind === "subjectContinuation"
      ? {
          ...input.state,
          subjectResolutionPhase: { kind: "subjectSelection" as const },
        }
      : input.state;
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    input.state,
    endTurnWithRegistry(
      { ...input, state: dispatchState },
      executionRegistry,
      BATTLE_ATTACK_ROUTE_RESOLVERS,
    ),
  );
}

export function deliverTouchSpellThroughSpawnedCompanion(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >;
  readonly fills: BattleResolutionInput["fills"];
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
}): BattleResolutionResult {
  return resolveWithSavingThrowOutcomeCheck({
    fills: input.fills,
    resolveFills: (fills) =>
      deliverTouchSpellThroughSpawnedCompanionWithFills({ ...input, fills }),
    invalid: (message) => invalidSavingThrowFill(input.state, message),
  });
}

function deliverTouchSpellThroughSpawnedCompanionWithFills(input: {
  readonly state: BattleState;
  readonly subject: Extract<
    BattleSubject,
    { readonly tag: "actionSpell" | "bonusActionSpell" }
  >;
  readonly fills: BattleResolutionInput["fills"];
  readonly fact: SpawnedCompanionWithinCommunicationRangeFact;
}): BattleResolutionResult {
  const executionRegistry = spellProcedureExecutionRegistry();
  const lifecycle = spawnedCompanionLifecycleExecutionFactsForOwner(
    input.state,
    input.subject.actorId,
  );
  if (lifecycle === null) {
    return {
      tag: "invalid",
      reason: "invalidFill",
      message:
        "Companion touch delivery requires admitted lifecycle execution.",
      snapshot: snapshotBattleFromState(input.state),
    };
  }
  if (input.subject.mode.tag !== lifecycle.touchSpellProxy.timing) {
    return {
      tag: "invalid",
      reason: "unsupportedActOption",
      message:
        "Spawned companion touch delivery requires an immediate spell cast.",
      snapshot: snapshotBattleFromState(input.state),
    };
  }
  const subject: Extract<
    BattleSubject,
    { readonly tag: "spawnedCompanionTouchSpellProxy" }
  > = {
    tag: "spawnedCompanionTouchSpellProxy",
    actorId: input.subject.actorId,
    procedureRef: input.subject.procedureRef,
    companionId: input.fact.familiarId,
    spellAction: input.subject.tag === "actionSpell" ? "action" : "bonusAction",
    mode: input.subject.mode,
    ...optionalProperty("metamagic", input.subject.metamagic),
  };
  const connectionHole = spawnedCompanionConnectionHole({
    ownerId: input.fact.ownerId,
    companionId: input.fact.familiarId,
    rangeFeet: lifecycle.touchSpellProxy.companionRangeFeet,
  });
  return battleResolutionWithExecutionSnapshot(
    input.state,
    resolveSpawnedCompanionTouchSpellSubject(
      {
        state: input.state,
        subject,
        fills: [
          {
            kind: "spawnedCompanionConnection",
            holeId: connectionHole.holeId,
            value: { withinRange: true },
          },
          ...input.fills,
        ],
      },
      CompanionLifecycleProcedureExecution.fromResolver((admitted) =>
        resolveAdmittedBattleSubjectWithRegistry(
          admitted,
          executionRegistry,
          BATTLE_ATTACK_ROUTE_RESOLVERS,
        ),
      ),
      "uncommitted",
    ),
  );
}

export function shareSpawnedCompanionSenses(
  input: Parameters<typeof shareSpawnedCompanionSensesStateOnly>[0],
): BattleResolutionResult {
  return battleResolutionWithExecutionSnapshot(
    input.state,
    shareSpawnedCompanionSensesStateOnly(input),
  );
}

export function openCreatureFallsInterruptWindow(
  input: Parameters<typeof openCreatureFallsInterruptWindowStateOnly>[0],
): BattleResolutionResult {
  return battleResolutionWithExecutionSnapshot(
    input.state,
    openCreatureFallsInterruptWindowStateOnly(input),
  );
}

export function resolveFallingCreatureMitigationLanding(
  input: Parameters<typeof resolveFallingCreatureMitigationLandingStateOnly>[0],
): ReturnType<typeof resolveFallingCreatureMitigationLandingStateOnly> {
  return resultWithExecutionSnapshot(
    resolveFallingCreatureMitigationLandingStateOnly(input),
  );
}

export function resolveFallDamageLanding(
  input: Parameters<typeof resolveFallDamageLandingStateOnly>[0],
): ReturnType<typeof resolveFallDamageLandingStateOnly> {
  const result = resolveFallDamageLandingStateOnly(input);
  return result.tag === "invalid"
    ? resultWithExecutionSnapshot(result)
    : resultWithExecutionSnapshot({
        ...result,
        state: stateAfterCompletedProcedure(result.state),
      });
}

export function resolveFlySpeedGrantEndFallCleanup(
  input: Parameters<typeof resolveFlySpeedGrantEndFallCleanupStateOnly>[0],
): ReturnType<typeof resolveFlySpeedGrantEndFallCleanupStateOnly> {
  const result = resolveFlySpeedGrantEndFallCleanupStateOnly(input);
  return result.tag === "notAloft" || result.tag === "canStopFall"
    ? resultWithExecutionSnapshot({
        ...result,
        state: stateAfterCompletedProcedure(result.state),
      })
    : resultWithExecutionSnapshot(result);
}

export function resolveReplayContinuationFromState(
  state: BattleState,
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
  fills: readonly BattleFill[],
): BattleResolutionResult {
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    state,
    resolveReplayContinuationFromStateWithRegistry({
      state,
      continuation,
      handledInterruptOccurrence,
      fills,
      execution: replayContinuationExecution(executionRegistry),
    }),
  );
}

function replayContinuationExecution(
  executionRegistry: ReturnType<typeof spellProcedureExecutionRegistry>,
): ReplayContinuationExecution {
  return ReplayContinuationExecution.fromExecutionRegistry(
    executionRegistry,
    (admitted, boundExecutionRegistry) =>
      resolveAdmittedReplayContinuationSubject(
        admitted,
        boundExecutionRegistry,
        BATTLE_ATTACK_ROUTE_RESOLVERS,
      ),
  );
}

/**
 * The acts the current actor can take. A caller with a runtime session passes
 * its `battleObserverSenses` (`battleObserverSensesForContext`), so that
 * choices of a creature the actor sees count every sense; without them only the
 * senses the battle state records count.
 */
export function discoverBattleActCandidates(
  state: BattleState,
  battleObserverSenses?: BattleObserverSenses,
): readonly BattleActDiscoveryCandidate[] {
  const executionRegistry = spellProcedureExecutionRegistry();
  const candidates = discoverBattleActCandidatesWithExecutionRegistry(
    state,
    executionRegistry,
    battleObserverSenses,
  );
  return [
    ...candidates,
    ...metamagicPairActCandidates({
      state,
      candidates,
      initialHoles: (subject) => initialHolesForSubject(state, subject),
    }),
  ];
}

// The holes resolution asks for first, or null when it doesn't admit the
// subject.
function initialHolesForSubject(
  state: BattleState,
  subject: BattleSubject,
): readonly BattleHole[] | null {
  const admission = admitBattleResolutionInput({ state, subject, fills: [] });
  if (admission.tag !== "admitted") return null;
  const result = resolveAdmittedBattleSubject(admission.input);
  if (result.tag === "invalid") return null;
  if (result.tag !== "needsHoles") return [];
  return result.frontier.kind === "holes"
    ? result.frontier.holes
    : [result.frontier.decisionHole];
}

export function battleSnapshotProjection(state: BattleState): {
  readonly snapshot: ReturnType<typeof snapshotBattleFromState>;
} {
  return battleSnapshotProjectionFromState(state);
}

export function snapshotBattle(
  state: BattleState,
): ReturnType<typeof snapshotBattleFromState> {
  return snapshotBattleFromState(state);
}

function battleResolutionWithExecutionSnapshot(
  inputState: BattleState,
  mechanicalResult: BattleResolutionResult,
  handledInterruptTrigger?: BattleInterruptTrigger,
): BattleResolutionResult {
  const result = withThrownWeaponDropsReported({
    stateBefore: inputState,
    result: mechanicalResult,
  });
  const resolvedSubjectPhase =
    result.tag === "resolved"
      ? completedReportedReadyResumePhase(inputState, result.state)
      : undefined;
  const pendingSubject = pendingSubjectForResolution(result);
  const continuation = continuationMetadata(
    result,
    handledInterruptTrigger,
    pendingSubject,
  );
  const phasedResult =
    result.tag === "invalid"
      ? result
      : {
          ...result,
          state: {
            ...result.state,
            subjectResolutionPhase:
              result.tag === "needsHoles"
                ? pendingSubject === null
                  ? inputState.subjectResolutionPhase
                  : {
                      kind: "subjectContinuation" as const,
                      subject: battleSubjectForReplay(pendingSubject),
                      ...optionalProperty(
                        "admittedMovement",
                        continuation.admittedMovement,
                      ),
                      ...acceptedSubjectReplayEvidence(continuation),
                      ...optionalProperty(
                        "objectOutcomes",
                        continuation.objectOutcomes,
                      ),
                      ...(continuation.handledInterruptTrigger !== undefined
                        ? {
                            handledInterruptTrigger:
                              continuation.handledInterruptTrigger,
                          }
                        : {}),
                    }
                : (resolvedSubjectPhase ?? {
                    kind: "subjectSelection" as const,
                  }),
          },
        };
  return snapshotBattleProcedureResolution(inputState, phasedResult);
}

function snapshotBattleProcedureResolution(
  inputState: BattleState,
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag === "invalid") {
    return { ...result, snapshot: snapshotBattleFromState(inputState) };
  }
  if (result.tag === "resolved") return completeBattleResolution(result);
  const state = battleStateWithoutTerminalAttunementBenefits(result.state);
  return resultWithCommittedState(
    inputState,
    { ...result, state, snapshot: snapshotBattleFromState(state) },
    normalizeBattleHolds,
  );
}

export function completeBattleResolution(
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag !== "resolved") return result;
  const state = stateAfterCompletedProcedure(
    stateWithDueMeleeHitRetaliatoryDamage(result.state),
  );
  return { ...result, state, snapshot: snapshotBattleFromState(state) };
}

/** The battle without the grapples and other holds that have ended. */
function normalizeBattleHolds(state: BattleState): BattleState {
  return normalizeBattleMonsterHolds(normalizeBattleGrapples(state));
}

/**
 * Any procedure can end a grapple: by leaving its grappler Incapacitated, or
 * by taking the body part that holds it, as when a Wild Shape form ends. One
 * that kills a creature ends its attachments.
 */
function stateAfterCompletedProcedure(state: BattleState): BattleState {
  const ended = battleStateWithoutTerminalAttunementBenefits(state);
  return battleStateWithReconciledActionBar(
    normalizeBattleHolds(
      ended.interruptStack.length > 0 ||
        ended.subjectResolutionPhase.kind === "subjectContinuation"
        ? ended
        : battleStateWithRecordedDeaths(advancePastActorWithoutTurns(ended)),
    ),
  );
}

function pendingSubjectForResolution(
  result: BattleResolutionResult,
): BattleSubject | null {
  if (result.tag !== "needsHoles") return null;
  if (result.frontier.kind === "holes") {
    return result.frontier.replaySubject;
  }
  const checkpoint = currentInterruptCheckpoint(result.state);
  return checkpoint === null
    ? null
    : interruptedProcedureSubject(checkpoint.continuation);
}

function continuationMetadata(
  result: BattleResolutionResult,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
  pendingSubject: BattleSubject | null,
): {
  readonly handledInterruptTrigger: BattleInterruptTrigger | undefined;
  readonly admittedMovement: Extract<
    BattleState["subjectResolutionPhase"],
    { readonly kind: "subjectContinuation" }
  >["admittedMovement"];
  readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
} & BattleAcceptedSubjectReplayEvidence {
  if (
    result.tag === "invalid" ||
    result.state.subjectResolutionPhase.kind !== "subjectContinuation"
  ) {
    return {
      handledInterruptTrigger,
      admittedMovement: undefined,
    };
  }
  const phase = result.state.subjectResolutionPhase;
  return {
    ...(pendingSubject !== null &&
    sameBattleSubject(phase.subject, pendingSubject)
      ? {
          ...acceptedSubjectReplayEvidence(phase),
          // A frame of the stack keeps them instead, once there is one.
          ...(result.state.interruptStack.length === 0
            ? optionalProperty("objectOutcomes", phase.objectOutcomes)
            : {}),
        }
      : {}),
    handledInterruptTrigger:
      phase.handledInterruptTrigger ?? handledInterruptTrigger,
    admittedMovement: phase.admittedMovement,
  };
}

function completedReportedReadyResumePhase(
  inputState: BattleState,
  resultState: BattleState,
): BattleState["subjectResolutionPhase"] | undefined {
  const inputFrames = inputState.interruptStack.flatMap((frame) =>
    frame.kind === "interruptCheckpoint" &&
    frame.frame.trigger === "reportedReadyTrigger"
      ? [frame.frame]
      : [],
  );
  const remainingFrameCount = resultState.interruptStack.filter(
    (frame) =>
      frame.kind === "interruptCheckpoint" &&
      frame.frame.trigger === "reportedReadyTrigger",
  ).length;
  const resumePhase =
    inputFrames.slice(remainingFrameCount)[0]?.resumeSubjectResolutionPhase;
  return resumePhase?.kind === "subjectContinuation" &&
    (!sameCombatantRoster(inputState, resultState) ||
      !resultState.combatants.has(resumePhase.subject.actorId) ||
      participantTakesNoTurns(resultState, resumePhase.subject.actorId))
    ? { kind: "subjectSelection" }
    : resumePhase;
}

function sameCombatantRoster(left: BattleState, right: BattleState): boolean {
  return (
    left.combatants.size === right.combatants.size &&
    [...left.combatants.keys()].every((combatantId) =>
      right.combatants.has(combatantId),
    )
  );
}

function resultWithExecutionSnapshot<
  Result extends {
    readonly state: BattleState;
    readonly snapshot: BattleSnapshot;
  },
>(result: Result): Result {
  return {
    ...result,
    snapshot: snapshotBattleFromState(result.state),
  };
}
