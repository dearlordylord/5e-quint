// spells.md, "Sanctuary": "any creature who targets the warded creature with
// an attack roll or a damaging spell must succeed on a Wisdom saving throw or
// either choose a new target or lose the attack or spell."
import type {
  BattleFill,
  BattleResolutionResult,
  BattleState,
} from "../battle-state-execution.ts";
import { ATTACK_TARGET_HOLE_ID } from "./battle-runtime-protocol.ts";
import { snapshotBattle } from "./battle-snapshot.ts";
import type { attackTargetHole } from "./hole-helpers.ts";
import { needsHolesResult } from "./needs-holes-result.ts";
import type { ReactionAttackSubject } from "./reaction-attack-option.ts";
import { invalidResult } from "./result-helpers.ts";
import {
  type AttackRollTargetingSaveInterdictionCheck,
  targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement,
  targetingSaveInterdictionCheck,
} from "./targeting-save-interdiction.ts";
import {
  battleSubjectForReplay,
  sameBattleSubject,
} from "../battle-subjects.ts";
import { checkpointWithAcceptedSubjectReplayEvidence } from "./subject-continuation-phase.ts";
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

/**
 * The ward's save before a reaction attack's roll, or null once it is passed
 * or there is no ward. A failed save loses the attack: the Reaction is spent
 * and nothing is fired or thrown. An Opportunity Attack has no other target.
 * A released readied attack can turn to another creature it could take
 * (ASSUMPTIONS.md A226). The table's answers stay with the attack it chose,
 * so the questions after the move still name that attack.
 */
export function reactionAttackWardResult(input: {
  readonly state: BattleState;
  readonly subject: ReactionAttackSubject;
  readonly fills: readonly BattleFill[];
  readonly targetHole: ReturnType<typeof attackTargetHole>;
  readonly atNewTarget: ReactionAttackAtNewTarget;
}): BattleResolutionResult | null {
  const { state, subject, targetHole } = input;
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
  return check.tag === "newTarget" ? atNewTarget(input, check) : null;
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

function atNewTarget(
  input: Parameters<typeof reactionAttackWardResult>[0],
  check: Extract<
    AttackRollTargetingSaveInterdictionCheck,
    { readonly tag: "newTarget" }
  >,
): BattleResolutionResult {
  const { state, subject, fills } = input;
  const aboutTarget = (fill: BattleFill) =>
    (fill.kind === "targetChoice" || fill.kind === "targetSpatialFacts") &&
    fill.holeId === ATTACK_TARGET_HOLE_ID;
  const movedSubject = { ...subject, targetId: check.targetId };
  const moved = input.atNewTarget({
    state: withRecordsOf(state, subject, movedSubject),
    subject: movedSubject,
    fills: [
      ...fills.filter((fill) => !aboutTarget(fill)),
      targetChoiceFillAfterAttackRedirectionWardAttackRollReplacement({
        fill: answeredTarget(subject, fills),
        replacement: check,
      }),
    ],
  });
  return asOriginalAttack(input, movedSubject, moved);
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
  { state, subject }: Parameters<typeof reactionAttackWardResult>[0],
  movedSubject: ReactionAttackSubject,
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
  const resultState = withRecordsInNewCheckpoints(
    withRecordsOf(moved.state, movedSubject, subject),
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
