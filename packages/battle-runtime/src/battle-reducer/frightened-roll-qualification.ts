import { battleAttackHostParticipantId } from "./attack-damage-events.ts";
// KERNEL-COVERAGE: runtime-owner BATTLE.ATTACK.CONDITION_ROLL_MODE BATTLE.PERCEPTION.OBSERVER_SIGHT
import { ESCAPE_GRAPPLE_OUTCOME_HOLE_ID } from "./battle-runtime-protocol.ts";
import type {
  AdmittedBattleResolutionInput,
  BattleFill,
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

/**
 * Qualify the sight-dependent rule before exposing a roll. Re-execution starts
 * from the same state, adding only witnesses owned by the exact pending roll;
 * it never commits a provisional attack, spell cost, or check.
 */
export function resolveWithFrightenedRollQualification(
  input: AdmittedBattleResolutionInput,
  resolve: (input: AdmittedBattleResolutionInput) => BattleResolutionResult,
): BattleResolutionResult {
  const rollerId =
    input.subject.tag === "companionAttack"
      ? battleAttackHostParticipantId(input.subject)
      : "reactorId" in input.subject
        ? input.subject.reactorId
        : input.subject.actorId;
  const sightFills = input.fills.filter(
    (
      fill,
    ): fill is Extract<
      BattleFill,
      { readonly kind: "frightenedSourceSight" }
    > => fill.kind === "frightenedSourceSight",
  );
  if (new Set(sightFills.map((fill) => fill.holeId)).size !== sightFills.length)
    return invalidResult(
      input.state,
      "invalidFill",
      "Each source-of-fear sight hole must be answered once.",
    );
  const ordinaryFills = input.fills.filter(
    (fill) => fill.kind !== "frightenedSourceSight",
  );
  let state = input.state;
  const alreadyAccepted =
    subjectContinuationPhaseFor(state, input.subject)
      .acceptedFrightenedSourceSight ?? [];
  for (const fill of sightFills) {
    const accepted = alreadyAccepted.find(
      (witness) => frightenedSourceSightHole(witness).holeId === fill.holeId,
    );
    if (
      accepted !== undefined &&
      !frightenedSourceSightAnswerMatches(accepted, fill)
    ) {
      return invalidResult(
        input.state,
        "invalidFill",
        "Source-of-fear sight facts contradict the accepted answer for this roll.",
      );
    }
  }
  const remaining = new Set(
    sightFills.filter(
      (fill) =>
        !alreadyAccepted.some(
          (witness) =>
            frightenedSourceSightHole(witness).holeId === fill.holeId,
        ),
    ),
  );
  for (let step = 0; step <= sightFills.length; step++) {
    const phase = subjectContinuationPhaseFor(state, input.subject);
    const witnesses = phase.acceptedFrightenedSourceSight ?? [];
    const knownSources = frightenedSourceIds(state, rollerId);
    const hasKnownFearSource = knownSources.length > 0;
    const fills = hasKnownFearSource
      ? ordinaryFills.filter(
          (fill) =>
            !isOrdinaryRoll(fill) ||
            witnesses.some(
              (witness) =>
                witness.rollerId === rollerId &&
                witness.rollHoleId === fill.holeId &&
                witness.sourceIds.length === knownSources.length &&
                witness.sourceIds.every((id) => knownSources.includes(id)),
            ),
        )
      : ordinaryFills;
    const result = resolve({ ...input, state, fills });
    if (result.tag !== "needsHoles" || result.frontier.kind !== "holes")
      return remaining.size === 0
        ? result
        : invalidResult(
            input.state,
            "invalidFill",
            "Source-of-fear sight facts do not answer a current roll.",
          );
    const currentSources = frightenedSourceIds(result.state, rollerId);
    const roll = result.frontier.holes.find(
      (hole) =>
        (hole.kind === "attackRoll" ||
          hole.kind === "abilityCheck" ||
          hole.kind === "spellcastingAbilityCheck" ||
          (hole.kind === "grappleOutcome" && hole.mode === "escapeCheck")) &&
        !witnesses.some(
          (witness) =>
            witness.rollerId === rollerId &&
            witness.rollHoleId === hole.holeId &&
            witness.rollHoleInstanceKey === hole.holeInstanceKey &&
            witness.sourceIds.length === currentSources.length &&
            witness.sourceIds.every((id) => currentSources.includes(id)),
        ),
    );
    if (roll === undefined)
      return remaining.size === 0
        ? result
        : invalidResult(
            input.state,
            "invalidFill",
            "Source-of-fear sight facts were supplied before a roll was requested.",
          );
    const sourceIds = frightenedSourceIds(result.state, rollerId);
    if (sourceIds.length === 0)
      return remaining.size === 0
        ? result
        : invalidResult(
            input.state,
            "invalidFill",
            "The roller has no known source of fear.",
          );
    if (
      witnesses.some(
        (witness) =>
          witness.rollerId === rollerId &&
          witness.rollHoleId === roll.holeId &&
          witness.rollHoleInstanceKey === roll.holeInstanceKey &&
          witness.sourceIds.length === sourceIds.length &&
          witness.sourceIds.every((id) => sourceIds.includes(id)),
      )
    )
      return remaining.size === 0
        ? result
        : invalidResult(
            input.state,
            "invalidFill",
            "Unexpected source-of-fear sight answer.",
          );
    const hole = frightenedSourceSightHole({
      rollerId,
      rollHoleId: roll.holeId,
      rollHoleInstanceKey: roll.holeInstanceKey,
      sourceIds,
    });
    const fill = [...remaining].find((fill) => fill.holeId === hole.holeId);
    if (fill === undefined) {
      if (
        ordinaryFills.some(
          (fill) => isOrdinaryRoll(fill) && fill.holeId === roll.holeId,
        )
      ) {
        return invalidResult(
          input.state,
          "invalidFill",
          "Resolve source-of-fear sight before submitting this roll.",
        );
      }
      return { ...result, frontier: { ...result.frontier, holes: [hole] } };
    }
    const qualification = resolveFrightenedSourceSight({
      state: result.state,
      subject: input.subject,
      hole,
      fill,
      ...(input.battleObserverSenses === undefined
        ? {}
        : { battleObserverSenses: input.battleObserverSenses }),
    });
    if (qualification.tag === "invalid")
      return invalidResult(input.state, "invalidFill", qualification.message);
    remaining.delete(fill);
    state = stateWithRollWitness(state, input, qualification.witness);
  }
  return invalidResult(
    input.state,
    "invalidFill",
    "Source-of-fear sight qualification did not reach its roll.",
  );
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
