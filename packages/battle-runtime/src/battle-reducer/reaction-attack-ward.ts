// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import {
  ATTACK_ROLL_HOLE_ID,
  ATTACK_TARGET_HOLE_ID,
} from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { attackTargetHole } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { ReactionAttackSubject } from "./reaction-attack-option.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";
import {
  battleSubjectForReplay,
  sameBattleSubject,
} from "../battle-subjects.ts";
import {
  checkpointWithAcceptedSubjectReplayEvidence,
  subjectContinuationPhaseFor,
} from "./subject-continuation-phase.ts";
import type { CombatantId } from "../identity.ts";
import { combatantIdsOnBattlefield } from "./away-from-battlefield.ts";
import { readiedAttackOption } from "./ready.ts";
import { attackActionOptionsForReaction } from "./attack-damage-apply.ts";
import { damageTakenReactionRequestsField } from "./damage-taken-reaction-requests.ts";

type TargetChoiceFill = Extract<BattleFill, { readonly kind: "targetChoice" }>;

/** The reaction attack again, at the new target that a ward moved it to. */
export type ReactionAttackAtNewTarget = (moved: {
  readonly state: BattleState;
  readonly subject: ReactionAttackSubject;
  readonly fills: readonly BattleFill[];
}) => BattleResolutionResult;

type ReactionAttackAtItsTarget = {
  readonly state: BattleState;
  readonly subject: ReactionAttackSubject;
  readonly fills: readonly BattleFill[];
  readonly atNewTarget: ReactionAttackAtNewTarget;
};

/**
 * The ward's save before a reaction attack's roll, or null once it is passed
 * or there is no ward. A failed save loses the attack: the Reaction is spent
 * and nothing is fired or thrown. An Opportunity Attack has no other target.
 * A released readied attack can turn to another creature it could take
 * (ASSUMPTIONS.md A226). The table's answers stay with the attack it chose,
 * so the questions after the move still name that attack.
 */
export function reactionAttackWardResult(
  input: ReactionAttackAtItsTarget & {
    readonly targetHole: ReturnType<typeof attackTargetHole>;
  },
): BattleResolutionResult | null {
  const { state, subject, targetHole } = input;
  if (isAtAcceptedNewTarget(state, subject)) return null;
  const {
    requiresThrownWeaponLanding: _landing,
    endsReactionIfImpossible: _impossible,
    ...attack
  } = targetHole.attack;
  const targetChoices = reactionAttackTargetChoices(state, subject);
  const check = targetingSaveInterdictionCheck({
    state,
    attack,
    targetChoices,
    // What the table says of each new target's Reactions to the damage.
    ...damageTakenReactionRequestsField(state, {
      damageSourceId: subject.reactorId,
      damagedIds: targetChoices,
      distanceIsAsked: true,
    }),
    triggeringProcedureRef: subject.procedureRef,
    triggeringCombatantId: subject.reactorId,
    wardedCombatantId: subject.targetId,
    triggeringTargetEventId: ATTACK_TARGET_HOLE_ID,
    replacementTargetKind: "attackRoll",
    fills: input.fills,
  });
  if (check.tag === "needsHoles") {
    return needsHolesResult(state, subject, [check.hole]);
  }
  if (check.tag === "invalid") {
    return invalidResult(state, "invalidFill", check.message);
  }
  if (check.tag === "lost") {
    return { tag: "resolved", state, snapshot: snapshotBattle(state) };
  }
  return check.tag === "newTarget"
    ? attackAtNewTarget(
        input,
        targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
          fill: answeredTarget(subject, input.fills),
          replacement: check,
        }),
      )
    : null;
}

/**
 * The creatures the reaction attack could take. An Opportunity Attack's and
 * Retaliation's trigger names theirs; a readied attack takes any creature it
 * reaches when it is released.
 */
function reactionAttackTargetChoices(
  state: BattleState,
  subject: ReactionAttackSubject,
): readonly CombatantId[] {
  if (subject.command !== "releaseReadiedAttack") return [subject.targetId];
  const readied = state.readiedResponses.get(subject.reactorId);
  if (readied?.response.kind !== "attack") return [subject.targetId];
  const { procedureRef } = readied.response.selection;
  // The attack it already made counts: a shot fired before the move.
  const attacks = attackActionOptionsForReaction(
    state,
    subject,
    subject.reactorId,
  );
  return combatantIdsOnBattlefield(state).filter(
    (targetId) =>
      targetId === subject.targetId ||
      readiedAttackOption(
        state,
        subject.reactorId,
        targetId,
        procedureRef,
        attacks,
      ) !== undefined,
  );
}

/**
 * The attack at the creature that wards already turned it to, or null when they
 * turned it to none or it isn't rolled yet. The save is made when the attack
 * chooses its target, so a ward that ends or starts later changes nothing.
 */
export function reactionAttackAtAcceptedNewTarget(
  input: ReactionAttackAtItsTarget,
): BattleResolutionResult | null {
  const accepted = subjectContinuationPhaseFor(
    input.state,
    input.subject,
  ).acceptedNewTarget;
  return accepted === undefined || accepted.value === input.subject.targetId
    ? null
    : attackAtNewTarget(input, accepted);
}

/** Whether the attack, already rolled, was turned to this target by a ward. */
function isAtAcceptedNewTarget(
  state: BattleState,
  subject: ReactionAttackSubject,
): boolean {
  return (
    subjectContinuationPhaseFor(state, subject).acceptedNewTarget?.value ===
    subject.targetId
  );
}

function attackAtNewTarget(
  input: ReactionAttackAtItsTarget,
  newTarget: TargetChoiceFill,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const aboutTarget = (fill: BattleFill) =>
    (fill.kind === "targetChoice" || fill.kind === "targetSpatialFacts") &&
    fill.holeId === ATTACK_TARGET_HOLE_ID;
  const movedSubject = { ...subject, targetId: newTarget.value };
  const moved = input.atNewTarget({
    state: withRecordsOf(state, subject, movedSubject),
    subject: movedSubject,
    fills: [...fills.filter((fill) => !aboutTarget(fill)), newTarget],
  });
  return asOriginalAttack(input, movedSubject, newTarget, moved);
}

/**
 * The battle with what the attack has spent and rolled so far (its ammunition,
 * its thrown weapon, its rerolls) kept for the other attack. The moved attack
 * reads and writes them as its own, and the table's battle keeps them for the
 * attack it chose.
 */
function withRecordsOf(
  state: BattleState,
  from: ReactionAttackSubject,
  to: ReactionAttackSubject,
): BattleState {
  const phase = state.subjectResolutionPhase;
  return phase.kind === "subjectContinuation" &&
    sameBattleSubject(phase.subject, from)
    ? { ...state, subjectResolutionPhase: { ...phase, subject: to } }
    : state;
}

/**
 * The battle that a rolled attack waits in, with the creature that a ward
 * turned it to. A second ward may have turned it on already.
 */
function withAcceptedNewTarget(
  state: BattleState,
  subject: ReactionAttackSubject,
  newTarget: TargetChoiceFill,
): BattleState {
  const phase = subjectContinuationPhaseFor(state, subject);
  return {
    ...state,
    subjectResolutionPhase: {
      ...phase,
      acceptedNewTarget: phase.acceptedNewTarget ?? newTarget,
    },
  };
}

/**
 * A Reaction window that the moved attack opened kept none of its records:
 * they were the moved attack's then. It keeps them now, for the attack the
 * table chose, which it resumes.
 */
function withRecordsInNewCheckpoints(
  state: BattleState,
  checkpointsBefore: number,
): BattleState {
  return {
    ...state,
    interruptStack: state.interruptStack.map((frame, index) =>
      index < checkpointsBefore || frame.kind !== "interruptCheckpoint"
        ? frame
        : {
            ...frame,
            frame: checkpointWithAcceptedSubjectReplayEvidence(
              state,
              frame.frame,
              {},
            ),
          },
    ),
  };
}

/**
 * The moved attack's result, put back as the original attack's: its questions
 * replay the attack the Reaction chose. A new target it can't be made against
 * is a wrong answer, not one that ends the Reaction.
 */
function asOriginalAttack(
  { state, subject, fills }: ReactionAttackAtItsTarget,
  movedSubject: ReactionAttackSubject,
  newTarget: TargetChoiceFill,
  moved: BattleResolutionResult,
): BattleResolutionResult {
  if (moved.tag === "invalid" && moved.reactionCannotReachTarget === true) {
    return invalidResult(
      state,
      "invalidFill",
      `The attack can't be made against ${movedSubject.targetId} as its new target: ${moved.message}`,
    );
  }
  if (moved.tag === "invalid") return moved;
  const recorded = withRecordsOf(moved.state, movedSubject, subject);
  const isRolled = fills.some(
    (fill) => fill.kind === "attackRoll" && fill.holeId === ATTACK_ROLL_HOLE_ID,
  );
  const resultState = withRecordsInNewCheckpoints(
    moved.tag === "needsHoles" && isRolled
      ? withAcceptedNewTarget(recorded, subject, newTarget)
      : recorded,
    state.interruptStack.length,
  );
  const result = {
    ...moved,
    state: resultState,
    snapshot: snapshotBattle(resultState),
  };
  return result.tag === "needsHoles" && result.frontier.kind === "holes"
    ? {
        ...result,
        frontier: {
          ...result.frontier,
          replaySubject: battleSubjectForReplay(subject),
        },
      }
    : result;
}

/**
 * The answer that named the warded creature. The facts of a reaction attack's
 * target may come with the Reaction's decision instead.
 */
function answeredTarget(
  subject: ReactionAttackSubject,
  fills: readonly BattleFill[],
): TargetChoiceFill {
  const spatialFacts = fills.flatMap((fill) =>
    fill.holeId === ATTACK_TARGET_HOLE_ID &&
    (fill.kind === "targetChoice" || fill.kind === "targetSpatialFacts")
      ? (fill.spatialFacts ?? [])
      : [],
  );
  return {
    kind: "targetChoice",
    holeId: ATTACK_TARGET_HOLE_ID,
    value: subject.targetId,
    spatialFacts,
  };
}
