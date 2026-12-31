// KERNEL-COVERAGE: runtime-owner BATTLE.D20_TEST.FAILED_D20_TEST_ADDED_DIE
import {
  acceptedSubjectReplayEvidence,
  stateForSubjectContinuation,
  subjectContinuationPhaseFor,
} from "./subject-continuation-phase.ts";
import { optionalProperty } from "../optional-property.ts";
import { Match } from "effect";
import {
  isCharacterExtraAttackSubject,
  sameBattleSubject,
  type BattleSubject,
} from "../battle-subjects.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleFill,
  BattleHandledInterruptOccurrence,
  BattleHandledInterruptRouteProjection,
  BattleInterruptRouteOptions,
  BattleInterruptedProcedure,
  BattleObjectOutcomeAccumulation,
  BattleReplayContinuationFrame,
  BattleStartTurnOccurrenceSequenceCheckpoint,
  BattleResolutionResult,
  BattleState,
  GlyphStoredSpellReleaseReplayContext,
} from "../battle-state-execution.ts";
import { battleContinuationFillEquals } from "./battle-fill-equality.ts";
import { recordedRollAnsweredAgain } from "./reaction-lowered-rolls.ts";
import { DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY } from "../battle-state-execution.ts";
import {
  currentInterruptCheckpoint,
  currentInterruptFrame,
  snapshotBattle,
} from "./battle-snapshot.ts";
import { stateWithRevisedActiveInterrupt } from "./interrupt-execution.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import { admitBattleResolutionInput } from "./resolution-admission.ts";
import { resolveInterruptedAct } from "./act-source.ts";
import { invalidResult } from "./result-helpers.ts";
import type { SpellProcedureExecutionRegistry } from "./spell-procedure-profiles/execution-registry.ts";
import { targetFillMovedByWard } from "./targeting-save-interdiction.ts";
import { mergeObjectOutcomeResult } from "./object-outcome-accumulation.ts";

const admittedReplayContinuationSubject = Symbol(
  "AdmittedReplayContinuationSubject",
);

const replayParentContinuation = Symbol("ReplayParentContinuation");

export function handledInterruptRouteProjection(
  occurrence: BattleHandledInterruptOccurrence,
): Exclude<
  BattleHandledInterruptRouteProjection,
  { readonly handledInterruptOccurrence?: never }
> {
  return { handledInterruptOccurrence: occurrence };
}

export type ReplayParentContinuation = {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly objectOutcomes?: BattleObjectOutcomeAccumulation;
  readonly [replayParentContinuation]: true;
};

export function replayParentContinuationFor(
  input: Pick<
    ReplayParentContinuation,
    "state" | "subject" | "fills" | "objectOutcomes"
  >,
): ReplayParentContinuation {
  return { ...input, [replayParentContinuation]: true };
}

export function replayParentProcedureAt(
  parent: ReplayParentContinuation,
  position: BattleStartTurnOccurrenceSequenceCheckpoint,
): Extract<BattleInterruptedProcedure, { readonly kind: "replay" }> {
  return {
    kind: "replay",
    subject: parent.subject,
    fills: parent.fills,
    parentPosition: position,
    ...optionalProperty("objectOutcomes", parent.objectOutcomes),
  };
}

export function projectReplayChildResult(
  parent: ReplayParentContinuation,
  child: BattleResolutionResult,
): BattleResolutionResult {
  return Match.value(child).pipe(
    Match.when({ tag: "needsHoles" }, (result) => {
      const state =
        result.checkpointBoundary !== undefined ? result.state : parent.state;
      if (result.frontier.kind !== "holes") {
        return { ...result, state };
      }
      const projected = needsHolesResult(
        state,
        parent.subject,
        result.frontier.holes,
        result.checkpointBoundary,
      );
      return {
        ...projected,
        ...optionalProperty("routeEvents", result.routeEvents),
        frontier: {
          ...projected.frontier,
          pendingProcedure: result.frontier.pendingProcedure,
        },
      };
    }),
    Match.when({ tag: "invalid" }, (result) =>
      invalidResult(parent.state, result.reason, result.message),
    ),
    Match.when({ tag: "resolved" }, (result) =>
      mergeObjectOutcomeResult(result, parent.objectOutcomes),
    ),
    Match.exhaustive,
  );
}

export type AdmittedReplayContinuationSubject = {
  readonly input: AdmittedBattleResolutionInput;
  readonly interruptRouteOptions: Extract<
    BattleInterruptRouteOptions,
    { readonly replayingInterruptedProcedure: true }
  >;
  readonly [admittedReplayContinuationSubject]: true;
};

type ResolveReplayContinuationSubject = (
  admitted: AdmittedReplayContinuationSubject,
  executionRegistry: SpellProcedureExecutionRegistry,
) => BattleResolutionResult;

export class ReplayContinuationExecution {
  private constructor(
    private readonly executionRegistry: SpellProcedureExecutionRegistry,
    private readonly subjectResolver: ResolveReplayContinuationSubject,
  ) {}

  static fromExecutionRegistry(
    executionRegistry: SpellProcedureExecutionRegistry,
    subjectResolver: ResolveReplayContinuationSubject,
  ): ReplayContinuationExecution {
    return new ReplayContinuationExecution(executionRegistry, subjectResolver);
  }

  resolveSubject(
    admitted: AdmittedReplayContinuationSubject,
  ): BattleResolutionResult {
    return this.subjectResolver(admitted, this.executionRegistry);
  }

  releaseStoredGlyph(
    input: Parameters<SpellProcedureExecutionRegistry["releaseStoredGlyph"]>[0],
  ): ReturnType<SpellProcedureExecutionRegistry["releaseStoredGlyph"]> {
    return this.executionRegistry.releaseStoredGlyph(input);
  }
}

type ReplayContinuationResolutionInput = {
  readonly state: BattleState;
  readonly continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >;
  readonly handledInterruptOccurrence: BattleHandledInterruptOccurrence;
  readonly fills: readonly BattleFill[];
  readonly execution: ReplayContinuationExecution;
};

export function replayContinuationFrame(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
): BattleReplayContinuationFrame {
  return {
    kind: "replayContinuation",
    continuation,
    handledInterruptOccurrence,
  };
}

export function resolveReplayContinuation(input: {
  readonly state: BattleState;
  readonly subject: BattleSubject;
  readonly fills: readonly BattleFill[];
  readonly execution: ReplayContinuationExecution;
}): BattleResolutionResult {
  const frame = currentInterruptFrame(input.state);
  if (
    frame?.kind !== "replayContinuation" ||
    !sameBattleSubject(input.subject, frame.continuation.subject)
  ) {
    return invalidResult(
      input.state,
      "staleSubject",
      "Interrupted procedure replay must be resolved before other battle subjects.",
    );
  }
  return resolveReplayContinuationFromState({
    state: {
      ...input.state,
      interruptStack: input.state.interruptStack.slice(0, -1),
    },
    continuation: frame.continuation,
    handledInterruptOccurrence: frame.handledInterruptOccurrence,
    fills: reconstructReplayContinuationFills(
      frame.continuation.fills,
      input.fills,
    ),
    execution: input.execution,
  });
}

/**
 * The fills a replay resumes with: the recorded fills, each roll the replay
 * asked again answered by its raw resubmission, then the submitted fills the recording doesn't
 * already hold.
 */
export function reconstructReplayContinuationFills(
  recordedFills: readonly BattleFill[],
  submittedFills: readonly BattleFill[],
): readonly BattleFill[] {
  const answeredAgain = new Set<BattleFill>();
  const decidedFills = recordedFills.map((recordedFill) => {
    const answer = recordedRollAnswer(recordedFill, submittedFills);
    if (answer === null) return recordedFill;
    answeredAgain.add(answer.submitted);
    return answer.fill;
  });
  return [
    ...decidedFills,
    ...replayContinuationSuffixFills(
      decidedFills,
      submittedFills.filter((fill) => !answeredAgain.has(fill)),
    ),
  ];
}

/**
 * The submitted fill that answers a recorded roll the replay asked again,
 * adding its later after-roll decisions (a roll that a Reaction turned into a
 * miss is asked again with its added dice), and the fill the replay meets in
 * the recorded roll's place. Null when a submitted fill repeats the recorded
 * one, or none answers it.
 */
function recordedRollAnswer(
  recordedFill: BattleFill,
  submittedFills: readonly BattleFill[],
): { readonly submitted: BattleFill; readonly fill: BattleFill } | null {
  for (const submitted of submittedFills) {
    if (replayContinuationRecordedFillMatches(recordedFill, submitted)) {
      return null;
    }
    const fill = recordedRollAnsweredAgain(recordedFill, submitted);
    if (fill !== null) return { submitted, fill };
  }
  return null;
}

/**
 * The submitted fills beyond the recorded ones, which arrive again in the order
 * recorded. Only two can arrive out of that order. The targeting save's outcome
 * that moved a target isn't recorded with the moved target, so it joins the
 * recorded fills with a later answer. An attack roll that is asked again arrives
 * after what was answered since it was made: Mirror Image's duplicates are rolled
 * for, Shield turns the hit into a miss, and the roller then adds a die.
 */
function replayContinuationSuffixFills(
  recordedFills: readonly BattleFill[],
  submittedFills: readonly BattleFill[],
): readonly BattleFill[] {
  let recordedSearchStart = 0;
  return submittedFills.filter((submittedFill) => {
    if (
      submittedFill.kind === "targetingSaveInterdictionOutcome" ||
      submittedFill.kind === "attackRoll"
    ) {
      return !recordedFills.some((recordedFill) =>
        replayContinuationRecordedFillMatches(recordedFill, submittedFill),
      );
    }
    const recordedIndex = recordedFills.findIndex(
      (recordedFill, index) =>
        index >= recordedSearchStart &&
        (replayContinuationRecordedFillMatches(recordedFill, submittedFill) ||
          targetFillMovedByWard(recordedFill, submittedFill, submittedFills)),
    );
    if (recordedIndex === -1) {
      return true;
    }
    recordedSearchStart = recordedIndex + 1;
    return false;
  });
}

/**
 * Whether a submitted fill repeats a recorded one, whatever its kind: the
 * answers from before a Reaction window arrive again with each new one.
 */
function replayContinuationRecordedFillMatches(
  recordedFill: BattleFill,
  submittedFill: BattleFill,
): boolean {
  return (
    recordedFill === submittedFill ||
    battleContinuationFillEquals(recordedFill, submittedFill)
  );
}

export function resolveReplayContinuationFromState(
  input: ReplayContinuationResolutionInput,
): BattleResolutionResult {
  const replayState = stateForSubjectContinuation(
    input.state,
    input.continuation,
  );
  const glyphStoredSpellReleaseReplay =
    input.continuation.glyphStoredSpellReleaseReplay;
  if (glyphStoredSpellReleaseReplay !== undefined) {
    return resolveGlyphStoredSpellReplayContinuationFromState(
      { ...input, state: replayState },
      glyphStoredSpellReleaseReplay,
    );
  }
  const result = resolveInterruptedAct(
    replayState,
    input.continuation.subject,
    (state) => resolveReplayedSubject({ ...input, state }),
  );
  if (result.tag !== "needsHoles" || result.checkpointBoundary !== undefined) {
    return result.tag === "resolved"
      ? mergeObjectOutcomeResult(result, input.continuation.objectOutcomes)
      : result;
  }
  if (waitsOnItsReaction(result, input.continuation.subject)) {
    const { attackDamageReductions } = input.continuation;
    const pendingState =
      attackDamageReductions === undefined
        ? result.state
        : stateWithRevisedActiveInterrupt(result.state, (active) => ({
            ...active,
            pendingAttackDamageReductions: attackDamageReductions,
          }));
    return {
      ...result,
      state: pendingState,
      snapshot: snapshotBattle(pendingState),
      checkpointBoundary: DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    };
  }
  const questionState = replayQuestionState(input, replayState, result);
  // The frame's evidence comes from the battle the question waits on.
  const continuation = replayContinuationAfterSequencePart(input, {
    ...result,
    state: questionState,
  });
  const pendingState = {
    ...questionState,
    interruptStack: [
      ...questionState.interruptStack,
      replayContinuationFrame(continuation, input.handledInterruptOccurrence),
    ],
  };
  return {
    ...result,
    state: pendingState,
    snapshot: snapshotBattle(pendingState),
  };
}

/**
 * Whether the checkpoint of the Reaction that the subject is waits for the
 * answer. A readied spell with several attacks waits in a frame of its own
 * instead, which keeps how far they got, as its cast does.
 */
function waitsOnItsReaction(
  result: Extract<BattleResolutionResult, { tag: "needsHoles" }>,
  subject: BattleSubject,
): boolean {
  const reaction = currentInterruptCheckpoint(result.state)?.activeInterrupt;
  return (
    reaction !== undefined &&
    result.spellAttackSequenceProgress === undefined &&
    sameBattleSubject(reaction.subject, subject)
  );
}

function resolveReplayedSubject(
  input: ReplayContinuationResolutionInput,
): BattleResolutionResult {
  const admission = admitBattleResolutionInput({
    state: input.state,
    subject: input.continuation.subject,
    fills: input.fills,
  });
  if (admission.tag === "staleCharacterProcedure") {
    return invalidResult(
      input.state,
      "staleSubject",
      "The interrupted character procedure reference is no longer bound to its actor.",
    );
  }
  return input.execution.resolveSubject(
    admitReplayContinuationSubject(
      admission.input,
      replayInterruptRouteOptions(
        input.continuation,
        input.handledInterruptOccurrence,
      ),
    ),
  );
}

/**
 * The battle a replay's question waits on. An attack replays from its roll, or
 * its hit's order from the step a window stopped it at, a compelled flight or
 * approach from its route, and a spell's cast replays from its start, unless
 * its attacks report how far they got. The
 * things after that point run again with each answer (a spell's cost, a use's
 * effect, what a hit does): the question waits on the battle as the window left
 * it, not with those things done. The next answer would otherwise do them a
 * second time, and a hit that attached a monster would refuse the attack that
 * made it.
 */
function replayQuestionState(
  input: ReplayContinuationResolutionInput,
  replayState: BattleState,
  result: Extract<BattleResolutionResult, { tag: "needsHoles" }>,
): BattleState {
  const { subject, attackHitOrderProgress } = input.continuation;
  const castReplaysFromItsStart =
    (subject.tag === "actionSpell" ||
      subject.tag === "bonusActionSpell" ||
      subject.tag === "spawnedCompanionTouchSpellProxy") &&
    result.spellAttackSequenceProgress === undefined &&
    subjectContinuationPhaseFor(result.state, subject)
      .acceptedAttackBurstAttack === undefined;
  return attackHitOrderProgress !== undefined ||
    replaysFromItsWindow(subject) ||
    castReplaysFromItsStart
    ? replayState
    : result.state;
}

/**
 * An attack replays from its roll. A compelled flight or approach replays from
 * its route: what it did after the window (it ended the command, and its End
 * Turn) runs again with each answer.
 */
function replaysFromItsWindow(subject: BattleSubject): boolean {
  return (
    attackReplaysFromItsRoll(subject) ||
    (subject.tag === "runtimeCommand" &&
      (subject.command === "executeCompelledFlee" ||
        subject.command === "executeCompelledApproach"))
  );
}

/** An attack without a spell. A Reaction attack keeps its own battle to wait on. */
function attackReplaysFromItsRoll(subject: BattleSubject): boolean {
  return (
    (subject.tag === "action" && subject.action === "attack") ||
    subject.tag === "companionAttack" ||
    subject.tag === "monkFocusFlurryOfBlowsStrike" ||
    isCharacterExtraAttackSubject(subject)
  );
}

function replayContinuationAfterSequencePart(
  input: ReplayContinuationResolutionInput,
  result: Extract<BattleResolutionResult, { tag: "needsHoles" }>,
): ReplayContinuationResolutionInput["continuation"] {
  const progress = result.spellAttackSequenceProgress;
  return progress === undefined ||
    input.continuation.parentPosition !== undefined ||
    input.continuation.glyphStoredSpellReleaseReplay !== undefined
    ? {
        ...input.continuation,
        ...acceptedSubjectReplayEvidence(
          subjectContinuationPhaseFor(result.state, input.continuation.subject),
        ),
      }
    : {
        ...input.continuation,
        ...acceptedSubjectReplayEvidence(
          subjectContinuationPhaseFor(result.state, input.continuation.subject),
        ),
        fills: input.fills,
        spellAttackSequenceProgress: progress,
      };
}

function admitReplayContinuationSubject(
  input: AdmittedBattleResolutionInput,
  interruptRouteOptions: Extract<
    BattleInterruptRouteOptions,
    { readonly replayingInterruptedProcedure: true }
  >,
): AdmittedReplayContinuationSubject {
  return {
    input,
    interruptRouteOptions,
    [admittedReplayContinuationSubject]: true,
  };
}

function replayInterruptRouteOptions(
  continuation: Extract<
    BattleInterruptedProcedure,
    { readonly kind: "replay" }
  >,
  handledInterruptOccurrence: BattleHandledInterruptOccurrence,
): Extract<
  BattleInterruptRouteOptions,
  { readonly replayingInterruptedProcedure: true }
> {
  return {
    replayingInterruptedProcedure: true,
    ...handledInterruptRouteProjection(handledInterruptOccurrence),
    recordedFills: continuation.fills,
    ...optionalProperty("replayParentPosition", continuation.parentPosition),
    ...optionalProperty(
      "spellAttackSequenceProgress",
      continuation.spellAttackSequenceProgress,
    ),
    ...optionalProperty(
      "attackHitOrderProgress",
      continuation.attackHitOrderProgress,
    ),
    ...optionalProperty("objectOutcomes", continuation.objectOutcomes),
    ...optionalProperty(
      "pendingAttackDamageReductions",
      continuation.attackDamageReductions,
    ),
    ...optionalProperty(
      "spatialMeleeSpellAttackProxyCommitCheckpoint",
      continuation.spatialMeleeSpellAttackProxyCommitCheckpoint ??
        (handledInterruptOccurrence.trigger === "attackHit"
          ? handledInterruptOccurrence.spatialMeleeSpellAttackProxyCommitCheckpoint
          : undefined),
    ),
    ...optionalProperty(
      "siphoningSpellCastCommitCheckpoint",
      continuation.siphoningSpellCastCommitCheckpoint ??
        (handledInterruptOccurrence.trigger === "attackHit"
          ? handledInterruptOccurrence.siphoningSpellCastCommitCheckpoint
          : undefined),
    ),
  };
}

function resolveGlyphStoredSpellReplayContinuationFromState(
  input: ReplayContinuationResolutionInput,
  replay: GlyphStoredSpellReleaseReplayContext,
): BattleResolutionResult {
  const result = input.execution.releaseStoredGlyph({
    state: input.state,
    profile: replay.profile,
    witness: {
      ...replay.witness,
      fills: input.fills,
    },
    handledInterruptTrigger: input.handledInterruptOccurrence.trigger,
  });
  if (result.tag === "released") {
    return mergeObjectOutcomeResult(
      {
        tag: "resolved",
        state: result.state,
        snapshot: snapshotBattle(result.state),
      },
      input.continuation.objectOutcomes,
    );
  }
  if (result.tag === "needsHoles") {
    if (result.frontier.kind !== "holes") {
      return {
        tag: "needsHoles",
        state: result.state,
        frontier: result.frontier,
        snapshot: snapshotBattle(result.state),
        ...optionalProperty("checkpointBoundary", result.checkpointBoundary),
      };
    }
    if (result.checkpointBoundary !== undefined) {
      return needsHolesResult(
        result.state,
        input.continuation.subject,
        result.frontier.holes,
        result.checkpointBoundary,
      );
    }
    const pendingState = {
      ...result.state,
      interruptStack: [
        ...result.state.interruptStack,
        replayContinuationFrame(
          { ...input.continuation, fills: input.fills },
          input.handledInterruptOccurrence,
        ),
      ],
    };
    return needsHolesResult(
      pendingState,
      input.continuation.subject,
      result.frontier.holes,
      DURABLE_CONTINUATION_CHECKPOINT_BOUNDARY,
    );
  }
  if (result.tag === "notFound") {
    return invalidResult(
      result.state,
      "staleSubject",
      "Glyph stored spell release replay no longer has a matching durable occurrence.",
    );
  }
  /* v8 ignore start -- @preserve -- Malformed resolution input: this guard exists only to reject a fill that contradicts the admitted subject's discovered hole contract. */
  if (result.tag === "ambiguousOccurrence") {
    /* v8 ignore next -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
    return invalidResult(
      result.state,
      "invalidFill",
      "Glyph stored spell release replay matched multiple durable occurrences.",
    );
  }
  /* v8 ignore stop -- @preserve */
  /* v8 ignore start -- @preserve -- Malformed resolution input: this branch rejects fills that contradict the admitted subject's discovered holes or current typed runtime constraints. */
  return Match.value(result).pipe(
    Match.when({ tag: "needsTargetSpatialFacts" }, (unqualified) =>
      invalidResult(
        unqualified.state,
        "invalidFill",
        "Glyph stored spell release replay requires its recorded enemy proximity qualification.",
      ),
    ),
    Match.when({ tag: "invalidWitness" }, (invalid) =>
      invalidResult(
        invalid.state,
        "invalidFill",
        invalid.message ??
          `Glyph stored spell release replay witness is invalid: ${invalid.reason}.`,
      ),
    ),
    Match.exhaustive,
  );
  /* v8 ignore stop -- @preserve */
}
// KERNEL-COVERAGE: runtime-owner BATTLE.SPELL.CLOUDKILL_AREA_HAZARD_LIFECYCLE
