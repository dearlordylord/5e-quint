// The one owner of the refusal of a stray answer: one that is sent to a Reaction,
// with its choice or later, and answers no question of it.
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { battleHoleAcceptsFill } from "./battle-reducer/hole-helpers.ts";
import type {
  BattleFill,
  BattleHole,
  BattleState,
} from "./battle-state-execution.ts";
import type { BattleRuntimeResolutionResult } from "./battle-session-execution.ts";
import { sameBattleSubject, type BattleSubject } from "./battle-subjects.ts";

export const STRAY_REACTION_ANSWER_MESSAGE =
  "Fills sent with this Reaction must answer its questions.";

export const ANSWER_AHEAD_OF_REACTION_MESSAGE =
  "Another Reaction can be taken before this one goes on, and an answer sent now isn't asked before it. Send only the answers to the listed questions, and the others after the other Reaction, when they are asked.";

/**
 * Why one of these answers is refused, or null if none is stray: without it, the Reaction would stop at
 * exactly the same question or Reaction window. A transaction would keep it and
 * refuse every right answer after it.
 *
 * The first answer to a question listed with the choice, or to one that is open
 * now or was before these answers, is never stray: it may come before the others.
 * Nor are the facts for the attack's own target, which may say nothing. Once the
 * Reaction is over, nothing is kept.
 */
export function strayReactionAnswerIssue(input: {
  readonly reaction: BattleSubject;
  readonly offered: readonly BattleHole[];
  readonly fills: readonly BattleFill[];
  readonly resolution: BattleRuntimeResolutionResult;
  readonly resolveWith: (
    fills: readonly BattleFill[],
  ) => BattleRuntimeResolutionResult;
}): string | null {
  const { reaction, offered, fills, resolution, resolveWith } = input;
  if (
    resolution.tag !== "needsHoles" ||
    !isReactionUnderWay(resolution.session.state, reaction)
  )
    return null;
  const { frontier } = resolution.envelope;
  const questions =
    frontier.kind === "holes" ? [...offered, ...frontier.holes] : offered;
  const stop = canonicalStructuralKey(frontier);
  const isStray = fills.some(
    (_fill, index) =>
      !answersFirst(questions, fills, index) &&
      stopsAt(stop, resolveWith(fills.filter((_, other) => other !== index))),
  );
  if (!isStray) return null;
  return frontier.kind === "interruptDecision"
    ? ANSWER_AHEAD_OF_REACTION_MESSAGE
    : STRAY_REACTION_ANSWER_MESSAGE;
}

/** Whether the answer is the first of its kind to one of the questions. */
function answersFirst(
  questions: readonly BattleHole[],
  fills: readonly BattleFill[],
  index: number,
): boolean {
  const fill = fills[index];
  return (
    fill !== undefined &&
    fills.findIndex(
      ({ kind, holeId }) => kind === fill.kind && holeId === fill.holeId,
    ) === index &&
    (areFactsForAttackTarget(fill) ||
      questions.some(
        (hole) =>
          hole.holeId === fill.holeId && battleHoleAcceptsFill(hole, fill),
      ))
  );
}

/** A Reaction attack that has its target asks no question for these. */
const areFactsForAttackTarget = ({ kind, holeId }: BattleFill): boolean =>
  kind === "targetSpatialFacts" && holeId === ATTACK_TARGET_HOLE_ID;

const stopsAt = (
  stop: string,
  resolution: BattleRuntimeResolutionResult,
): boolean =>
  resolution.tag === "needsHoles" &&
  canonicalStructuralKey(resolution.envelope.frontier) === stop;

const isReactionUnderWay = (
  { interruptStack }: BattleState,
  reaction: BattleSubject,
): boolean =>
  interruptStack.some(
    (entry) =>
      entry.kind === "interruptCheckpoint" &&
      entry.frame.activeInterrupt !== undefined &&
      sameBattleSubject(entry.frame.activeInterrupt.subject, reaction),
  );
