import { battleAttackHostParticipantId } from "./attack-damage-events.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.CONDITION_ROLL_MODE BATTLE.PERCEPTION.OBSERVER_SIGHT
import { ESCAPE_GRAPPLE_OUTCOME_HOLE_ID } from "./battle-runtime-protocol.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleFill,
  BattleHole,
  BattleFrightenedSourceSightHole,
  BattleResolutionResult,
  BattleState,
  BattleFrightenedSourceSightWitness,
} from "../battle-state-execution.ts";
import {
  frightenedSourceIds,
  frightenedSourceSightAnswerMatches,
  frightenedSourceSightHole,
  resolveFrightenedSourceSight,
} from "./frightened-source-sight.ts";
import type { CombatantId } from "../identity.ts";
import { subjectContinuationPhaseFor } from "./subject-continuation-phase.ts";
import { invalidResult } from "./result-helpers.ts";

function isOrdinaryRoll(fill: BattleFill): boolean {
  return (
    fill.kind === "attackRoll" ||
    fill.kind === "abilityCheck" ||
    (fill.kind === "grappleOutcome" &&
      fill.holeId === ESCAPE_GRAPPLE_OUTCOME_HOLE_ID)
  );
}

type SightFill = Extract<
  BattleFill,
  { readonly kind: "frightenedSourceSight" }
>;
type SightStep =
  | { readonly tag: "continue"; readonly state: BattleState }
  | { readonly tag: "done"; readonly result: BattleResolutionResult };
type SightResolution = {
  readonly input: AdmittedBattleResolutionInput;
  readonly rollerId: CombatantId;
  readonly ordinaryFills: readonly BattleFill[];
  readonly remaining: Set<SightFill>;
};

/**
 * Qualify the sight-dependent rule before exposing a roll. Re-execution starts
 * from the same state, adding only witnesses owned by the exact pending roll;
 * it never commits a provisional attack, spell cost, or check.
 */
export function resolveWithFrightenedRollQualification(
  input: AdmittedBattleResolutionInput,
  resolve: (input: AdmittedBattleResolutionInput) => BattleResolutionResult,
  /** The subject waits at a Reaction window: its roll is another creature's. */
  waitsAtWindow: () => boolean = () => false,
): BattleResolutionResult {
  const sightFills = input.fills.filter(
    (fill): fill is SightFill => fill.kind === "frightenedSourceSight",
  );
  const issue = sightReplayIssue(input, sightFills);
  if (issue !== null) return invalidResult(input.state, "invalidFill", issue);
  const accepted = acceptedSightWitnesses(input.state, input);
  const resolution: SightResolution = {
    input,
    rollerId: battleSubjectRollerId(input.subject),
    ordinaryFills: input.fills.filter(
      (fill) => fill.kind !== "frightenedSourceSight",
    ),
    remaining: new Set(
      sightFills.filter(
        (fill) => acceptedSightAnswer(accepted, fill) === undefined,
      ),
    ),
  };
  let state = input.state;
  for (let step = 0; step <= sightFills.length; step++) {
    const next = resolveSightStep(resolution, state, resolve, waitsAtWindow);
    if (next.tag === "done") return next.result;
    state = next.state;
  }
  return invalidResult(
    input.state,
    "invalidFill",
    "Source-of-fear sight qualification did not reach its roll.",
  );
}

/**
 * The creature whose rolls a subject asks for. A Reaction's is the one that
 * reacts, not the one whose turn it interrupts, which its subject names as the
 * actor.
 */
export function battleSubjectRollerId(
  subject: AdmittedBattleResolutionInput["subject"],
): CombatantId {
  return subject.tag === "companionAttack"
    ? battleAttackHostParticipantId(subject)
    : "readiedSpellCasterId" in subject
      ? subject.readiedSpellCasterId
      : "reactorId" in subject
        ? subject.reactorId
        : subject.actorId;
}

function acceptedSightWitnesses(
  state: BattleState,
  input: AdmittedBattleResolutionInput,
) {
  return (
    subjectContinuationPhaseFor(state, input.subject)
      .acceptedFrightenedSourceSight ?? []
  );
}

function acceptedSightAnswer(
  witnesses: readonly BattleFrightenedSourceSightWitness[],
  fill: SightFill,
) {
  return witnesses.find(
    (witness) => frightenedSourceSightHole(witness).holeId === fill.holeId,
  );
}

/** Replay answers may repeat the accepted facts, never replace them. */
function sightReplayIssue(
  input: AdmittedBattleResolutionInput,
  fills: readonly SightFill[],
): string | null {
  if (new Set(fills.map((fill) => fill.holeId)).size !== fills.length)
    return "Each source-of-fear sight hole must be answered once.";
  const witnesses = acceptedSightWitnesses(input.state, input);
  const contradicts = fills.some((fill) => {
    const accepted = acceptedSightAnswer(witnesses, fill);
    return (
      accepted !== undefined &&
      !frightenedSourceSightAnswerMatches(accepted, fill)
    );
  });
  return contradicts
    ? "Source-of-fear sight facts contradict the accepted answer for this roll."
    : null;
}

function witnessNamesSources(
  witness: BattleFrightenedSourceSightWitness,
  sources: readonly CombatantId[],
) {
  return (
    witness.sourceIds.length === sources.length &&
    witness.sourceIds.every((id) => sources.includes(id))
  );
}

/** Hold submitted rolls back until their exact actor and source set are qualified. */
function fillsForQualifiedRolls(
  resolution: SightResolution,
  state: BattleState,
) {
  const sources = frightenedSourceIds(state, resolution.rollerId);
  if (sources.length === 0) return resolution.ordinaryFills;
  const witnesses = acceptedSightWitnesses(state, resolution.input);
  return resolution.ordinaryFills.filter(
    (fill) =>
      !isOrdinaryRoll(fill) ||
      witnesses.some(
        (witness) =>
          witness.rollerId === resolution.rollerId &&
          witness.rollHoleId === fill.holeId &&
          witnessNamesSources(witness, sources),
      ),
  );
}

function isSightDependentRoll(hole: BattleHole): boolean {
  return (
    hole.kind === "attackRoll" ||
    hole.kind === "abilityCheck" ||
    hole.kind === "spellcastingAbilityCheck" ||
    (hole.kind === "grappleOutcome" && hole.mode === "escapeCheck")
  );
}

function witnessQualifiesHole(
  witness: BattleFrightenedSourceSightWitness,
  hole: BattleHole,
  resolution: SightResolution,
  sources: readonly CombatantId[],
) {
  return (
    witness.rollerId === resolution.rollerId &&
    witness.rollHoleId === hole.holeId &&
    witness.rollHoleInstanceKey === hole.holeInstanceKey &&
    witnessNamesSources(witness, sources)
  );
}

function finishSightResolution(
  resolution: SightResolution,
  result: BattleResolutionResult,
  message: string,
): Extract<SightStep, { readonly tag: "done" }> {
  return {
    tag: "done",
    result:
      resolution.remaining.size === 0
        ? result
        : invalidResult(resolution.input.state, "invalidFill", message),
  };
}

/** Discover only a current roll; facts for later or absent rolls cannot be consumed. */
function pendingSightHole(
  resolution: SightResolution,
  state: BattleState,
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
):
  | { readonly tag: "pending"; readonly hole: BattleFrightenedSourceSightHole }
  | Extract<SightStep, { readonly tag: "done" }> {
  if (result.frontier.kind !== "holes")
    return finishSightResolution(
      resolution,
      result,
      "Source-of-fear sight facts do not answer a current roll.",
    );
  const witnesses = acceptedSightWitnesses(state, resolution.input);
  const sources = frightenedSourceIds(result.state, resolution.rollerId);
  const roll = result.frontier.holes.find(
    (hole) =>
      isSightDependentRoll(hole) &&
      !witnesses.some((witness) =>
        witnessQualifiesHole(witness, hole, resolution, sources),
      ),
  );
  if (roll === undefined)
    return finishSightResolution(
      resolution,
      result,
      "Source-of-fear sight facts were supplied before a roll was requested.",
    );
  if (sources.length === 0)
    return finishSightResolution(
      resolution,
      result,
      "The roller has no known source of fear.",
    );
  return {
    tag: "pending",
    hole: frightenedSourceSightHole({
      rollerId: resolution.rollerId,
      rollHoleId: roll.holeId,
      rollHoleInstanceKey: roll.holeInstanceKey,
      sourceIds: sources,
    }),
  };
}

function requestSightAnswer(
  resolution: SightResolution,
  result: Extract<BattleResolutionResult, { readonly tag: "needsHoles" }>,
  hole: BattleFrightenedSourceSightHole,
): SightStep {
  if (result.frontier.kind !== "holes")
    return finishSightResolution(
      resolution,
      result,
      "Source-of-fear sight facts do not answer a current roll.",
    );
  const submittedRoll = resolution.ordinaryFills.some(
    (fill) => isOrdinaryRoll(fill) && fill.holeId === hole.rollHoleId,
  );
  return {
    tag: "done",
    result: submittedRoll
      ? invalidResult(
          resolution.input.state,
          "invalidFill",
          "Resolve source-of-fear sight before submitting this roll.",
        )
      : { ...result, frontier: { ...result.frontier, holes: [hole] } },
  };
}

/** Consume one table answer, retaining only its witness on the replay state. */
function resolveSightStep(
  resolution: SightResolution,
  state: BattleState,
  resolve: (input: AdmittedBattleResolutionInput) => BattleResolutionResult,
  waitsAtWindow: () => boolean,
): SightStep {
  const result = resolve({
    ...resolution.input,
    state,
    fills: fillsForQualifiedRolls(resolution, state),
  });
  if (waitsAtWindow()) return { tag: "done", result: result };
  if (result.tag !== "needsHoles")
    return finishSightResolution(
      resolution,
      result,
      "Source-of-fear sight facts do not answer a current roll.",
    );
  const pending = pendingSightHole(resolution, state, result);
  if (pending.tag === "done") return pending;
  const fill = [...resolution.remaining].find(
    (candidate) => candidate.holeId === pending.hole.holeId,
  );
  if (fill === undefined)
    return requestSightAnswer(resolution, result, pending.hole);
  const qualification = resolveFrightenedSourceSight({
    state: result.state,
    subject: resolution.input.subject,
    hole: pending.hole,
    fill,
    ...(resolution.input.battleObserverSenses === undefined
      ? {}
      : { battleObserverSenses: resolution.input.battleObserverSenses }),
  });
  if (qualification.tag === "invalid")
    return {
      tag: "done",
      result: invalidResult(
        resolution.input.state,
        "invalidFill",
        qualification.message,
      ),
    };
  resolution.remaining.delete(fill);
  return {
    tag: "continue",
    state: stateWithRollWitness(state, resolution.input, qualification.witness),
  };
}

function stateWithRollWitness(
  state: BattleState,
  input: AdmittedBattleResolutionInput,
  witness: BattleFrightenedSourceSightWitness,
): BattleState {
  const phase = subjectContinuationPhaseFor(state, input.subject);
  return {
    ...state,
    subjectResolutionPhase: {
      ...phase,
      acceptedFrightenedSourceSight: [
        ...(phase.acceptedFrightenedSourceSight ?? []),
        witness,
      ],
    },
  };
}
