import { stateForSubjectContinuation } from "./subject-continuation-phase.ts";
import { reactionCommandIssue } from "./reaction-command.ts";
import {
  isDeferredCoreReturn,
  matchesCoreWaitOuter,
  matchesCoreWaitWindow,
  coreWaitRemainsOpen,
  withCoreControl,
  type CoreWaitBinding,
} from "../battle-core-wait.ts";
import type { BattleProcedureRoute } from "../battle-procedure-route.ts";
import { interruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { continueWithObjectOutcomes } from "./retained-object-outcomes.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.PRONE_TARGET_ROLL_MODE
// KERNEL-COVERAGE: runtime-owner BATTLE.REACTION.OFFER_DECLINE_RESUME BATTLE.PROTOCOL.INTERRUPT_STACK_RESUME_REPLAY BATTLE.STAT_BLOCK.OPPORTUNITY_ATTACK_REACTION_PER_HEAD

import { optionalProperty } from "../optional-property.ts";
import { Match, Result } from "effect";
import { battleStateAwaitingFallLanding } from "./environmental-fall-procedures.ts";
import {
  damageAmount as toDamageAmount,
  type ReadonlyNonEmptyArray,
} from "@dnd/shared/types";
import {
  type BattleSubject,
  readiedAttackWeaponChangesEqual,
  sameBattleSubject,
} from "../battle-subjects.ts";
import { interruptChoiceResponderId } from "../battle-state-execution.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleAttackDamageEvent,
  BattleReactionCommand,
  BattleReactionRollReduction,
  BattleAttackHitContinuation,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleActiveInterruptProcedure,
  BattleInterruptCheckpoint,
  BattleInterruptDecision,
  BattleInterruptProcedureChoice,
  BattleInterruptProcedureModifierChoice,
  BattleInterruptProcedureSelection,
  BattleInterruptRouteOptions,
  BattleInterruptedProcedure,
  BattleReactionModifierChoice,
  BattleCreatureState,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import type { CombatantId } from "../identity.ts";
import {
  attackDamageEventEntries,
  damageAmountByTypeEntriesAfterScalarReduction,
} from "./attack-damage-events.ts";
import { INTERRUPT_DECISION_HOLE_ID } from "./battle-runtime-protocol.ts";
import {
  currentInterruptCheckpoint,
  snapshotBattle,
  unofferedEligibleResponders,
} from "./battle-snapshot.ts";
import {
  combatantCanTakeOpportunityAttackReaction,
  combatantCanTakeReactions,
} from "./creature-state-execution.ts";
import {
  interruptCheckpointFrame,
  stateWithRevisedActiveInterrupt,
  interruptChoices,
  interruptedProcedureReplaysItsAct,
  spendOpportunityAttackReaction,
  spendReaction,
  stateWithUnspentReaction,
} from "./interrupt-execution.ts";
import { copyInterruptCheckpointIdentity } from "./interrupt-checkpoint-identity.ts";
import { interruptAttackExecutionSelectionsEqual } from "./movement-speed.ts";
import {
  reactionModifierReductionRoll,
  reactionRollOrDamageReductionChoices,
  spendReactionModifierResource,
} from "./reaction-modifiers.ts";
import { admitBattleResolutionInput } from "./resolution-admission.ts";
import type { BattleObserverSenses } from "./observer-sight.ts";
import { reactionSightIssue } from "./reaction-reduction-sight.ts";
import { invalidResult } from "./result-helpers.ts";
import { releasePendingSpellSlotUseThisTurn } from "./spell-turn-resources.ts";
import { appendObjectOutcomeAccumulation } from "./object-outcome-accumulation.ts";
import { readiedReleaseWeaponChangeEnd } from "./readied-attack-weapon-change.ts";
import { handledInterruptRouteProjection } from "./replay-continuation.ts";
import { battleContinuationFillEquals } from "./battle-fill-equality.ts";
import { withoutCurrentFrame } from "./without-current-frame.ts";

const admittedActiveInterruptProcedure = Symbol(
  "AdmittedActiveInterruptProcedure",
);

export type AdmittedActiveInterruptProcedure = {
  readonly input: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: Extract<
    BattleInterruptRouteOptions,
    { readonly replayingInterruptedProcedure: true }
  >;
  readonly [admittedActiveInterruptProcedure]: true;
};

type ResolveActiveInterruptSubject = (
  admitted: AdmittedActiveInterruptProcedure,
) => BattleResolutionResult;

type ResumeInterruptContinuation = (input: {
  readonly state: BattleState;
  readonly continuation: BattleInterruptedProcedure;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
}) => BattleResolutionResult;

export class InterruptLifecycleExecution {
  private constructor(
    private readonly subjectResolver: ResolveActiveInterruptSubject,
    private readonly continuationResumer: ResumeInterruptContinuation,
    /** The session's senses, for the Reactions that need to see a creature. */
    readonly battleObserverSenses: BattleObserverSenses | undefined,
    readonly procedureRoute?: BattleProcedureRoute,
  ) {}

  static fromResolvers(
    subjectResolver: ResolveActiveInterruptSubject,
    continuationResumer: ResumeInterruptContinuation,
    battleObserverSenses: BattleObserverSenses | undefined,
    procedureRoute?: BattleProcedureRoute,
  ): InterruptLifecycleExecution {
    return new InterruptLifecycleExecution(
      subjectResolver,
      continuationResumer,
      battleObserverSenses,
      procedureRoute,
    );
  }

  resolveSubject(
    admitted: AdmittedActiveInterruptProcedure,
  ): BattleResolutionResult {
    return this.subjectResolver(admitted);
  }

  resumeContinuation(input: {
    readonly state: BattleState;
    readonly continuation: BattleInterruptedProcedure;
    readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  }): BattleResolutionResult {
    return this.continuationResumer(input);
  }
}

/** A checkpoint whose active procedure has already completed. */
export type InactiveBattleInterruptCheckpoint =
  BattleInterruptCheckpoint extends infer Checkpoint
    ? Checkpoint extends BattleInterruptCheckpoint
      ? Omit<Checkpoint, "activeInterrupt">
      : never
    : never;

export type BattleInterruptCheckpointReconciliation =
  | {
      readonly tag: "retained";
      readonly state: BattleState;
      readonly frame: InactiveBattleInterruptCheckpoint;
    }
  | {
      readonly tag: "closed";
      readonly result: BattleResolutionResult;
    }
  | {
      readonly tag: "notReconcilable";
      readonly reason:
        | "checkpointMissing"
        | "checkpointChanged"
        | "activeProcedurePending";
    };

type InterruptDecisionFill = Extract<
  BattleFill,
  { readonly kind: "interruptDecision" }
>;

type InterruptLifecycleDecisionOutcome =
  | {
      readonly tag: "withoutInterruptRoute";
      readonly result: BattleResolutionResult;
    }
  | {
      readonly tag: "withInterruptRoute";
      readonly result: BattleResolutionResult;
    };

type ResolvedInterruptOutcomeSource = Pick<
  Extract<BattleResolutionResult, { readonly tag: "resolved" }>,
  | "objectDamages"
  | "objectIgnitions"
  | "droppedObjects"
  | "shovePushes"
  | "movements"
>;

function spendCommandedInterruptReaction(
  state: BattleState,
  command: Extract<
    BattleInterruptDecision,
    { readonly kind: "resolve" }
  >["reactionCommand"],
): BattleState {
  return command === undefined
    ? state
    : spendReaction(state, command.controllerId);
}

function spendInterruptChoiceReaction(
  state: BattleState,
  cost: ReturnType<typeof interruptChoiceTurnResource>,
  responderId: CombatantId,
): BattleState {
  return cost === "opportunityAttackReaction"
    ? spendOpportunityAttackReaction(state, responderId)
    : spendReaction(state, responderId);
}

function resolveAdmittedInterruptModifier(
  input: Parameters<typeof resolveInterruptLifecycleDecision>[0],
  frame: BattleInterruptCheckpoint,
  admittedChoice: Extract<
    AdmittedInterruptChoice,
    { readonly tag: "modifier" }
  >,
  commandedState: BattleState,
): InterruptLifecycleDecisionOutcome {
  const currentChoice = reactionRollOrDamageReductionChoices(
    input.state,
    frame,
    input.execution.battleObserverSenses,
  ).find(
    (candidate): candidate is BattleInterruptProcedureModifierChoice =>
      candidate.kind === "reactionModifier" &&
      candidate.responderId === admittedChoice.choice.responderId &&
      candidate.modifier.procedureRef ===
        admittedChoice.choice.modifier.procedureRef &&
      candidate.modifier.kind === admittedChoice.choice.modifier.kind,
  );
  if (currentChoice === undefined) {
    return withoutInterruptRoute(
      invalidResult(
        input.state,
        "staleSubject",
        "The selected Reaction modifier is no longer bound to this responder.",
      ),
    );
  }
  if (readiedSpellReplayRejectsDamageReduction(frame, currentChoice)) {
    return withoutInterruptRoute(
      invalidResult(
        input.state,
        "unsupportedActOption",
        "This Ready spell release cannot carry an attack damage reduction past the defense window.",
      ),
    );
  }
  const sightIssue = reactionSightIssue({
    state: input.state,
    choice: currentChoice,
    sightFacts: admittedChoice.selection.sightFacts,
    battleObserverSenses: input.execution.battleObserverSenses,
  });
  if (sightIssue !== null)
    return withoutInterruptRoute(
      invalidResult(input.state, "invalidFill", sightIssue),
    );
  const result = resolveReactionRollOrDamageReduction({
    state: commandedState,
    frame,
    choice: currentChoice,
    selection: admittedChoice.selection,
    execution: input.execution,
  });
  return withInterruptRoute(
    result.tag === "invalid"
      ? invalidResult(input.state, result.reason, result.message)
      : result,
  );
}

function readiedSpellReplayRejectsDamageReduction(
  frame: BattleInterruptCheckpoint,
  choice: BattleInterruptProcedureModifierChoice,
): boolean {
  return (
    choice.modifier.kind === "attackDamageReduction" &&
    frame.trigger === "attackHit" &&
    frame.continuation.kind === "replay" &&
    frame.continuation.subject.tag === "runtimeCommand" &&
    frame.continuation.subject.command === "releaseReadiedSpell"
  );
}

type InterruptDecisionInput = {
  readonly state: BattleState;
  readonly fill: InterruptDecisionFill;
};
type RejectedInterruptDecision = Extract<
  BattleResolutionResult,
  { readonly tag: "invalid" }
>;

function interruptDecisionContext(input: InterruptDecisionInput): Result.Result<
  {
    readonly frame: BattleInterruptCheckpoint;
    readonly responder: BattleCreatureState;
  },
  RejectedInterruptDecision
> {
  const frame = currentInterruptCheckpoint(input.state);
  if (frame === null) {
    return Result.fail(
      invalidResult(
        input.state,
        "staleSubject",
        "No interrupt checkpoint is pending.",
      ),
    );
  }
  if (frame.activeInterrupt !== undefined) {
    return Result.fail(
      invalidResult(
        input.state,
        "staleSubject",
        "The active interrupt procedure must be resolved before another interrupt decision.",
      ),
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (input.fill.holeId !== INTERRUPT_DECISION_HOLE_ID) {
    return Result.fail(
      invalidResult(
        input.state,
        "invalidFill",
        "Interrupt decision fill does not match the pending interrupt checkpoint.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */

  const responder = input.state.combatants.get(input.fill.value.responderId);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (
    responder === undefined ||
    !unofferedEligibleResponders(frame).includes(input.fill.value.responderId)
  ) {
    return Result.fail(
      invalidResult(
        input.state,
        "invalidFill",
        "Interrupt decision responder is not eligible for the pending interrupt checkpoint.",
      ),
    );
  }
  /* v8 ignore stop -- @preserve */

  return Result.succeed({ frame, responder });
}

function admitInterruptDecision(input: InterruptDecisionInput):
  | { readonly tag: "decline"; readonly frame: BattleInterruptCheckpoint }
  | {
      readonly tag: "resolve";
      readonly frame: BattleInterruptCheckpoint;
      readonly admittedChoice: AdmittedInterruptChoice;
      readonly choiceTurnResource: BattleInterruptChoiceTurnResource;
      readonly command: BattleReactionCommand | undefined;
    }
  | RejectedInterruptDecision {
  const context = interruptDecisionContext(input);
  if (Result.isFailure(context)) return context.failure;
  const { frame, responder } = context.success;

  if (input.fill.value.kind === "decline") return { tag: "decline", frame };

  const admittedChoice = admittedInterruptChoice(frame, input.fill.value);
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (admittedChoice === null) {
    return invalidResult(
      input.state,
      "invalidFill",
      "Interrupt choice is not admitted for the pending interrupt checkpoint.",
    );
  }
  /* v8 ignore stop -- @preserve */
  const choiceTurnResource = interruptChoiceTurnResource(admittedChoice.choice);
  if (
    interruptChoiceReactionIsUnavailable(
      input.state,
      choiceTurnResource,
      responder,
    )
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Selected responder cannot currently take a Reaction.",
    );
  }
  const command = input.fill.value.reactionCommand;
  const commandIssue = reactionCommandIssue(
    input.state,
    responder.combatantId,
    command,
  );
  if (commandIssue !== null)
    return invalidResult(input.state, "invalidFill", commandIssue);
  return { tag: "resolve", frame, admittedChoice, choiceTurnResource, command };
}

export function offeredInterruptProcedureForSelection(input: {
  readonly state: BattleState;
  readonly fill: InterruptDecisionFill;
}) {
  const admitted = admitInterruptDecision(input);
  if (admitted.tag !== "resolve" || admitted.admittedChoice.tag !== "procedure")
    return undefined;
  return {
    subject: admitted.admittedChoice.choice.subject,
    checkpoint: interruptCheckpointIdentity(admitted.frame),
  };
}

export function procedureRouteForInterrupt(
  frame: BattleInterruptCheckpoint,
  subject: BattleSubject,
  route: BattleProcedureRoute | undefined,
): BattleProcedureRoute | undefined {
  if (
    route === undefined ||
    route.checkpoint !== interruptCheckpointIdentity(frame) ||
    !sameBattleSubject(route.subject, subject)
  )
    return undefined;
  return route;
}

export function resolveInterruptLifecycleDecision(input: {
  readonly state: BattleState;
  readonly fill: InterruptDecisionFill;
  readonly execution: InterruptLifecycleExecution;
}): InterruptLifecycleDecisionOutcome {
  const decision = admitInterruptDecision(input);
  if (decision.tag === "invalid") return withoutInterruptRoute(decision);
  if (decision.tag === "decline") {
    return withInterruptRoute(
      advanceInterruptCheckpointAfterResponder({
        state: input.state,
        frame: decision.frame,
        responderId: input.fill.value.responderId,
        execution: input.execution,
      }),
    );
  }
  const { frame, admittedChoice, choiceTurnResource, command } = decision;
  const commandedState = spendCommandedInterruptReaction(input.state, command);
  if (admittedChoice.tag === "modifier") {
    return resolveAdmittedInterruptModifier(
      input,
      frame,
      admittedChoice,
      commandedState,
    );
  }

  const choice = admittedChoice.choice;

  const activeFrame: BattleInterruptCheckpoint = {
    ...frame,
    activeInterrupt: {
      responderId: input.fill.value.responderId,
      ...optionalProperty(
        "procedureRouteId",
        procedureRouteForInterrupt(
          frame,
          choice.subject,
          input.execution.procedureRoute,
        )?.id,
      ),
      ...optionalProperty("reactionCommand", command),
      subject: choice.subject,
      fills: admittedChoice.selection.fills,
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyCommitCheckpoint",
        spatialMeleeSpellAttackProxyCommitCheckpoint(frame),
      ),
    },
  };
  copyInterruptCheckpointIdentity(frame, activeFrame);

  const stateWithActiveInterrupt: BattleState = {
    ...commandedState,
    interruptStack: [
      ...input.state.interruptStack.slice(0, -1),
      interruptCheckpointFrame(activeFrame),
    ],
  };
  const activeState = spendInterruptChoiceReaction(
    stateWithActiveInterrupt,
    choiceTurnResource,
    input.fill.value.responderId,
  );
  const admission = admitBattleResolutionInput({
    state: activeState,
    subject: choice.subject,
    fills: admittedChoice.selection.fills,
  });
  if (admission.tag === "staleCharacterProcedure") {
    return withInterruptRoute(
      invalidResult(
        input.state,
        "staleSubject",
        "The selected interrupt procedure is no longer bound to its responder.",
      ),
    );
  }
  const interruptResult = input.execution.resolveSubject({
    input: admission.input,
    interruptRouteOptions: {
      replayingInterruptedProcedure: true,
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyCommitCheckpoint",
        spatialMeleeSpellAttackProxyCommitCheckpoint(frame),
      ),
      ...optionalProperty(
        "siphoningSpellCastCommitCheckpoint",
        siphoningSpellCastCommitCheckpoint(frame),
      ),
    },
    [admittedActiveInterruptProcedure]: true,
  });
  if (interruptResult.tag === "invalid") {
    return withInterruptRoute(
      invalidResult(
        input.state,
        interruptResult.reason,
        interruptResult.message,
      ),
    );
  }
  return withInterruptRoute(
    completeResolvedActiveInterruptIfPending(interruptResult, input.execution),
  );
}

/** A selected reduction, once it is still bound and its sight rule is met. */

function interruptChoiceReactionIsUnavailable(
  state: BattleState,
  resource: ReturnType<typeof interruptChoiceTurnResource>,
  responder: BattleCreatureState,
): boolean {
  return resource === "opportunityAttackReaction"
    ? !combatantCanTakeOpportunityAttackReaction(state, responder)
    : !combatantCanTakeReactions(state, responder);
}

function spatialMeleeSpellAttackProxyCommitCheckpoint(
  frame: BattleInterruptCheckpoint,
) {
  return frame.continuation.kind === "replay"
    ? frame.continuation.spatialMeleeSpellAttackProxyCommitCheckpoint
    : undefined;
}
function siphoningSpellCastCommitCheckpoint(frame: BattleInterruptCheckpoint) {
  return frame.continuation.kind === "replay"
    ? frame.continuation.siphoningSpellCastCommitCheckpoint
    : undefined;
}

/**
 * Reconcile an inactive checkpoint after a nested procedure changed state.
 *
 * This intentionally computes choices directly from the post-procedure state;
 * unlike opening a checkpoint, reconciliation does not reserve a resource or
 * restart trigger admission. If no unoffered choice remains, the checkpoint
 * is closed through the same continuation path as an ordinary decline.
 */
export function reconcileInterruptCheckpointAfterStateChange(input: {
  readonly state: BattleState;
  readonly frame: InactiveBattleInterruptCheckpoint;
  readonly execution: InterruptLifecycleExecution;
  readonly completedMovements?: ResolvedInterruptOutcomeSource["movements"];
}): BattleInterruptCheckpointReconciliation {
  const currentFrame = currentInterruptCheckpoint(input.state);
  if (currentFrame === null) {
    return { tag: "notReconcilable", reason: "checkpointMissing" };
  }
  if (currentFrame !== input.frame) {
    return { tag: "notReconcilable", reason: "checkpointChanged" };
  }
  if (currentFrame.activeInterrupt !== undefined) {
    return { tag: "notReconcilable", reason: "activeProcedurePending" };
  }

  const offeredResponders = new Set(input.frame.offeredResponders);
  const choices = interruptChoices(
    input.state,
    input.frame,
    input.execution.battleObserverSenses,
  ).filter(
    (choice) => !offeredResponders.has(interruptChoiceResponderId(choice)),
  );
  const eligibleResponders = [
    ...new Set(choices.map(interruptChoiceResponderId)),
  ];
  const reconciledFrame = reconciledInterruptCheckpoint(
    input.frame,
    choices,
    eligibleResponders,
    input.frame.offeredResponders,
    input.completedMovements,
  );
  if (choices.length === 0) {
    return {
      tag: "closed",
      result: closeInterruptCheckpoint({
        state: input.state,
        frame: reconciledFrame,
        execution: input.execution,
      }),
    };
  }
  const nextState: BattleState = {
    ...input.state,
    interruptStack: [
      ...input.state.interruptStack.slice(0, -1),
      interruptCheckpointFrame(reconciledFrame),
    ],
  };
  return { tag: "retained", state: nextState, frame: reconciledFrame };
}

function withoutInterruptRoute(
  result: BattleResolutionResult,
): InterruptLifecycleDecisionOutcome {
  return { tag: "withoutInterruptRoute", result };
}

function withInterruptRoute(
  result: BattleResolutionResult,
): InterruptLifecycleDecisionOutcome {
  return { tag: "withInterruptRoute", result };
}

export function resolveActiveInterruptProcedure(input: {
  readonly resolution: AdmittedBattleResolutionInput;
  readonly execution: InterruptLifecycleExecution;
}): BattleResolutionResult {
  const frame = currentInterruptCheckpoint(input.resolution.state);
  const activeInterrupt = frame?.activeInterrupt;
  if (
    frame === null ||
    activeInterrupt === undefined ||
    !sameBattleSubject(input.resolution.subject, activeInterrupt.subject)
  ) {
    return invalidResult(
      input.resolution.state,
      "staleSubject",
      "A pending interrupt checkpoint must be resolved before the interrupted procedure can continue.",
    );
  }
  // Fixed-target reaction attacks carry their exact target distance in the
  // interrupt selection. Preserve that support fact for each continuation;
  // replaying every selection fill would also replay unrelated choices that
  // the continuation may have already consumed.
  const continuationDistanceFills = activeInterrupt.fills
    .filter((fill) => fill.kind === "targetSpatialFacts")
    .filter((fill) =>
      fill.spatialFacts.some((fact) => fact.kind === "attackTargetDistance"),
    );
  // A readied attack's weapon change after it is made once the attack is
  // over, at the landing position the selection or a later answer gave a
  // dropped weapon.
  const recorded = stateRecordingWeaponDropFills(
    input.resolution.state,
    input.resolution.fills,
  );
  const continuationWeaponDropFills = activeInterrupt.fills.filter(
    (fill) =>
      fill.kind === "weaponDropPosition" &&
      !input.resolution.fills.some(
        (submitted) => submitted.holeId === fill.holeId,
      ),
  );
  const continuationResolution = {
    ...input.resolution,
    state: recorded,
    // The transaction owner may already carry the initial spatial fill in its
    // replay vector. Retain it exactly once; duplicate submitted fills still
    // reach native validation unchanged.
    fills: [
      ...continuationDistanceFills.filter(
        (retained) =>
          !input.resolution.fills.some(
            (submitted) =>
              submitted.kind === "targetSpatialFacts" &&
              battleContinuationFillEquals(retained, submitted),
          ),
      ),
      ...continuationWeaponDropFills,
      ...input.resolution.fills,
    ],
  };
  const interruptResult = input.execution.resolveSubject({
    input: continuationResolution,
    interruptRouteOptions: {
      replayingInterruptedProcedure: true,
      ...(activeInterrupt.handledInterruptOccurrence === undefined
        ? {}
        : handledInterruptRouteProjection(
            activeInterrupt.handledInterruptOccurrence,
          )),
      ...(activeInterrupt.pendingAttackDamageReductions === undefined
        ? {}
        : {
            pendingAttackDamageReductions:
              activeInterrupt.pendingAttackDamageReductions,
          }),
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyCommitCheckpoint",
        activeInterrupt.spatialMeleeSpellAttackProxyCommitCheckpoint,
      ),
      ...optionalProperty(
        "siphoningSpellCastCommitCheckpoint",
        siphoningSpellCastCommitCheckpoint(frame),
      ),
    },
    [admittedActiveInterruptProcedure]: true,
  });
  return reactionCannotReachTarget(interruptResult)
    ? endReactionThatCannotReachTarget({
        state: input.resolution.state,
        frame,
        activeInterrupt,
        execution: input.execution,
      })
    : completeResolvedActiveInterruptIfPending(
        interruptResult,
        input.execution,
      );
}

function reactionCannotReachTarget(result: BattleResolutionResult): boolean {
  return result.tag === "invalid" && result.reactionCannotReachTarget === true;
}

/**
 * A chosen Reaction whose target turns out to be where its attack or readied
 * spell can't reach it: a push that came with the damage moved it, say. No
 * attack was made and no spell released, so the battle goes on as if the
 * Reaction had been declined.
 */
function endReactionThatCannotReachTarget(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
  readonly activeInterrupt: BattleActiveInterruptProcedure;
  readonly execution: InterruptLifecycleExecution;
}): BattleResolutionResult {
  const { responderId, reactionCommand } = input.activeInterrupt;
  const unspentIds = [
    responderId,
    ...(reactionCommand === undefined ? [] : [reactionCommand.controllerId]),
  ];
  return advanceInterruptCheckpointAfterResponder({
    state: unspentIds.reduce(stateWithUnspentReaction, input.state),
    frame: input.frame,
    responderId,
    execution: input.execution,
  });
}

/**
 * Record on the active interrupt each weapon landing position answered after
 * its selection, so the procedure's completion finds it whatever path the
 * procedure resumed by.
 */
function stateRecordingWeaponDropFills(
  state: BattleState,
  submitted: readonly BattleFill[],
): BattleState {
  const activeInterrupt = currentInterruptCheckpoint(state)?.activeInterrupt;
  /* v8 ignore next -- @preserve -- The caller resolves only an active interrupt. */
  if (activeInterrupt === undefined) return state;
  const answered = submitted.filter(
    (fill) =>
      fill.kind === "weaponDropPosition" &&
      !activeInterrupt.fills.some((kept) => kept.holeId === fill.holeId),
  );
  if (answered.length === 0) return state;
  return stateWithRevisedActiveInterrupt(state, (active) => ({
    ...active,
    fills: [...active.fills, ...answered],
  }));
}

function resolveReactionRollOrDamageReduction(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
  readonly choice: BattleInterruptProcedureModifierChoice;
  readonly selection: Extract<
    BattleInterruptProcedureSelection,
    { readonly kind: "reactionRollOrDamageReduction" }
  >;
  readonly execution: InterruptLifecycleExecution;
}): BattleResolutionResult {
  const reactor = input.state.combatants.get(input.choice.responderId);
  const sourceProcedure = reactionModifierSourceProcedure(
    reactor,
    input.choice,
  );
  if (sourceProcedure === undefined) {
    return invalidResult(
      input.state,
      "staleSubject",
      "The selected Reaction modifier procedure is no longer bound to this responder.",
    );
  }
  const reductionRoll = reactionModifierReductionRoll(
    input.choice.modifier,
    input.selection.fills,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (reductionRoll.tag === "invalid") {
    return invalidResult(input.state, "invalidFill", reductionRoll.message);
  }
  /* v8 ignore stop -- @preserve */
  const reduction = reductionRoll.value;
  const triggerIssue = reactionModifierTriggerIssue(
    input.frame,
    input.choice,
    reactor,
  );
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard rejects a selection that contradicts its admitted trigger-specific choice. */
  if (triggerIssue !== null) {
    return invalidResult(input.state, "invalidFill", triggerIssue);
  }
  /* v8 ignore stop -- @preserve */
  const spent = spendReactionModifierResource(
    spendReaction(input.state, input.choice.responderId),
    input.choice.responderId,
    sourceProcedure.source,
    input.choice.modifier,
  );
  return advanceInterruptCheckpointAfterResponder({
    state: spent,
    frame: interruptCheckpointAfterReactionModifierCompletion(
      interruptCheckpointAfterModifier(
        input.frame,
        input.choice.responderId,
        input.choice.modifier,
        reduction,
      ),
      input.choice.modifier,
    ),
    responderId: input.choice.responderId,
    execution: input.execution,
  });
}

/** The responder's bound feature or support profile that offered the modifier. */
function reactionModifierSourceProcedure(
  reactor: BattleCreatureState | undefined,
  choice: BattleInterruptProcedureModifierChoice,
) {
  const procedure =
    reactor?.origin.kind === "character"
      ? reactor.origin.execution.procedureBindings.find(
          (binding) => binding.procedureRef === choice.modifier.procedureRef,
        )?.procedure
      : undefined;
  return procedure?.kind === "unitFeature" ||
    procedure?.kind === "unitSupportProfile"
    ? procedure
    : undefined;
}

/**
 * Why a Reaction modifier can't answer this checkpoint's trigger, or null when
 * it can. Each modifier lowers the roll or damage of one trigger.
 */
function reactionModifierTriggerIssue(
  frame: BattleInterruptCheckpoint,
  choice: BattleInterruptProcedureModifierChoice,
  reactor: BattleCreatureState | undefined,
): string | null {
  /* v8 ignore start -- @preserve -- Malformed resolution input: each refusal contradicts the choice discovery admitted for this trigger. */
  return Match.value(choice.modifier.kind).pipe(
    Match.when("attackRollReduction", () => null),
    Match.when("attackDamageReduction", () =>
      frame.trigger !== "attackHit"
        ? "Attack damage reductions must be chosen when the attack roll hits."
        : choice.responderId !== frame.targetId ||
            reactor?.origin.kind !== "character"
          ? "Attack damage reductions require the damaged character as the reactor."
          : null,
    ),
    Match.when("damageRollReduction", () =>
      frame.trigger !== "attackDamage" ||
      frame.continuation.damageInput.kind !== "rolledDamage"
        ? "Damage-roll reductions require unresolved rolled attack damage."
        : null,
    ),
    Match.when("abilityCheckReduction", () =>
      frame.trigger !== "abilityCheckSucceeded"
        ? "Ability check reductions must be chosen when the ability check succeeds."
        : null,
    ),
    Match.when("fallDamageReduction", () =>
      frame.trigger !== "creatureFalls"
        ? "Fall damage reductions must be chosen when the creature falls."
        : null,
    ),
    Match.exhaustive,
  );
  /* v8 ignore stop -- @preserve */
}

function advanceInterruptCheckpointAfterResponder(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
  readonly responderId: CombatantId;
  readonly execution: InterruptLifecycleExecution;
  readonly objectOutcomes?: ResolvedInterruptOutcomeSource;
  /** Whether the same trigger may still draw another Reaction from it. */
  readonly responderMayReactAgain?: boolean;
}): BattleResolutionResult {
  const offeredResponders =
    input.responderMayReactAgain === true
      ? input.frame.offeredResponders
      : [...input.frame.offeredResponders, input.responderId];
  const completedFrame: BattleInterruptCheckpoint =
    input.frame.trigger === "attackDamage"
      ? (() => {
          const { activeInterrupt: _completedInterrupt, ...inactiveFrame } =
            input.frame;
          return {
            ...inactiveFrame,
            offeredResponders,
          };
        })()
      : (() => {
          const { activeInterrupt: _completedInterrupt, ...inactiveFrame } =
            input.frame;
          return {
            ...appendObjectOutcomesToCheckpoint(
              inactiveFrame,
              input.objectOutcomes,
            ),
            offeredResponders,
          };
        })();
  copyInterruptCheckpointIdentity(input.frame, completedFrame);
  const remainingResponders = unofferedEligibleResponders(completedFrame);
  const stackWithoutCurrent = input.state.interruptStack.slice(0, -1);
  if (remainingResponders.length !== 0) {
    const nextState: BattleState = {
      ...input.state,
      interruptStack: [
        ...stackWithoutCurrent,
        interruptCheckpointFrame(completedFrame),
      ],
    };
    return completeResolvedActiveInterruptIfPending(
      {
        tag: "resolved",
        state: nextState,
        snapshot: snapshotBattle(nextState),
      },
      input.execution,
    );
  }

  return closeInterruptCheckpoint({
    state: input.state,
    frame: completedFrame,
    execution: input.execution,
  });
}

function completeResolvedActiveInterruptIfPending(
  result: BattleResolutionResult,
  execution: InterruptLifecycleExecution,
  closedFrame?: BattleInterruptCheckpoint,
): BattleResolutionResult {
  if (result.tag !== "resolved" || isDeferredCoreReturn(result)) {
    return result;
  }
  const returned = completedNativeCoreCall(result, execution);
  if (returned !== null) return returned;
  const frame = currentInterruptCheckpoint(result.state);
  if (frame === null) return result;
  if (frame.activeInterrupt !== undefined) {
    return completeActiveInterruptProcedure(result.state, execution, result);
  }
  if (closedFrame !== undefined && frame === closedFrame) return result;
  if (!isInactiveInterruptCheckpoint(frame)) return result;
  const { movements, ...otherOutcomes } = result;
  const reconciliation = reconcileInterruptCheckpointAfterStateChange({
    state: result.state,
    frame,
    execution,
    ...optionalProperty("completedMovements", movements),
  });
  return Match.value(reconciliation).pipe(
    Match.when({ tag: "retained" }, ({ state }) => ({
      ...otherOutcomes,
      state,
      snapshot: snapshotBattle(state),
    })),
    Match.when({ tag: "closed" }, ({ result: closedResult }) => closedResult),
    Match.when({ tag: "notReconcilable" }, () => result),
    Match.exhaustive,
  );
}

/**
 * The end of a Reaction attack can come from any frame that suspended it, such
 * as a Concentration save at its damage or its work after the damage: once it
 * is resolved, the Reaction it was completes, so the procedure it interrupted
 * goes on.
 */
export function completeResolvedActiveInterruptForSubject(
  result: BattleResolutionResult,
  execution: InterruptLifecycleExecution,
  subject: BattleSubject,
): BattleResolutionResult {
  if (result.tag !== "resolved" || isDeferredCoreReturn(result)) return result;
  const binding = execution.procedureRoute?.coreWaitBinding;
  if (binding !== undefined && sameBattleSubject(subject, binding.subject)) {
    const returned = completedNativeCoreCall(result, execution);
    if (returned !== null) return returned;
  }
  const activeInterrupt = currentInterruptCheckpoint(
    result.state,
  )?.activeInterrupt;
  return activeInterrupt !== undefined &&
    sameBattleSubject(subject, activeInterrupt.subject)
    ? completeActiveInterruptProcedure(result.state, execution, result)
    : result;
}

function completedNativeCoreCall(
  result: Extract<BattleResolutionResult, { tag: "resolved" }>,
  execution: InterruptLifecycleExecution,
): BattleResolutionResult | null {
  const binding = execution.procedureRoute?.coreWaitBinding;
  return binding?.window === "call" &&
    matchesCoreWaitOuter(currentInterruptCheckpoint(result.state), binding)
    ? withCoreControl(result, { kind: "deferredCoreReturn", binding })
    : null;
}

export function isInactiveInterruptCheckpoint(
  frame: BattleInterruptCheckpoint,
): frame is InactiveBattleInterruptCheckpoint {
  return frame.activeInterrupt === undefined;
}

function closeInterruptCheckpoint(input: {
  readonly state: BattleState;
  readonly frame: BattleInterruptCheckpoint;
  readonly execution: InterruptLifecycleExecution;
}): BattleResolutionResult {
  const closedState = stateAfterInterruptCheckpointClosure(
    input.state,
    input.frame,
  );
  const continuedState = stateForContinuingInterruptCheckpoint(
    recordHandledInterruptOccurrenceForActiveInterrupt(
      closedState,
      handledInterruptOccurrenceForCheckpoint(input.frame),
    ),
    input.frame,
  );
  const binding = input.execution.procedureRoute?.coreWaitBinding;
  const coreDefense = deferredCoreAttackHitReturn(
    input.frame,
    binding,
    input.state,
    continuedState,
  );
  if (coreDefense !== null) return coreDefense;
  const resumed = input.execution.resumeContinuation({
    state: continuedState,
    continuation: input.frame.continuation,
    handledInterruptOccurrence: handledInterruptOccurrenceForCheckpoint(
      input.frame,
    ),
  });
  const outcome = continueWithObjectOutcomes(
    resumed,
    input.frame.objectOutcomes,
  );
  if (binding !== undefined && matchesCoreWaitWindow(input.frame, binding)) {
    if (
      binding.window === "call" &&
      outcome.tag === "needsHoles" &&
      coreWaitRemainsOpen(outcome.state, binding)
    )
      return outcome;
    if (
      outcome.tag !== "resolved" ||
      !matchesCoreWaitOuter(currentInterruptCheckpoint(outcome.state), binding)
    ) {
      return invalidResult(
        input.state,
        "staleSubject",
        "The native response did not complete the selected Core call's window.",
      );
    }
    return withCoreControl(outcome, { kind: "deferredCoreReturn", binding });
  }
  return completeResolvedActiveInterruptIfPending(
    outcome,
    input.execution,
    input.frame,
  );
}

function deferredCoreAttackHitReturn(
  frame: BattleInterruptCheckpoint,
  binding: CoreWaitBinding | undefined,
  beforeClose: BattleState,
  continuedState: BattleState,
): BattleResolutionResult | null {
  if (
    binding?.window !== "attackHit" ||
    !matchesCoreWaitWindow(frame, binding) ||
    frame.trigger !== "attackHit" ||
    frame.continuation.kind !== "replay"
  )
    return null;
  if (
    !matchesCoreWaitOuter(currentInterruptCheckpoint(continuedState), binding)
  )
    return invalidResult(
      beforeClose,
      "staleSubject",
      "The attack defense lost its selected Core caller.",
    );
  const state = stateForSubjectContinuation(continuedState, frame.continuation);
  return withCoreControl(
    continueWithObjectOutcomes(
      { tag: "resolved", state, snapshot: snapshotBattle(state) },
      frame.objectOutcomes,
    ),
    {
      kind: "deferredCoreReturn",
      binding,
      attackHit: {
        roll: frame.attackRoll,
        ...optionalProperty(
          "damageReductions",
          frame.continuation.attackDamageReductions,
        ),
      },
    },
  );
}

function reconciledInterruptCheckpoint(
  frame: InactiveBattleInterruptCheckpoint,
  choices: readonly BattleInterruptProcedureChoice[],
  eligibleResponders: readonly CombatantId[],
  offeredResponders: readonly CombatantId[],
  completedMovements: ResolvedInterruptOutcomeSource["movements"],
): InactiveBattleInterruptCheckpoint {
  const dynamic = {
    choices,
    eligibleResponders,
    offeredResponders,
    ...optionalProperty(
      "objectOutcomes",
      appendObjectOutcomeAccumulation(
        frame.objectOutcomes,
        optionalProperty("movements", completedMovements),
      ),
    ),
  } satisfies Pick<
    BattleInterruptCheckpoint,
    "choices" | "eligibleResponders" | "offeredResponders"
  >;
  const reconciledFrame = Match.value(frame).pipe(
    Match.when({ trigger: "attackHit" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "attackDamage" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "spellCast" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "saveFailed" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "afterDamage" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "creatureFalls" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "opportunityAttack" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "reportedReadyTrigger" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.when({ trigger: "abilityCheckSucceeded" }, (triggerFrame) => ({
      ...triggerFrame,
      ...dynamic,
    })),
    Match.exhaustive,
  );
  copyInterruptCheckpointIdentity(frame, reconciledFrame);
  return reconciledFrame;
}

type DamageSequenceObjectOutcomes = Pick<
  Extract<BattleInterruptedProcedure, { readonly kind: "afterDamageSequence" }>,
  "objectDamages" | "objectIgnitions" | "droppedObjects"
>;

function appendedDamageSequenceObjectOutcomes(
  current: DamageSequenceObjectOutcomes,
  source: ResolvedInterruptOutcomeSource,
): DamageSequenceObjectOutcomes {
  return {
    objectDamages: [...current.objectDamages, ...(source.objectDamages ?? [])],
    objectIgnitions: [
      ...current.objectIgnitions,
      ...(source.objectIgnitions ?? []),
    ],
    droppedObjects: [
      ...current.droppedObjects,
      ...(source.droppedObjects ?? []),
    ],
  };
}

function appendObjectOutcomesToCheckpoint<
  Frame extends Exclude<
    BattleInterruptCheckpoint,
    { readonly trigger: "attackDamage" }
  >,
>(frame: Frame, source: ResolvedInterruptOutcomeSource | undefined): Frame {
  return {
    ...frame,
    continuation: appendObjectOutcomesToContinuation(
      frame.continuation,
      source,
    ),
    // Completed movement, pushes and pulls belong to the checkpoint,
    // regardless of how its interrupted procedure resumes.
    ...optionalProperty(
      "objectOutcomes",
      appendObjectOutcomeAccumulation(frame.objectOutcomes, {
        ...optionalProperty("shovePushes", source?.shovePushes),
        ...optionalProperty("movements", source?.movements),
      }),
    ),
  };
}

function appendObjectOutcomesToContinuation<
  Continuation extends BattleInterruptedProcedure,
>(
  continuation: Continuation,
  source: ResolvedInterruptOutcomeSource | undefined,
): Continuation {
  if (source === undefined) {
    return continuation;
  }
  if (continuation.kind === "replay" || continuation.kind === "resolved") {
    const {
      shovePushes: _pushesKeptByCheckpoint,
      movements: _movementsKeptByCheckpoint,
      ...objectSource
    } = source;
    const objectOutcomes = appendObjectOutcomeAccumulation(
      continuation.objectOutcomes,
      objectSource,
    );
    return objectOutcomes === undefined
      ? continuation
      : { ...continuation, objectOutcomes };
  }
  if (
    continuation.kind === "afterDamageSequence" ||
    continuation.kind === "afterDamageSequenceWithPrimaryAttackFollowUp" ||
    continuation.kind === "movementThenAfterDamageSequence"
  ) {
    return {
      ...continuation,
      ...appendedDamageSequenceObjectOutcomes(continuation, source),
    };
  }
  // Readied spells are not offered for attack-damage, movement, or command
  // continuations, so those variants have no legal object outcome payload to
  // carry here.
  return continuation;
}

function completeActiveInterruptProcedure(
  state: BattleState,
  execution: InterruptLifecycleExecution,
  objectOutcomes?: ResolvedInterruptOutcomeSource,
): BattleResolutionResult {
  const frame = currentInterruptCheckpoint(state);
  const activeInterrupt = frame?.activeInterrupt;
  if (frame === null || activeInterrupt === undefined) {
    return invalidResult(
      state,
      "staleSubject",
      "No active interrupt procedure is pending completion.",
    );
  }
  const ended = readiedReleaseWeaponChangeEnd(state, activeInterrupt);
  return advanceInterruptCheckpointAfterResponder({
    state: ended.state,
    frame,
    responderId: activeInterrupt.responderId,
    execution,
    // Reactive Heads: one creature may make several Opportunity Attacks against
    // the creature that provoked them (ASSUMPTIONS.md A157).
    responderMayReactAgain:
      activeInterrupt.subject.command === "opportunityAttack" &&
      combatantCanTakeOpportunityAttackReaction(
        ended.state,
        ended.state.combatants.get(activeInterrupt.responderId),
      ),
    ...optionalProperty(
      "objectOutcomes",
      ended.droppedObjects.length === 0
        ? objectOutcomes
        : {
            ...objectOutcomes,
            droppedObjects: [
              ...(objectOutcomes?.droppedObjects ?? []),
              ...ended.droppedObjects,
            ],
          },
    ),
  });
}

function stateForContinuingInterruptCheckpoint(
  state: BattleState,
  frame: BattleInterruptCheckpoint,
): BattleState {
  return frame.trigger === "spellCast" &&
    frame.paymentCommitment.kind === "pendingCasterSpellSlot"
    ? {
        ...state,
        currentTurnResources: releasePendingSpellSlotUseThisTurn(
          state.currentTurnResources,
          frame.casterId,
        ),
      }
    : state;
}

function interruptCheckpointAfterReactionModifierCompletion(
  frame: BattleInterruptCheckpoint,
  choice: BattleReactionModifierChoice,
): BattleInterruptCheckpoint {
  if (
    frame.trigger !== "creatureFalls" ||
    choice.kind !== "fallDamageReduction"
  ) {
    return frame;
  }
  const completedFrame: BattleInterruptCheckpoint = {
    ...frame,
    fallDamageReductionAmount: toDamageAmount(
      Number(frame.fallDamageReductionAmount) + Number(choice.reduction.amount),
    ),
  };
  copyInterruptCheckpointIdentity(frame, completedFrame);
  return completedFrame;
}

/** The battle without the closed checkpoint; a fall goes on to its landing. */
function stateAfterInterruptCheckpointClosure(
  state: BattleState,
  frame: BattleInterruptCheckpoint,
): BattleState {
  const closed = withoutCurrentFrame(state);
  return frame.trigger === "creatureFalls"
    ? battleStateAwaitingFallLanding(
        closed,
        frame.fallingCreatureId,
        frame.fallDamageReductionAmount,
      )
    : closed;
}

type ReactionModifierFrameChange<
  Kind extends BattleReactionModifierChoice["kind"],
> = (input: {
  readonly frame: BattleInterruptCheckpoint;
  readonly reactorId: CombatantId;
  /** The choice of that kind; an intersection, since one member covers several kinds. */
  readonly choice: BattleReactionModifierChoice & { readonly kind: Kind };
  readonly reduction: number;
}) => BattleInterruptCheckpoint;

/** The checkpoint after a Reaction modifier lowers the roll or damage its trigger names. */
function interruptCheckpointAfterModifier(
  frame: BattleInterruptCheckpoint,
  reactorId: CombatantId,
  choice: BattleReactionModifierChoice,
  reduction: number,
): BattleInterruptCheckpoint {
  const modifiedFrame = Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      attackRollReduction: (attackRoll) =>
        frameAfterAttackRollReduction({
          frame,
          reactorId,
          choice: attackRoll,
          reduction,
        }),
      abilityCheckReduction: (abilityCheck) =>
        frameAfterAbilityCheckReduction({
          frame,
          reactorId,
          choice: abilityCheck,
          reduction,
        }),
      attackDamageReduction: (attackDamage) =>
        frameAfterAttackDamageReduction({
          frame,
          reactorId,
          choice: attackDamage,
          reduction,
        }),
      damageRollReduction: (damageRoll) =>
        frameAfterDamageRollReduction({
          frame,
          reactorId,
          choice: damageRoll,
          reduction,
        }),
      fallDamageReduction: () => frame,
    }),
  );
  if (modifiedFrame !== frame)
    copyInterruptCheckpointIdentity(frame, modifiedFrame);
  return modifiedFrame;
}

const frameAfterAttackRollReduction: ReactionModifierFrameChange<
  "attackRollReduction"
> = ({ frame, reduction }) =>
  frame.trigger !== "attackHit"
    ? frame
    : {
        ...frame,
        attackRoll: {
          ...frame.attackRoll,
          total: frame.attackRoll.total - reduction,
        },
        continuation: reactionLoweredContinuation(
          frame.continuation,
          { holeId: frame.attackRollHoleId, amount: reduction },
          frame.attackRollDependentFillHoleIds,
        ),
      };

const frameAfterAbilityCheckReduction: ReactionModifierFrameChange<
  "abilityCheckReduction"
> = ({ frame, reduction }) =>
  frame.trigger !== "abilityCheckSucceeded"
    ? frame
    : {
        ...frame,
        abilityCheck: {
          ...frame.abilityCheck,
          total: frame.abilityCheck.total - reduction,
        },
        continuation: continuationWithReactionRollReduction(
          frame.continuation,
          { holeId: frame.abilityCheck.holeId, amount: reduction },
          frame.abilityCheckDependentFillHoleIds,
        ),
      };

const frameAfterAttackDamageReduction: ReactionModifierFrameChange<
  "attackDamageReduction"
> = ({ frame, reactorId, choice, reduction }) =>
  frame.trigger !== "attackHit" ||
  !interruptedProcedureReplaysItsAct(frame.continuation)
    ? frame
    : {
        ...frame,
        continuation: {
          ...frame.continuation,
          attackDamageReductions: [
            ...(frame.continuation.attackDamageReductions ?? []),
            {
              reactorId,
              procedureRef: choice.procedureRef,
              reduction: choice.reduction,
              reductionAmount: reduction,
              ...optionalProperty(
                "zeroDamageRedirect",
                choice.zeroDamageRedirect,
              ),
            },
          ],
        },
      };

const frameAfterDamageRollReduction: ReactionModifierFrameChange<
  "damageRollReduction"
> = ({ frame, choice, reduction }) => {
  if (frame.trigger !== "attackDamage") return frame;
  // `damageRollReduction` is admitted only for an unresolved rolled-damage
  // event by reactionRollOrDamageReductionChoiceForProfile and the matching
  // lifecycle guard. The aggregate event branch is therefore not a reachable
  // runtime state here.
  const nextDamageEvent = {
    kind: "rolledDamage" as const,
    damageRollByType: damageAmountByTypeEntriesAfterScalarReduction(
      attackDamageEventEntries(frame.continuation.damageInput),
      choice.reduction.kind,
      reduction,
    ),
  } satisfies BattleAttackDamageEvent;
  return {
    ...frame,
    continuation: { ...frame.continuation, damageInput: nextDamageEvent },
  };
};

/**
 * A subject's continuation with a Reaction's reduction of one of its rolls
 * retained as its evidence. Accepted raw rolls don't change; the fills that
 * assumed the roll's result are dropped, so the replay asks for them again.
 */
function continuationWithReactionRollReduction<
  Continuation extends {
    readonly fills: readonly BattleFill[];
    readonly acceptedReactionRollReductions?: ReadonlyNonEmptyArray<BattleReactionRollReduction>;
  },
>(
  continuation: Continuation,
  reduction: BattleReactionRollReduction,
  dependentFillHoleIds: readonly BattleFill["holeId"][],
): Continuation {
  return {
    ...continuation,
    fills: continuation.fills.filter(
      (fill) => !dependentFillHoleIds.includes(fill.holeId),
    ),
    acceptedReactionRollReductions: [
      ...(continuation.acceptedReactionRollReductions ?? []),
      reduction,
    ],
  };
}

/** An attack roll's reduction, retained on each continuation that replays the attack. */
function reactionLoweredContinuation(
  continuation: BattleAttackHitContinuation,
  reduction: BattleReactionRollReduction,
  dependentFillHoleIds: readonly BattleFill["holeId"][],
): BattleAttackHitContinuation {
  const withReduction = <
    Retained extends Exclude<
      BattleAttackHitContinuation,
      { readonly kind: "resolved" }
    >,
  >(
    retained: Retained,
  ): Retained =>
    continuationWithReactionRollReduction(
      retained,
      reduction,
      dependentFillHoleIds,
    );
  return Match.value(continuation).pipe(
    Match.discriminatorsExhaustive("kind")({
      replay: withReduction,
      weaponMasteryCleave: withReduction,
      huntersPreyHordeBreaker: withReduction,
      resolved: (retained) => retained,
    }),
  );
}

type BattleInterruptResolveDecision = Extract<
  BattleInterruptDecision,
  { readonly kind: "resolve" }
>;

type AdmittedInterruptChoice =
  | {
      readonly tag: "modifier";
      readonly choice: BattleInterruptProcedureModifierChoice;
      readonly selection: Extract<
        BattleInterruptProcedureSelection,
        { readonly kind: "reactionRollOrDamageReduction" }
      >;
    }
  | {
      readonly tag: "procedure";
      readonly choice: Extract<
        BattleInterruptProcedureChoice,
        { readonly kind: "nestedProcedure" }
      >;
      readonly selection: Exclude<
        BattleInterruptProcedureSelection,
        { readonly kind: "reactionRollOrDamageReduction" }
      >;
    };

/** The offered choice that the decision takes. */
export const interruptChoiceTaken = (
  choices: readonly BattleInterruptProcedureChoice[],
  { responderId, choice }: BattleInterruptResolveDecision,
): BattleInterruptProcedureChoice | undefined =>
  choices.find(
    (candidate) =>
      interruptChoiceResponderId(candidate) === responderId &&
      sameInterruptProcedureChoice(candidate, responderId, choice),
  );

function admittedInterruptChoice(
  frame: BattleInterruptCheckpoint,
  decision: BattleInterruptResolveDecision,
): AdmittedInterruptChoice | null {
  const choice = interruptChoiceTaken(frame.choices, decision);
  if (choice === undefined) {
    return null;
  }
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: (nestedChoice) =>
        decision.choice.kind === "reactionRollOrDamageReduction"
          ? null
          : {
              tag: "procedure" as const,
              choice: nestedChoice,
              selection: decision.choice,
            },
      reactionModifier: (modifierChoice) =>
        decision.choice.kind !== "reactionRollOrDamageReduction"
          ? null
          : {
              tag: "modifier" as const,
              choice: modifierChoice,
              selection: decision.choice,
            },
    }),
  );
}

type BattleInterruptChoiceTurnResource =
  | "reaction"
  | "opportunityAttackReaction";

function interruptChoiceTurnResource(
  choice: BattleInterruptProcedureChoice,
): BattleInterruptChoiceTurnResource {
  return Match.value(choice).pipe(
    Match.discriminatorsExhaustive("kind")({
      nestedProcedure: ({ subject }) =>
        subject.command === "opportunityAttack"
          ? ("opportunityAttackReaction" as const)
          : ("reaction" as const),
      reactionModifier: () => "reaction" as const,
    }),
  );
}

function sameInterruptProcedureChoice(
  choice: BattleInterruptProcedureChoice,
  responderId: CombatantId,
  decisionChoice: BattleInterruptProcedureSelection,
): boolean {
  return Match.value(decisionChoice).pipe(
    Match.when(
      { kind: "reactionRollOrDamageReduction" },
      (decision) =>
        choice.kind === "reactionModifier" &&
        choice.responderId === responderId &&
        choice.modifier.procedureRef === decision.procedureRef &&
        choice.modifier.kind === decision.modifierKind,
    ),
    Match.when(
      { kind: "releaseReadiedSpell" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedSpell" &&
        choice.subject.readiedSpellCasterId === responderId &&
        choice.subject.procedureRef === decision.procedureRef,
    ),
    Match.when(
      { kind: "releaseReadiedMovement" },
      () =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedMovement" &&
        choice.subject.readiedMovementActorId === responderId,
    ),
    Match.when(
      { kind: "releaseReadiedAction" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedAction" &&
        choice.subject.reactorId === responderId &&
        readiedAttackWeaponChangesEqual(
          choice.subject.weaponChange,
          decision.weaponChange,
        ),
    ),
    Match.when(
      { kind: "releaseReadiedAttack" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "releaseReadiedAttack" &&
        choice.subject.reactorId === responderId &&
        choice.subject.targetId === decision.targetId &&
        choice.subject.procedureRef === decision.procedureRef &&
        readiedAttackWeaponChangesEqual(
          choice.subject.weaponChange,
          decision.weaponChange,
        ),
    ),
    Match.when(
      { kind: "castTriggeredReactionSpell" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "castTriggeredReactionSpell" &&
        choice.subject.reactorId === responderId &&
        choice.subject.procedureRef === decision.procedureRef,
    ),
    Match.when(
      { kind: "opportunityAttack" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "opportunityAttack" &&
        choice.subject.reactorId === responderId &&
        interruptAttackExecutionSelectionsEqual(
          choice.subject,
          decision.selection,
        ),
    ),
    Match.when(
      { kind: "retaliationAttack" },
      (decision) =>
        choice.kind === "nestedProcedure" &&
        choice.subject.command === "retaliationAttack" &&
        choice.subject.reactorId === responderId &&
        interruptAttackExecutionSelectionsEqual(
          choice.subject,
          decision.selection,
        ),
    ),
    Match.exhaustive,
  );
}

export function handledInterruptOccurrenceForCheckpoint(
  frame: BattleInterruptCheckpoint,
): BattleHandledInterruptOccurrence {
  return Match.value(frame).pipe(
    Match.when({ trigger: "saveFailed" }, (saveFailed) => ({
      trigger: "saveFailed" as const,
      targetId: saveFailed.targetId,
      ...optionalProperty("sourceProcedureRef", saveFailed.sourceProcedureRef),
      ...optionalProperty("effectRef", saveFailed.effectRef),
    })),
    Match.when({ trigger: "attackHit" }, (attackHit) => ({
      trigger: "attackHit" as const,
      ...optionalProperty(
        "spatialMeleeSpellAttackProxyCommitCheckpoint",
        attackHit.continuation.kind === "replay"
          ? attackHit.continuation.spatialMeleeSpellAttackProxyCommitCheckpoint
          : undefined,
      ),
      ...optionalProperty(
        "siphoningSpellCastCommitCheckpoint",
        attackHit.continuation.kind === "replay"
          ? attackHit.continuation.siphoningSpellCastCommitCheckpoint
          : undefined,
      ),
    })),
    Match.when({ trigger: "attackDamage" }, () => ({
      trigger: "attackDamage" as const,
    })),
    // The window opened before any owner read the check, so the replay hands
    // the owners back the occurrence they had handled.
    Match.when(
      { trigger: "abilityCheckSucceeded" },
      (abilityCheckSucceeded): BattleHandledInterruptOccurrence =>
        abilityCheckSucceeded.resumeHandledInterruptOccurrence ?? {
          trigger: "abilityCheckSucceeded",
        },
    ),
    Match.when({ trigger: "spellCast" }, () => ({
      trigger: "spellCast" as const,
    })),
    Match.when({ trigger: "afterDamage" }, () => ({
      trigger: "afterDamage" as const,
    })),
    Match.when({ trigger: "creatureFalls" }, () => ({
      trigger: "creatureFalls" as const,
    })),
    Match.when({ trigger: "opportunityAttack" }, () => ({
      trigger: "opportunityAttack" as const,
    })),
    Match.when({ trigger: "reportedReadyTrigger" }, () => ({
      trigger: "reportedReadyTrigger" as const,
    })),
    Match.exhaustive,
  );
}

function recordHandledInterruptOccurrenceForActiveInterrupt(
  state: BattleState,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
): BattleState {
  return stateWithRevisedActiveInterrupt(state, (active) => ({
    ...active,
    handledInterruptOccurrence,
  }));
}
