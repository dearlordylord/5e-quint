import { MoveDamageRoute } from "./move-damage-deployment.ts";
import { battleObserverSensesForContext } from "./creature-perception-communication.ts";
import { stateWithDueMeleeHitRetaliatoryDamage } from "./battle-reducer/melee-hit-retaliatory-damage.ts";
import type { BattleObserverSenses } from "./battle-reducer/observer-sight.ts";
import { interruptCheckpointIdentity } from "./battle-reducer/interrupt-checkpoint-identity.ts";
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
  BattleInterruptCheckpoint,
  BattleInterruptedProcedure,
  BattleResolutionInput,
  BattleResolutionResult,
  BattleSnapshot,
  BattleState,
  BattleInterruptRouteOptions,
} from "./battle-state-execution.ts";
import type { BattleSubject } from "./battle-subjects.ts";
import {
  battleSubjectForReplay,
  sameBattleSubject,
} from "./battle-subjects.ts";
import {
  endTurn as endTurnWithRegistry,
  resolveAdmittedBattleSubject as resolveAdmittedBattleSubjectWithRegistry,
  resolveRoutedBattleInterrupt as resolveBattleInterruptWithRegistry,
  resolveAdmittedReplayContinuationSubject,
  resolveContinuedSubjectCompletion,
} from "./battle-reducer/dispatcher.ts";
import {
  openCreatureFallsInterruptWindow as openCreatureFallsInterruptWindowStateOnly,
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
import { actsPossibleInSoundlessAreas } from "./battle-reducer/soundless-area-cast-discovery.ts";
import { metamagicPairActCandidates } from "./battle-reducer/metamagic-pair-discovery.ts";
import { admitBattleResolutionInput } from "./battle-reducer/resolution-admission.ts";
import {
  battleSnapshotProjection as battleSnapshotProjectionFromState,
  snapshotBattle as snapshotBattleFromState,
  currentInterruptCheckpoint,
} from "./battle-reducer/battle-snapshot.ts";
import { interruptedProcedureSubject } from "./battle-reducer/subject-continuation-phase.ts";
import { battleWithoutLeavingSummonedCreatures } from "./battle-reducer/summoned-creature-departure.ts";
import type { SpawnedCompanionWithinCommunicationRangeFact } from "./companion-communication.ts";
import { spawnedCompanionLifecycleExecutionFactsForOwner } from "./companion-reaction-feature-facts.ts";
import type { CombatantId } from "./identity.ts";
import { ATTACK_RESOLVERS } from "./battle-reducer/attack-main.ts";
import { withThrownWeaponDropsReported } from "./battle-reducer/thrown-weapon-release.ts";
import { resolveMonkFocusFlurryOfBlowsStrike } from "./battle-reducer/monk-flurry-attack.ts";
import { resolvePactOfTheChainFamiliarReactionAttack } from "./companion-reaction-attack.ts";
import type { BattleAttackRouteResolvers } from "./battle-reducer/attack-resolvers.ts";
import {
  battleStateWithRecordedDeaths,
  battleStateWithoutTerminalAttunementBenefits,
} from "./battle-reducer/creature-death.ts";
import { participantTakesNoTurns } from "./battle-reducer/turn-order-advance.ts";
import { battleStateWithUnconsciousDrops } from "./battle-reducer/unconscious-drop.ts";
import { advancePastActorWithoutTurns } from "./battle-reducer/turn-boundary-lifecycle.ts";
import { resultWithCommittedState } from "./battle-reducer/committed-result-state.ts";
import { normalizeBattleMonsterHolds } from "./battle-reducer/monster-holds.ts";
import { normalizeBattleGrapples } from "./battle-reducer/creature-state-leaves.ts";
import type { BattleProcedureRoute } from "./battle-procedure-route.ts";
import { isDeferredCoreReturn } from "./battle-core-wait.ts";
import { battleStateWithReconciledActionBar } from "./battle-reducer/turn-action-bar.ts";

const BATTLE_ATTACK_ROUTE_RESOLVERS = {
  ...ATTACK_RESOLVERS,
  resolveMonkFocusFlurryOfBlowsStrike,
  resolvePactOfTheChainFamiliarReactionAttack,
} satisfies BattleAttackRouteResolvers;

/** Resolves a subject outside a transaction, where no Move names a route. */
export function resolveAdmittedBattleSubject(
  input: AdmittedBattleResolutionInput,
): BattleResolutionResult {
  return resolveRoutedBattleSubject(input, MoveDamageRoute.native);
}

export function resolveRoutedBattleSubject(
  input: AdmittedBattleResolutionInput,
  moveDamageRoute: MoveDamageRoute,
  options: BattleInterruptRouteOptions = {},
  procedureRoute?: BattleProcedureRoute,
): BattleResolutionResult {
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    input.state,
    resolveAdmittedBattleSubjectWithRegistry(
      input,
      executionRegistry,
      BATTLE_ATTACK_ROUTE_RESOLVERS,
      moveDamageRoute,
      options,
      procedureRoute,
    ),
    "handledInterruptTrigger" in options
      ? options.handledInterruptTrigger
      : undefined,
  );
}

type ContinuedBattleSubject = {
  readonly procedureRoute?: BattleProcedureRoute;
  readonly inputState: BattleState;
  readonly result: BattleResolutionResult;
  readonly subject: BattleSubject;
  readonly battleObserverSenses: BattleObserverSenses | undefined;
};

/** Completes a subject outside a transaction, where no Move names a route. */
export function completeContinuedBattleSubject(
  input: ContinuedBattleSubject,
): BattleResolutionResult {
  return completeRoutedBattleSubject({
    ...input,
    moveDamageRoute: MoveDamageRoute.native,
  });
}

/** Completes a subject that went on by itself, and the Reaction that it was. */
export function completeRoutedBattleSubject(
  input: ContinuedBattleSubject & { readonly moveDamageRoute: MoveDamageRoute },
): BattleResolutionResult {
  const completed = resolveContinuedSubjectCompletion({
    ...input,
    executionRegistry: spellProcedureExecutionRegistry(),
    attackResolvers: BATTLE_ATTACK_ROUTE_RESOLVERS,
  });
  return completed === input.result
    ? completeBattleResolution(completed)
    : battleResolutionWithExecutionSnapshot(input.inputState, completed);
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
  return resolveComposedBattleInterrupt(
    { state, fill },
    MoveDamageRoute.native,
  );
}

export function resolveBattleInterruptForRuntimeSession(
  session: import("./battle-runtime-context.ts").BattleRuntimeSession,
  fill: BattleInterruptDecisionFill,
  moveDamageRoute: MoveDamageRoute,
  procedureRoute?: BattleProcedureRoute,
): BattleResolutionResult {
  return resolveComposedBattleInterrupt(
    {
      state: session.state,
      fill,
      battleObserverSenses: battleObserverSensesForContext(session.context),
    },
    moveDamageRoute,
    procedureRoute,
  );
}

function resolveComposedBattleInterrupt(
  input: Parameters<typeof resolveBattleInterruptWithRegistry>[0],
  moveDamageRoute: MoveDamageRoute,
  procedureRoute?: BattleProcedureRoute,
): BattleResolutionResult {
  const executionRegistry = spellProcedureExecutionRegistry();
  return battleResolutionWithExecutionSnapshot(
    input.state,
    resolveBattleInterruptWithRegistry(
      input,
      executionRegistry,
      BATTLE_ATTACK_ROUTE_RESOLVERS,
      moveDamageRoute,
      procedureRoute,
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
          MoveDamageRoute.native,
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
        MoveDamageRoute.native,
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
  const initialHoles = (subject: BattleSubject) =>
    initialHolesForSubject(state, subject);
  return actsPossibleInSoundlessAreas({
    state,
    candidates: [
      ...candidates,
      ...metamagicPairActCandidates({ state, candidates, initialHoles }),
    ],
    initialHoles,
  });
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
  if (isDeferredCoreReturn(mechanicalResult)) return mechanicalResult;
  const result = withThrownWeaponDropsReported({
    stateBefore: inputState,
    result: mechanicalResult,
  });
  if (result.tag === "invalid")
    return { ...result, snapshot: snapshotBattleFromState(inputState) };
  if (result.tag === "resolved")
    return completedResolutionWithExecutionSnapshot(inputState, result);
  const state = battleStateWithoutTerminalAttunementBenefits({
    ...result.state,
    subjectResolutionPhase: pendingSubjectResolutionPhase(
      inputState,
      result,
      handledInterruptTrigger,
    ),
  });
  return resultWithCommittedState(
    inputState,
    { ...result, state, snapshot: snapshotBattleFromState(state) },
    normalizeBattleHolds,
  );
}

function completedResolutionWithExecutionSnapshot(
  inputState: BattleState,
  result: Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
): BattleResolutionResult {
  if (result.completion?.kind === "returnToInvocation") {
    const phase = result.state.subjectResolutionPhase;
    if (
      phase.kind !== "subjectContinuation" ||
      !sameBattleSubject(phase.subject, result.completion.subject)
    )
      return {
        tag: "invalid",
        reason: "staleSubject",
        message: "Invocation return has no matching unfinished caller.",
        snapshot: snapshotBattleFromState(inputState),
      };
    return completeBattleResolution(result);
  }
  return completeBattleResolution({
    ...result,
    state: {
      ...result.state,
      subjectResolutionPhase: completedReportedReadyResumePhase(
        inputState,
        result.state,
      ) ?? { kind: "subjectSelection" },
    },
  });
}

function completeBattleResolution(
  result: BattleResolutionResult,
): BattleResolutionResult {
  if (result.tag !== "resolved") return result;
  const state = stateAfterCompletedProcedure(
    stateWithDueMeleeHitRetaliatoryDamage(result.state),
  );
  return { ...result, state, snapshot: snapshotBattleFromState(state) };
}

/**
 * The battle without the grapples and other holds that have ended, and with
 * what an Unconscious creature held on the ground. It falls at once, also while
 * an act of the creature's own goes on (ASSUMPTIONS A190) and may wake it.
 */
function normalizeBattleHolds(state: BattleState): BattleState {
  return battleStateWithUnconsciousDrops(
    normalizeBattleMonsterHolds(normalizeBattleGrapples(state)),
  );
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
      battleWithoutLeavingSummonedCreatures(
        ended.interruptStack.length > 0 ||
          ended.subjectResolutionPhase.kind === "subjectContinuation"
          ? ended
          : battleStateWithRecordedDeaths(advancePastActorWithoutTurns(ended)),
      ),
    ),
  );
}

function pendingSubjectForResolution(
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
): BattleSubject | null {
  if (result.frontier.kind === "holes") {
    return result.frontier.replaySubject;
  }
  const checkpoint = currentInterruptCheckpoint(result.state);
  return checkpoint === null
    ? null
    : interruptedProcedureSubject(checkpoint.continuation);
}

function pendingSubjectResolutionPhase(
  inputState: BattleState,
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
  handledInterruptTrigger: BattleInterruptTrigger | undefined,
): BattleState["subjectResolutionPhase"] {
  const pendingSubject = pendingSubjectForResolution(result);
  if (pendingSubject === null) return inputState.subjectResolutionPhase;
  const phase = result.state.subjectResolutionPhase;
  if (phase.kind !== "subjectContinuation") {
    return {
      kind: "subjectContinuation",
      subject: battleSubjectForReplay(pendingSubject),
      ...optionalProperty("handledInterruptTrigger", handledInterruptTrigger),
    };
  }
  const sameSubject = sameBattleSubject(phase.subject, pendingSubject);
  return {
    kind: "subjectContinuation",
    subject: battleSubjectForReplay(pendingSubject),
    ...optionalProperty("admittedMovement", phase.admittedMovement),
    ...(sameSubject ? acceptedSubjectReplayEvidence(phase) : {}),
    // A frame of the stack keeps the outcomes once there is one.
    ...optionalProperty(
      "objectOutcomes",
      sameSubject && result.state.interruptStack.length === 0
        ? phase.objectOutcomes
        : undefined,
    ),
    ...optionalProperty(
      "handledInterruptTrigger",
      phase.handledInterruptTrigger ?? handledInterruptTrigger,
    ),
  };
}

/**
 * Where play resumes when a report of a Ready trigger is over: at the subject
 * it was reported in, which still waits. Play doesn't resume there when the
 * window around the report closed with it, as it does once the Reaction leaves
 * that window nobody to ask: its subject has then gone on to its own end.
 */
function completedReportedReadyResumePhase(
  inputState: BattleState,
  resultState: BattleState,
): BattleState["subjectResolutionPhase"] | undefined {
  const open = new Set(
    interruptCheckpoints(resultState).map(interruptCheckpointIdentity),
  );
  const outermostClosed = interruptCheckpoints(inputState).find(
    (checkpoint) => !open.has(interruptCheckpointIdentity(checkpoint)),
  );
  if (outermostClosed?.trigger !== "reportedReadyTrigger") return undefined;
  const resumePhase = outermostClosed.resumeSubjectResolutionPhase;
  return resumePhase.kind === "subjectContinuation" &&
    (!sameCombatantRoster(inputState, resultState) ||
      !resultState.combatants.has(resumePhase.subject.actorId) ||
      participantTakesNoTurns(resultState, resumePhase.subject.actorId))
    ? { kind: "subjectSelection" }
    : resumePhase;
}

/** The Reaction windows that are open, the outermost first. */
function interruptCheckpoints(
  state: BattleState,
): readonly BattleInterruptCheckpoint[] {
  return state.interruptStack.flatMap((frame) =>
    frame.kind === "interruptCheckpoint" ? [frame.frame] : [],
  );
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
