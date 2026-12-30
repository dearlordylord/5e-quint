// The one owner of the refusal of a stray answer, which no question asks for. For a
// Reaction that is any answer, sent with its choice or later. For any other act it is
// a die that lowers damage (Resistance's d4, Ray of Enfeeblement's d8).
import { canonicalStructuralKey } from "@dnd/shared/structural-value";
import { ATTACK_TARGET_HOLE_ID } from "./battle-reducer/battle-runtime-protocol.ts";
import { isLoweringDieRollFill } from "./battle-reducer/damage-helpers.ts";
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

const LOWERING_DIE_NOT_ASKED_MESSAGE =
  "No open question asks for this die that lowers the damage. Send it when the damage asks for it.";

const LOWERING_DIE_AHEAD_OF_REACTION_MESSAGE =
  "A Reaction comes before the damage. Send the die that lowers it, Resistance's 1d4 or Ray of Enfeeblement's 1d8, when it is asked.";

const ANSWER_AHEAD_OF_REACTION_MESSAGE =
  "Another Reaction comes before the rest of this one. Send the answers up to it now, and the later ones when they are asked.";

/**
 * Why one of these answers is refused, or null if none is stray: without it, the
 * act would stop at exactly the same question or Reaction window. A transaction
 * would keep it and refuse every right answer after it.
 *
 * The first answer to a question listed with the choice, or to one that is open
 * now or was before these answers, is never stray: it may come before the others.
 * Nor are the facts for the attack's own target, which may say nothing. Once the
 * act is over, nothing is kept.
 */
export function strayAnswerIssue(input: {
  readonly subject: BattleSubject;
  readonly offered: readonly BattleHole[];
  readonly fills: readonly BattleFill[];
  readonly resolution: BattleRuntimeResolutionResult;
  readonly resolveWith: (
    fills: readonly BattleFill[],
  ) => BattleRuntimeResolutionResult;
}): string | null {
  const { subject, offered, fills, resolution, resolveWith } = input;
  if (resolution.tag !== "needsHoles") return null;
  const isReaction = isReactionUnderWay(resolution.session.state, subject);
  const { frontier } = resolution.envelope;
  const questions =
    frontier.kind === "holes" ? [...offered, ...frontier.holes] : offered;
  const stop = canonicalStructuralKey(frontier);
  const isStray = fills.some(
    (fill, index) =>
      (isReaction || isLoweringDieRollFill(fill)) &&
      !answersFirst(questions, fills, index) &&
      stopsAt(stop, resolveWith(fills.filter((_, other) => other !== index))),
  );
  if (!isStray) return null;
  if (frontier.kind === "interruptDecision")
    return isReaction
      ? ANSWER_AHEAD_OF_REACTION_MESSAGE
      : LOWERING_DIE_AHEAD_OF_REACTION_MESSAGE;
  return isReaction
    ? STRAY_REACTION_ANSWER_MESSAGE
    : LOWERING_DIE_NOT_ASKED_MESSAGE;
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
